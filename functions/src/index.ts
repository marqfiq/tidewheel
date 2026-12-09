// Authoritative server for Tidewheel. One callable endpoint (`api`) dispatches every mutation;
// each runs in a Firestore transaction using the same pure engine as the client sandbox.
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Transaction } from 'firebase-admin/firestore';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import {
  addBot,
  applyResultToProfile,
  buildGameResult,
  createRoom,
  inviteToRoom,
  joinRoom,
  leaveRoom,
  makeRoomCode,
  newProfile,
  privateView,
  processCommand,
  publicView,
  removeSeat,
  requiresFreshVersion,
  RuleError,
  sanitizeName,
  startRoomGame,
  updateRoomSettings,
  updateSeat,
  type AppNotification,
  type Command,
  type GameState,
  type Room,
  type UserProfile,
} from '@tidewheel/engine';

initializeApp();
const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });

type Args = Record<string, unknown>;
type Handler = (uid: string, args: Args, req: CallableRequest<unknown>) => Promise<unknown>;

const userRef = (uid: string) => db.doc(`users/${uid}`);
const roomRef = (id: string) => db.doc(`rooms/${id}`);
const gameRef = (id: string) => db.doc(`games/${id}`);
const serverRef = (id: string) => db.doc(`games/${id}/server/state`);

function str(v: unknown, field: string): string {
  if (typeof v !== 'string' || !v) throw new HttpsError('invalid-argument', `${field} is required.`);
  return v;
}

function notify(tx: Transaction, to: string, n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>): void {
  if (to.startsWith('bot:')) return;
  const ref = db.collection(`users/${to}/notifications`).doc();
  tx.set(ref, { ...n, id: ref.id, createdAt: Date.now(), read: false });
}

function systemChat(tx: Transaction, roomId: string, text: string): void {
  const ref = db.collection(`rooms/${roomId}/chat`).doc();
  tx.set(ref, { uid: 'system', name: 'Harbor Bell', text, createdAt: FieldValue.serverTimestamp(), system: true });
}

async function getProfile(tx: Transaction, uid: string): Promise<UserProfile> {
  const snap = await tx.get(userRef(uid));
  if (!snap.exists) throw new HttpsError('failed-precondition', 'Create your profile first.');
  return snap.data() as UserProfile;
}

async function getRoom(tx: Transaction, id: string): Promise<Room> {
  const snap = await tx.get(roomRef(id));
  if (!snap.exists) throw new HttpsError('not-found', 'That room does not exist.');
  return snap.data() as Room;
}

/** Write every partition of a game: public view, per-player private view, and the server copy. */
function writeGame(tx: Transaction, state: GameState): void {
  tx.set(gameRef(state.id), publicView(state));
  // Stored as JSON: the full state contains nested arrays, which Firestore cannot hold directly.
  tx.set(serverRef(state.id), { json: JSON.stringify(state), version: state.version, updatedAt: state.updatedAt });
  for (const uid of state.order) {
    if (!state.players[uid].isBot) tx.set(db.doc(`games/${state.id}/private/${uid}`), privateView(state, uid));
  }
}

async function roomMutation(uid: string, roomId: unknown, fn: (room: Room, tx: Transaction) => Room | Promise<Room>): Promise<void> {
  const id = str(roomId, 'roomId').toUpperCase();
  await db.runTransaction(async (tx) => {
    const room = await getRoom(tx, id);
    const next = await fn(room, tx);
    tx.set(roomRef(id), next);
  });
}

