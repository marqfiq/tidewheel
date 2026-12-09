// Local sandbox backend: the whole "server" lives in this browser's localStorage and is shared
// live between tabs with BroadcastChannel. Each tab keeps its own signed-in user in
// sessionStorage, so two tabs can play against each other. The same pure engine and platform
// logic that the Cloud Functions run is used here, so rules behave identically.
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
  requiresFreshVersion,
  publicView,
  removeSeat,
  RuleError,
  sanitizeChat,
  sanitizeName,
  startRoomGame,
  updateRoomSettings,
  updateSeat,
  type AppNotification,
  type ChatMessage,
  type Command,
  type Friend,
  type FriendRequest,
  type GameResult,
  type GameState,
  type Room,
  type UserProfile,
} from '@tidewheel/engine';
import type { Backend, FriendsState, Presence, SessionState, Unsub } from './types';

interface LocalDb {
  users: Record<string, UserProfile>;
  accounts: Record<string, { uid: string; password: string }>; // email -> account
  emails: Record<string, string>; // uid -> email
  rooms: Record<string, Room>;
  games: Record<string, GameState>;
  chats: Record<string, ChatMessage[]>;
  friends: Record<string, Friend[]>;
  requests: Record<string, FriendRequest>;
  notifications: Record<string, AppNotification[]>;
  results: GameResult[];
  presence: Record<string, number>;
}

const DB_KEY = 'tidewheel_local_db_v1';
const SESSION_KEY = 'tidewheel_session_uid';
const LAST_KEY = 'tidewheel_last_uid';

function emptyDb(): LocalDb {
  return { users: {}, accounts: {}, emails: {}, rooms: {}, games: {}, chats: {}, friends: {}, requests: {}, notifications: {}, results: [], presence: {} };
}

function uid(prefix: string): string {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return `${prefix}${a[0].toString(36)}${a[1].toString(36)}`;
}

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

export class LocalBackend implements Backend {
  mode = 'local' as const;
  private listeners = new Set<() => void>();
  private channel: BroadcastChannel | null = null;
  private cache: LocalDb | null = null;
  private cacheRaw = '';
  private heartbeat: number | null = null;

  constructor() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('tidewheel_local');
      this.channel.onmessage = () => this.emit();
    }
    window.addEventListener('storage', (e) => {
      if (e.key === DB_KEY) this.emit();
    });
    this.startHeartbeat();
  }

  // ── storage ──────────────────────────────────────────────────────────────
  private read(): LocalDb {
    const raw = localStorage.getItem(DB_KEY) ?? '';
    if (raw === this.cacheRaw && this.cache) return this.cache;
    let db: LocalDb;
    try {
      db = raw ? { ...emptyDb(), ...JSON.parse(raw) } : emptyDb();
    } catch {
      db = emptyDb();
    }
    this.cache = db;
    this.cacheRaw = raw;
    return db;
  }

  private write(mutate: (db: LocalDb) => void): void {
    const db = structuredClone(this.read());
    mutate(db);
    const raw = JSON.stringify(db);
    localStorage.setItem(DB_KEY, raw);
    this.cache = db;
    this.cacheRaw = raw;
    this.channel?.postMessage('change');
    this.emit();
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }

  /** Call `cb(selector(db))` now and whenever the selected value changes. */
  private watch<T>(selector: (db: LocalDb) => T, cb: (v: T) => void): Unsub {
    let last = '\u0000';
    const run = () => {
      const v = selector(this.read());
      const key = JSON.stringify(v) ?? 'undefined';
      if (key !== last) {
        last = key;
        cb(v);
      }
    };
    this.listeners.add(run);
    queueMicrotask(run);
    return () => this.listeners.delete(run);
  }

  private me(): string {
    const id = sessionStorage.getItem(SESSION_KEY);
    if (!id || !this.read().users[id]) throw new RuleError('Please sign in first.');
    return id;
  }

  private setSession(id: string | null): void {
    if (id) {
      sessionStorage.setItem(SESSION_KEY, id);
      localStorage.setItem(LAST_KEY, id);
    } else {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(LAST_KEY);
    }
    this.emit();
  }

  private startHeartbeat(): void {
    const beat = () => {
      const id = sessionStorage.getItem(SESSION_KEY);
      if (id && this.read().users[id]) {
        this.write((db) => {
          db.presence[id] = Date.now();
          if (db.users[id]) db.users[id].lastSeenAt = Date.now();
        });
      }
    };
    beat();
    this.heartbeat = window.setInterval(beat, 15000);
    window.addEventListener('beforeunload', () => {
      const id = sessionStorage.getItem(SESSION_KEY);
      if (id) this.write((db) => delete db.presence[id]);
    });
  }

  private notify(db: LocalDb, to: string, n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>): void {
    if (to.startsWith('bot:')) return;
    const list = (db.notifications[to] = db.notifications[to] ?? []);
    list.unshift({ ...n, id: uid('n'), createdAt: Date.now(), read: false });
    list.splice(40);
  }

  private systemChat(db: LocalDb, roomId: string, text: string): void {
    const list = (db.chats[roomId] = db.chats[roomId] ?? []);
    list.push({ id: uid('m'), uid: 'system', name: 'Harbor Bell', text, createdAt: Date.now(), system: true });
    list.splice(0, Math.max(0, list.length - 200));
  }

  // ── auth ─────────────────────────────────────────────────────────────────
  onSession(cb: (s: SessionState) => void): Unsub {
    if (!sessionStorage.getItem(SESSION_KEY)) {
      const last = localStorage.getItem(LAST_KEY);
      if (last && this.read().users[last]) sessionStorage.setItem(SESSION_KEY, last);
    }
    return this.watch(
      (db) => {
        const id = sessionStorage.getItem(SESSION_KEY);
        const profile = id ? db.users[id] ?? null : null;
        return {
          status: profile ? 'signedIn' : 'signedOut',
          uid: profile ? id : null,
          profile: profile ? { ...profile, lastSeenAt: 0 } : null,
          email: profile && id ? db.emails[id] ?? null : null,
        } as SessionState;
      },
      cb
    );
  }

  async signUp(email: string, password: string, displayName: string): Promise<void> {
    await tick();
    const name = sanitizeName(displayName);
    const key = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(key)) throw new RuleError('Enter a valid email address.');
    if (password.length < 6) throw new RuleError('Passwords need at least 6 characters.');
    if (this.read().accounts[key]) throw new RuleError('An account with that email already exists.');
    const id = uid('u');
    this.write((db) => {
      db.accounts[key] = { uid: id, password };
      db.emails[id] = key;
      db.users[id] = newProfile(id, name, false, Date.now());
    });
    this.setSession(id);
  }

  async signIn(email: string, password: string): Promise<void> {
    await tick();
    const acct = this.read().accounts[email.trim().toLowerCase()];
    if (!acct || acct.password !== password) throw new RuleError('Wrong email or password.');
    this.setSession(acct.uid);
  }

  async signInGuest(displayName: string): Promise<void> {
    await tick();
    const name = sanitizeName(displayName || `Guest ${Math.floor(Math.random() * 900 + 100)}`);
    const id = uid('g');
    this.write((db) => {
      db.users[id] = newProfile(id, name, true, Date.now());
    });
    this.setSession(id);
  }

  async upgradeGuest(email: string, password: string): Promise<void> {
    await tick();
    const me = this.me();
    const key = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(key)) throw new RuleError('Enter a valid email address.');
    if (password.length < 6) throw new RuleError('Passwords need at least 6 characters.');
    if (this.read().accounts[key]) throw new RuleError('An account with that email already exists.');
    this.write((db) => {
      db.accounts[key] = { uid: me, password };
      db.emails[me] = key;
      db.users[me].isGuest = false;
    });
  }

  async signOut(): Promise<void> {
    const id = sessionStorage.getItem(SESSION_KEY);
    if (id) this.write((db) => delete db.presence[id]);
    this.setSession(null);
  }

  async updateProfile(patch: { displayName?: string; bio?: string }): Promise<void> {
    await tick();
    const me = this.me();
    const name = patch.displayName !== undefined ? sanitizeName(patch.displayName) : undefined;
    this.write((db) => {
      const p = db.users[me];
      if (name) {
        p.displayName = name;
        p.nameLower = name.toLowerCase();
      }
      if (patch.bio !== undefined) p.bio = String(patch.bio).slice(0, 200);
    });
  }

  // ── people ───────────────────────────────────────────────────────────────
  watchProfile(id: string, cb: (p: UserProfile | null) => void): Unsub {
    return this.watch((db) => db.users[id] ?? null, cb);
  }

  watchLeaderboard(cb: (rows: UserProfile[]) => void): Unsub {
    return this.watch(
      (db) =>
        Object.values(db.users)
          .filter((u) => u.ratedGames > 0)
          .sort((a, b) => b.rating - a.rating)
          .slice(0, 50)
          .map((u) => ({ ...u, lastSeenAt: 0 })),
      cb
    );
  }

  async searchUsers(query: string): Promise<UserProfile[]> {
    await tick();
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return Object.values(this.read().users)
      .filter((u) => u.nameLower.includes(q))
      .slice(0, 20);
  }

  watchFriends(cb: (f: FriendsState) => void): Unsub {
    return this.watch((db) => {
      const id = sessionStorage.getItem(SESSION_KEY) ?? '';
      const reqs = Object.values(db.requests);
      return {
        friends: db.friends[id] ?? [],
        incoming: reqs.filter((r) => r.toUid === id),
        outgoing: reqs.filter((r) => r.fromUid === id),
      };
    }, cb);
  }

  async sendFriendRequest(toUid: string): Promise<void> {
    await tick();
    const me = this.me();
    const db0 = this.read();
    if (toUid === me) throw new RuleError('You cannot befriend yourself.');
    if (!db0.users[toUid]) throw new RuleError('No such player.');
    if ((db0.friends[me] ?? []).some((f) => f.uid === toUid)) throw new RuleError('You are already friends.');
    if (db0.requests[`${toUid}_${me}`]) return this.respondFriendRequest(toUid, true);
    this.write((db) => {
      db.requests[`${me}_${toUid}`] = {
        id: `${me}_${toUid}`,
        fromUid: me,
        fromName: db.users[me].displayName,
        toUid,
        toName: db.users[toUid].displayName,
        createdAt: Date.now(),
      };
      this.notify(db, toUid, { kind: 'friendRequest', text: `${db.users[me].displayName} wants to be friends.`, fromUid: me });
    });
  }

  async respondFriendRequest(fromUid: string, accept: boolean): Promise<void> {
    await tick();
    const me = this.me();
    this.write((db) => {
      const req = db.requests[`${fromUid}_${me}`];
      if (!req) throw new RuleError('That request is gone.');
      delete db.requests[req.id];
      if (accept) {
        const now = Date.now();
        db.friends[me] = [...(db.friends[me] ?? []).filter((f) => f.uid !== fromUid), { uid: fromUid, name: db.users[fromUid].displayName, since: now }];
        db.friends[fromUid] = [...(db.friends[fromUid] ?? []).filter((f) => f.uid !== me), { uid: me, name: db.users[me].displayName, since: now }];
        this.notify(db, fromUid, { kind: 'friendAccepted', text: `${db.users[me].displayName} accepted your friend request.`, fromUid: me });
      }
    });
  }

  async cancelFriendRequest(toUid: string): Promise<void> {
    const me = this.me();
    this.write((db) => delete db.requests[`${me}_${toUid}`]);
  }

  async removeFriend(other: string): Promise<void> {
    const me = this.me();
    this.write((db) => {
      db.friends[me] = (db.friends[me] ?? []).filter((f) => f.uid !== other);
      db.friends[other] = (db.friends[other] ?? []).filter((f) => f.uid !== me);
    });
  }

  watchPresence(uids: string[], cb: (p: Record<string, Presence>) => void): Unsub {
    const compute = (db: LocalDb) => {
      const now = Date.now();
      return Object.fromEntries(uids.map((u) => [u, { online: now - (db.presence[u] ?? 0) < 40000, lastSeen: db.presence[u] ?? db.users[u]?.lastSeenAt ?? 0 }]));
    };
    const unsub = this.watch((db) => {
      const p = compute(db);
      return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { online: v.online, lastSeen: Math.floor(v.lastSeen / 60000) * 60000 }]));
    }, cb);
    const t = window.setInterval(() => this.emit(), 20000);
    return () => {
      unsub();
      clearInterval(t);
    };
  }

  watchNotifications(cb: (n: AppNotification[]) => void): Unsub {
    return this.watch((db) => db.notifications[sessionStorage.getItem(SESSION_KEY) ?? ''] ?? [], cb);
  }

  async markNotificationsRead(ids: string[]): Promise<void> {
    const me = this.me();
    this.write((db) => {
      for (const n of db.notifications[me] ?? []) if (ids.includes(n.id)) n.read = true;
    });
  }

  // ── rooms ────────────────────────────────────────────────────────────────
  private mutateRoom(roomId: string, fn: (room: Room, db: LocalDb, me: string) => Room): void {
    const me = this.me();
    this.write((db) => {
      const room = db.rooms[roomId];
      if (!room) throw new RuleError('That room does not exist.');
      db.rooms[roomId] = fn(room, db, me);
    });
  }

  async createRoom(settings: Parameters<Backend['createRoom']>[0], name?: string): Promise<string> {
    await tick();
    const me = this.me();
    let code = makeRoomCode();
    while (this.read().rooms[code]) code = makeRoomCode();
    this.write((db) => {
      db.rooms[code] = createRoom(db.users[me], code, settings, Date.now(), name);
      this.systemChat(db, code, `${db.users[me].displayName} opened the table.`);
    });
    return code;
  }

  async joinRoom(roomId: string): Promise<void> {
    await tick();
    this.mutateRoom(roomId.toUpperCase(), (room, db, me) => {
      const wasSeated = room.seats.some((s) => s.uid === me) || room.memberUids.includes(me);
      const next = joinRoom(room, db.users[me], Date.now());
      if (!wasSeated) this.systemChat(db, room.id, `${db.users[me].displayName} ${next.seats.some((s) => s.uid === me) ? 'takes a seat' : 'is watching'}.`);
      return next;
    });
  }

  async leaveRoom(roomId: string): Promise<void> {
    this.mutateRoom(roomId, (room, db, me) => {
      this.systemChat(db, room.id, `${db.users[me].displayName} left the table.`);
      return leaveRoom(room, me, Date.now());
    });
  }

  async updateSeat(roomId: string, patch: Parameters<Backend['updateSeat']>[1]): Promise<void> {
    this.mutateRoom(roomId, (room, _db, me) => updateSeat(room, me, patch, Date.now()));
  }

  async updateRoomSettings(roomId: string, settings: Parameters<Backend['updateRoomSettings']>[1]): Promise<void> {
    this.mutateRoom(roomId, (room, _db, me) => updateRoomSettings(room, me, settings, Date.now()));
  }

  async addBot(roomId: string): Promise<void> {
    this.mutateRoom(roomId, (room, db, me) => {
      const next = addBot(room, me, Date.now());
      this.systemChat(db, room.id, `${next.seats[next.seats.length - 1].name} (bot) takes a seat.`);
      return next;
    });
  }

  async removeSeat(roomId: string, target: string): Promise<void> {
    this.mutateRoom(roomId, (room, _db, me) => removeSeat(room, me, target, Date.now()));
  }

  async inviteToRoom(roomId: string, target: string): Promise<void> {
    this.mutateRoom(roomId, (room, db, me) => {
      const next = inviteToRoom(room, me, target, Date.now());
      this.notify(db, target, { kind: 'invite', text: `${db.users[me].displayName} invited you to “${room.name}”.`, roomId: room.id, fromUid: me });
      return next;
    });
  }

  async startGame(roomId: string): Promise<string> {
    await tick();
    const gameId = uid('game');
    const seed = Math.floor(Math.random() * 2 ** 31);
    this.mutateRoom(roomId, (room, db, me) => {
      const { room: next, game } = startRoomGame(room, me, gameId, seed, Date.now());
      db.games[gameId] = game;
      this.systemChat(db, room.id, 'The Lamp is lit. The game begins!');
      for (const s of next.seats) if (s.uid !== me) this.notify(db, s.uid, { kind: 'gameStarted', text: `The game at “${room.name}” has begun.`, roomId: room.id, gameId });
      return next;
    });
    return gameId;
  }

  watchRoom(roomId: string, cb: (r: Room | null) => void): Unsub {
    return this.watch((db) => db.rooms[roomId] ?? null, cb);
  }

  watchOpenRooms(cb: (rooms: Room[]) => void): Unsub {
    return this.watch(
      (db) =>
        Object.values(db.rooms)
          .filter((r) => r.status === 'open' && r.settings.visibility === 'public')
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, 30),
      cb
    );
  }

  watchMyRooms(cb: (rooms: Room[]) => void): Unsub {
    return this.watch((db) => {
      const id = sessionStorage.getItem(SESSION_KEY) ?? '';
      return Object.values(db.rooms)
        .filter((r) => (r.status === 'open' || r.status === 'playing') && r.seats.some((s) => s.uid === id))
        .sort((a, b) => b.updatedAt - a.updatedAt);
    }, cb);
  }

  watchChat(roomId: string, cb: (msgs: ChatMessage[]) => void): Unsub {
    return this.watch((db) => db.chats[roomId] ?? [], cb);
  }

  async sendChat(roomId: string, text: string): Promise<void> {
    const me = this.me();
    const clean = sanitizeChat(text);
    this.write((db) => {
      const room = db.rooms[roomId];
      if (!room || !room.memberUids.includes(me)) throw new RuleError('Join the room to chat.');
      const list = (db.chats[roomId] = db.chats[roomId] ?? []);
      list.push({ id: uid('m'), uid: me, name: db.users[me].displayName, text: clean, createdAt: Date.now() });
      list.splice(0, Math.max(0, list.length - 200));
    });
  }

  // ── games ────────────────────────────────────────────────────────────────
  watchGame(gameId: string, cb: (g: ReturnType<typeof publicView> | null) => void): Unsub {
    return this.watch((db) => (db.games[gameId] ? publicView(db.games[gameId]) : null), cb);
  }

  watchPrivate(gameId: string, cb: (p: ReturnType<typeof privateView> | null) => void): Unsub {
    return this.watch((db) => {
      const id = sessionStorage.getItem(SESSION_KEY) ?? '';
      const g = db.games[gameId];
      return g && g.players[id] ? privateView(g, id) : null;
    }, cb);
  }

  async sendCommand(gameId: string, cmd: Command, expectedVersion: number): Promise<void> {
    await tick();
    const me = this.me();
    this.write((db) => {
      const game = db.games[gameId];
      if (!game) throw new RuleError('That game does not exist.');
      if (game.version !== expectedVersion && requiresFreshVersion(cmd)) {
        throw new RuleError('The table moved on — try again.');
      }
      const next = processCommand(game, me, cmd, Date.now());
      db.games[gameId] = next;
      if (next.phase === 'finished' && game.phase !== 'finished') this.finish(db, next);
    });
  }

  private finish(db: LocalDb, game: GameState): void {
    const room = Object.values(db.rooms).find((r) => r.gameId === game.id);
    const result = buildGameResult(game, room?.id ?? '', db.users, Date.now());
    db.results.unshift(result);
    for (const row of result.players) {
      if (db.users[row.uid]) db.users[row.uid] = applyResultToProfile(db.users[row.uid], result);
      this.notify(db, row.uid, { kind: 'gameOver', text: `Game over — you placed #${row.rank} with ${row.score} VP.`, gameId: game.id, roomId: room?.id });
    }
    if (room) {
      room.status = 'finished';
      room.updatedAt = Date.now();
      this.systemChat(db, room.id, `Game over! ${result.players[0].name} wins with ${result.players[0].score} VP.`);
    }
  }

  watchHistory(id: string, cb: (results: GameResult[]) => void): Unsub {
    return this.watch((db) => db.results.filter((r) => r.playerUids.includes(id)).slice(0, 50), cb);
  }
}