const handlers: Record<string, Handler> = {
  async ensureProfile(uid, args, req) {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(userRef(uid));
      if (snap.exists) return;
      let name: string;
      try {
        name = sanitizeName(String(args.displayName ?? ''));
      } catch {
        name = `Sailor ${uid.slice(0, 4)}`;
      }
      const isGuest = req.auth?.token.firebase?.sign_in_provider === 'anonymous';
      tx.set(userRef(uid), newProfile(uid, name, isGuest, Date.now()));
    });
    return { ok: true };
  },

  async markRegistered(uid, _args, req) {
    if (!req.auth?.token.email) throw new HttpsError('failed-precondition', 'Link an email first.');
    await userRef(uid).update({ isGuest: false });
    return { ok: true };
  },

  async updateProfile(uid, args) {
    const patch: Partial<UserProfile> = {};
    if (args.displayName !== undefined) {
      patch.displayName = sanitizeName(String(args.displayName));
      patch.nameLower = patch.displayName.toLowerCase();
    }
    if (args.bio !== undefined) patch.bio = String(args.bio).slice(0, 200);
    await userRef(uid).update(patch);
    return { ok: true };
  },

  // ── friends ──────────────────────────────────────────────────────────────
  async sendFriendRequest(uid, args) {
    const to = str(args.toUid, 'toUid');
    if (to === uid) throw new RuleError('You cannot befriend yourself.');
    await db.runTransaction(async (tx) => {
      const [me, other, already, reverse] = await Promise.all([
        getProfile(tx, uid),
        getProfile(tx, to),
        tx.get(db.doc(`users/${uid}/friends/${to}`)),
        tx.get(db.doc(`friendRequests/${to}_${uid}`)),
      ]);
      if (already.exists) throw new RuleError('You are already friends.');
      if (reverse.exists) {
        acceptInTx(tx, me, other);
        tx.delete(reverse.ref);
        return;
      }
      tx.set(db.doc(`friendRequests/${uid}_${to}`), { id: `${uid}_${to}`, fromUid: uid, fromName: me.displayName, toUid: to, toName: other.displayName, createdAt: Date.now() });
      notify(tx, to, { kind: 'friendRequest', text: `${me.displayName} wants to be friends.`, fromUid: uid });
    });
    return { ok: true };
  },

  async respondFriendRequest(uid, args) {
    const from = str(args.fromUid, 'fromUid');
    await db.runTransaction(async (tx) => {
      const ref = db.doc(`friendRequests/${from}_${uid}`);
      const req = await tx.get(ref);
      if (!req.exists) throw new RuleError('That request is gone.');
      if (args.accept) {
        const [me, other] = await Promise.all([getProfile(tx, uid), getProfile(tx, from)]);
        acceptInTx(tx, me, other);
      }
      tx.delete(ref);
    });
    return { ok: true };
  },

  async cancelFriendRequest(uid, args) {
    await db.doc(`friendRequests/${uid}_${str(args.toUid, 'toUid')}`).delete();
    return { ok: true };
  },

  async removeFriend(uid, args) {
    const other = str(args.uid, 'uid');
    const batch = db.batch();
    batch.delete(db.doc(`users/${uid}/friends/${other}`));
    batch.delete(db.doc(`users/${other}/friends/${uid}`));
    await batch.commit();
    return { ok: true };
  },

  // ── rooms ────────────────────────────────────────────────────────────────
  async createRoom(uid, args) {
    const roomId = await db.runTransaction(async (tx) => {
      const me = await getProfile(tx, uid);
      for (let i = 0; i < 6; i++) {
        const code = makeRoomCode();
        const snap = await tx.get(roomRef(code));
        if (snap.exists) continue;
        const now = Date.now();
        tx.set(roomRef(code), createRoom(me, code, (args.settings as Partial<Room['settings']>) ?? {}, now, typeof args.name === 'string' ? args.name : undefined));
        systemChat(tx, code, `${me.displayName} opened the table.`);
        return code;
      }
      throw new HttpsError('resource-exhausted', 'Could not find a free room code — try again.');
    });
    return { roomId };
  },

  async joinRoom(uid, args) {
    await roomMutation(uid, args.roomId, async (room, tx) => {
      const me = await getProfile(tx, uid);
      const wasHere = room.memberUids.includes(uid);
      const next = joinRoom(room, me, Date.now());
      if (!wasHere) systemChat(tx, room.id, `${me.displayName} ${next.seats.some((s) => s.uid === uid) ? 'takes a seat' : 'is watching'}.`);
      return next;
    });
    return { ok: true };
  },

  async leaveRoom(uid, args) {
    await roomMutation(uid, args.roomId, async (room, tx) => {
      const me = await getProfile(tx, uid);
      systemChat(tx, room.id, `${me.displayName} left the table.`);
      return leaveRoom(room, uid, Date.now());
    });
    return { ok: true };
  },

  async updateSeat(uid, args) {
    await roomMutation(uid, args.roomId, (room) => updateSeat(room, uid, (args.patch as Parameters<typeof updateSeat>[2]) ?? {}, Date.now()));
    return { ok: true };
  },

  async updateRoomSettings(uid, args) {
    await roomMutation(uid, args.roomId, (room) => updateRoomSettings(room, uid, (args.settings as Partial<Room['settings']>) ?? {}, Date.now()));
    return { ok: true };
  },

  async addBot(uid, args) {
    await roomMutation(uid, args.roomId, (room, tx) => {
      const next = addBot(room, uid, Date.now());
      systemChat(tx, room.id, `${next.seats[next.seats.length - 1].name} (bot) takes a seat.`);
      return next;
    });
    return { ok: true };
  },

  async removeSeat(uid, args) {
    await roomMutation(uid, args.roomId, (room) => removeSeat(room, uid, str(args.uid, 'uid'), Date.now()));
    return { ok: true };
  },

  async inviteToRoom(uid, args) {
    const target = str(args.uid, 'uid');
    await roomMutation(uid, args.roomId, async (room, tx) => {
      const me = await getProfile(tx, uid);
      const next = inviteToRoom(room, uid, target, Date.now());
      notify(tx, target, { kind: 'invite', text: `${me.displayName} invited you to “${room.name}”.`, roomId: room.id, fromUid: uid });
      return next;
    });
    return { ok: true };
  },

  async startGame(uid, args) {
    const gameId = db.collection('games').doc().id;
    await roomMutation(uid, args.roomId, (room, tx) => {
      const seed = Math.floor(Math.random() * 2 ** 31);
      const { room: next, game } = startRoomGame(room, uid, gameId, seed, Date.now());
      writeGame(tx, game);
      systemChat(tx, room.id, 'The Lamp is lit. The game begins!');
      for (const s of next.seats) if (s.uid !== uid) notify(tx, s.uid, { kind: 'gameStarted', text: `The game at “${room.name}” has begun.`, roomId: room.id, gameId });
      return next;
    });
    return { gameId };
  },

  // ── games ────────────────────────────────────────────────────────────────
  async command(uid, args) {
    const gameId = str(args.gameId, 'gameId');
    const commandId = str(args.commandId, 'commandId').slice(0, 64);
    const cmd = args.cmd as Command;
    if (!cmd || typeof cmd !== 'object' || typeof cmd.type !== 'string') throw new HttpsError('invalid-argument', 'Missing command.');
    const result = await db.runTransaction(async (tx) => {
      const cmdRef = db.doc(`games/${gameId}/commands/${commandId}`);
      const [stateSnap, cmdSnap] = await Promise.all([tx.get(serverRef(gameId)), tx.get(cmdRef)]);
      if (!stateSnap.exists) throw new HttpsError('not-found', 'That game does not exist.');
      if (cmdSnap.exists) return { version: (cmdSnap.data() as { version: number }).version, replay: true };
      const state = JSON.parse((stateSnap.data() as { json: string }).json) as GameState;
      if (requiresFreshVersion(cmd) && state.version !== Number(args.expectedVersion)) {
        throw new HttpsError('aborted', 'The table moved on — try again.');
      }
      const next = processCommand(state, uid, cmd, Date.now());
      // Reads must precede writes in a transaction: load what game-over needs first.
      let finishedProfiles: Record<string, UserProfile> | null = null;
      let room: Room | null = null;
      if (next.phase === 'finished' && state.phase !== 'finished') {
        const humans = next.order.filter((u) => !next.players[u].isBot);
        const snaps = await Promise.all(humans.map((u) => tx.get(userRef(u))));
        finishedProfiles = Object.fromEntries(snaps.filter((s) => s.exists).map((s) => [s.id, s.data() as UserProfile]));
        if (next.roomId) {
          const r = await tx.get(roomRef(next.roomId));
          room = r.exists ? (r.data() as Room) : null;
        }
      }
      writeGame(tx, next);
      tx.set(cmdRef, { uid, version: next.version, at: Date.now() });
      if (finishedProfiles) {
        const res = buildGameResult(next, next.roomId ?? '', finishedProfiles, Date.now());
        tx.set(db.doc(`results/${next.id}`), res);
        for (const row of res.players) {
          const prof = finishedProfiles[row.uid];
          if (prof) tx.set(userRef(row.uid), applyResultToProfile(prof, res));
          notify(tx, row.uid, { kind: 'gameOver', text: `Game over — you placed #${row.rank} with ${row.score} VP.`, gameId: next.id, ...(next.roomId ? { roomId: next.roomId } : {}) });
        }
        if (room) {
          tx.set(roomRef(room.id), { ...room, status: 'finished', updatedAt: Date.now() });
          systemChat(tx, room.id, `Game over! ${res.players[0].name} wins with ${res.players[0].score} VP.`);
        }
      }
      return { version: next.version, replay: false };
    });
    return result;
  },
};

function acceptInTx(tx: Transaction, me: UserProfile, other: UserProfile): void {
  const now = Date.now();
  tx.set(db.doc(`users/${me.uid}/friends/${other.uid}`), { uid: other.uid, name: other.displayName, since: now });
  tx.set(db.doc(`users/${other.uid}/friends/${me.uid}`), { uid: me.uid, name: me.displayName, since: now });
  notify(tx, other.uid, { kind: 'friendAccepted', text: `${me.displayName} is now your friend.`, fromUid: me.uid });
}

export const api = onCall({ region: 'us-central1', maxInstances: 20 }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Please sign in first.');
  const { op, args } = (req.data ?? {}) as { op?: string; args?: Args };
  const handler = op ? handlers[op] : undefined;
  if (!handler) throw new HttpsError('invalid-argument', `Unknown operation ${op}.`);
  try {
    return await handler(req.auth.uid, args ?? {}, req);
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    if (err instanceof RuleError) throw new HttpsError('failed-precondition', err.message);
    logger.error('api failure', { op, err: String(err) });
    throw new HttpsError('internal', 'Something went wrong on the server.');
  }
});

// Exported for tests.
export { handlers };
