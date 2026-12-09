// Firebase backend: Auth (email/password + anonymous guests), Firestore live listeners,
// Realtime Database presence and one authoritative callable Cloud Function (`api`).
import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  linkWithCredential,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  type Auth,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  connectFirestoreEmulator,
  doc,
  getDocs,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from 'firebase/functions';
import {
  connectDatabaseEmulator,
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  serverTimestamp as rtdbNow,
  set,
  type Database,
} from 'firebase/database';
import type {
  AppNotification,
  ChatMessage,
  Command,
  Friend,
  FriendRequest,
  GameResult,
  PrivateView,
  PublicGameView,
  Room,
  UserProfile,
} from '@tidewheel/engine';
import { sanitizeChat } from '@tidewheel/engine';
import type { Backend, FriendsState, Presence, SessionState, Unsub } from './types';
import { firebaseConfig, useEmulators } from './config';

export class FirebaseBackend implements Backend {
  mode = 'firebase' as const;
  private auth: Auth;
  private db: Firestore;
  private fns: Functions;
  private rtdb: Database | null;
  private uid: string | null = null;

  constructor() {
    const app = initializeApp(firebaseConfig);
    this.auth = getAuth(app);
    this.db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
    this.fns = getFunctions(app, import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || 'us-central1');
    let rtdb: Database | null = null;
    try {
      rtdb = getDatabase(app);
    } catch {
      rtdb = null;
    }
    this.rtdb = rtdb;
    if (useEmulators) {
      const host = import.meta.env.VITE_EMULATOR_HOST || '127.0.0.1';
      connectAuthEmulator(this.auth, `http://${host}:9099`, { disableWarnings: true });
      connectFirestoreEmulator(this.db, host, 8080);
      connectFunctionsEmulator(this.fns, host, 5001);
      if (this.rtdb) connectDatabaseEmulator(this.rtdb, host, 9000);
    }
  }

  private async call<T = unknown>(op: string, args: Record<string, unknown> = {}): Promise<T> {
    const fn = httpsCallable<{ op: string; args: Record<string, unknown> }, T>(this.fns, 'api');
    try {
      const res = await fn({ op, args });
      return res.data;
    } catch (err) {
      const e = err as { message?: string };
      throw new Error(e.message || 'Request failed');
    }
  }

  private me(): string {
    if (!this.uid) throw new Error('Please sign in first.');
    return this.uid;
  }

  private trackPresence(uid: string): void {
    if (!this.rtdb) return;
    const statusRef = ref(this.rtdb, `status/${uid}`);
    const connected = ref(this.rtdb, '.info/connected');
    onValue(connected, (snap) => {
      if (snap.val() !== true) return;
      onDisconnect(statusRef)
        .set({ online: false, lastSeen: rtdbNow() })
        .then(() => set(statusRef, { online: true, lastSeen: rtdbNow() }));
    });
  }

  // ── auth ─────────────────────────────────────────────────────────────────
  onSession(cb: (s: SessionState) => void): Unsub {
    let profileUnsub: Unsub | null = null;
    cb({ status: 'loading', uid: null, profile: null, email: null });
    const authUnsub = onAuthStateChanged(this.auth, (user) => {
      profileUnsub?.();
      profileUnsub = null;
      this.uid = user?.uid ?? null;
      if (!user) {
        cb({ status: 'signedOut', uid: null, profile: null, email: null });
        return;
      }
      this.trackPresence(user.uid);
      let ensured = false;
      const listen = (): void => {
        profileUnsub?.();
        profileUnsub = onSnapshot(doc(this.db, 'users', user.uid), (snap) => {
          if (this.auth.currentUser?.uid !== user.uid) return;
          if (!snap.exists()) {
            cb({ status: 'loading', uid: user.uid, profile: null, email: user.email });
            if (!ensured) {
              ensured = true;
              const pending = sessionStorage.getItem('tidewheel_pending_name') || 'Sailor';
              // A listener opened while the auth token is still settling can miss the create,
              // so re-attach once the server confirms the profile exists.
              this.call('ensureProfile', { displayName: pending, isGuest: user.isAnonymous })
                .then(() => { if (this.auth.currentUser?.uid === user.uid) listen(); })
                .catch((err) => console.error('[tidewheel] ensureProfile failed', err));
            }
            return;
          }
          cb({ status: 'signedIn', uid: user.uid, profile: snap.data() as UserProfile, email: user.email });
        }, (err) => console.error('[tidewheel] profile listener failed', err));
      };
      listen();
    });
    return () => {
      profileUnsub?.();
      authUnsub();
    };
  }

  async signUp(email: string, password: string, displayName: string): Promise<void> {
    sessionStorage.setItem('tidewheel_pending_name', displayName);
    const cred = await createUserWithEmailAndPassword(this.auth, email, password);
    this.uid = cred.user.uid;
    await this.call('ensureProfile', { displayName, isGuest: false });
  }

  async signIn(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(this.auth, email, password);
  }

  async signInGuest(displayName: string): Promise<void> {
    const name = displayName || `Guest ${Math.floor(Math.random() * 900 + 100)}`;
    sessionStorage.setItem('tidewheel_pending_name', name);
    const cred = await signInAnonymously(this.auth);
    this.uid = cred.user.uid;
    await this.call('ensureProfile', { displayName: name, isGuest: true });
  }

  async upgradeGuest(email: string, password: string): Promise<void> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Please sign in first.');
    await linkWithCredential(user, EmailAuthProvider.credential(email, password));
    await this.call('markRegistered');
  }

  async signOut(): Promise<void> {
    if (this.rtdb && this.uid) await set(ref(this.rtdb, `status/${this.uid}`), { online: false, lastSeen: rtdbNow() }).catch(() => undefined);
    await fbSignOut(this.auth);
  }

  async updateProfile(patch: { displayName?: string; bio?: string }): Promise<void> {
    await this.call('updateProfile', patch);
  }

  // ── people ───────────────────────────────────────────────────────────────
  watchProfile(uid: string, cb: (p: UserProfile | null) => void): Unsub {
    return onSnapshot(doc(this.db, 'users', uid), (s) => cb(s.exists() ? (s.data() as UserProfile) : null), () => cb(null));
  }

  watchLeaderboard(cb: (rows: UserProfile[]) => void): Unsub {
    const q = query(collection(this.db, 'users'), where('ratedGames', '>', 0), orderBy('ratedGames'), limit(200));
    return onSnapshot(q, (s) => cb(s.docs.map((d) => d.data() as UserProfile).sort((a, b) => b.rating - a.rating).slice(0, 50)), () => cb([]));
  }

  async searchUsers(text: string): Promise<UserProfile[]> {
    const q = text.trim().toLowerCase();
    if (q.length < 2) return [];
    const snap = await getDocs(query(collection(this.db, 'users'), where('nameLower', '>=', q), where('nameLower', '<=', q + ''), limit(20)));
    return snap.docs.map((d) => d.data() as UserProfile);
  }

  watchFriends(cb: (f: FriendsState) => void): Unsub {
    const me = this.me();
    const state: FriendsState = { friends: [], incoming: [], outgoing: [] };
    const emit = () => cb({ ...state });
    const u1 = onSnapshot(collection(this.db, 'users', me, 'friends'), (s) => {
      state.friends = s.docs.map((d) => d.data() as Friend);
      emit();
    });
    const u2 = onSnapshot(query(collection(this.db, 'friendRequests'), where('toUid', '==', me)), (s) => {
      state.incoming = s.docs.map((d) => d.data() as FriendRequest);
      emit();
    });
    const u3 = onSnapshot(query(collection(this.db, 'friendRequests'), where('fromUid', '==', me)), (s) => {
      state.outgoing = s.docs.map((d) => d.data() as FriendRequest);
      emit();
    });
    return () => {
      u1();
      u2();
      u3();
    };
  }

  async sendFriendRequest(toUid: string): Promise<void> {
    await this.call('sendFriendRequest', { toUid });
  }
  async respondFriendRequest(fromUid: string, accept: boolean): Promise<void> {
    await this.call('respondFriendRequest', { fromUid, accept });
  }
  async cancelFriendRequest(toUid: string): Promise<void> {
    await this.call('cancelFriendRequest', { toUid });
  }
  async removeFriend(uid: string): Promise<void> {
    await this.call('removeFriend', { uid });
  }

  watchPresence(uids: string[], cb: (p: Record<string, Presence>) => void): Unsub {
    if (!this.rtdb || uids.length === 0) {
      cb({});
      return () => undefined;
    }
    const out: Record<string, Presence> = {};
    const unsubs = uids.map((u) =>
      onValue(ref(this.rtdb!, `status/${u}`), (s) => {
        const v = s.val() as { online?: boolean; lastSeen?: number } | null;
        out[u] = { online: Boolean(v?.online), lastSeen: v?.lastSeen ?? 0 };
        cb({ ...out });
      })
    );
    return () => unsubs.forEach((f) => f());
  }

  watchNotifications(cb: (n: AppNotification[]) => void): Unsub {
    const me = this.me();
    const q = query(collection(this.db, 'users', me, 'notifications'), orderBy('createdAt', 'desc'), limit(40));
    return onSnapshot(q, (s) => cb(s.docs.map((d) => d.data() as AppNotification)), () => cb([]));
  }

  async markNotificationsRead(ids: string[]): Promise<void> {
    const me = this.me();
    const batch = writeBatch(this.db);
    for (const id of ids) batch.update(doc(this.db, 'users', me, 'notifications', id), { read: true });
    await batch.commit();
  }

  // ── rooms ────────────────────────────────────────────────────────────────
  async createRoom(settings: Parameters<Backend['createRoom']>[0], name?: string): Promise<string> {
    const res = await this.call<{ roomId: string }>('createRoom', { settings, name });
    return res.roomId;
  }
  async joinRoom(roomId: string): Promise<void> {
    await this.call('joinRoom', { roomId: roomId.toUpperCase() });
  }
  async leaveRoom(roomId: string): Promise<void> {
    await this.call('leaveRoom', { roomId });
  }
  async updateSeat(roomId: string, patch: Parameters<Backend['updateSeat']>[1]): Promise<void> {
    await this.call('updateSeat', { roomId, patch });
  }
  async updateRoomSettings(roomId: string, settings: Parameters<Backend['updateRoomSettings']>[1]): Promise<void> {
    await this.call('updateRoomSettings', { roomId, settings });
  }
  async addBot(roomId: string): Promise<void> {
    await this.call('addBot', { roomId });
  }
  async removeSeat(roomId: string, uid: string): Promise<void> {
    await this.call('removeSeat', { roomId, uid });
  }
  async inviteToRoom(roomId: string, uid: string): Promise<void> {
    await this.call('inviteToRoom', { roomId, uid });
  }
  async startGame(roomId: string): Promise<string> {
    const res = await this.call<{ gameId: string }>('startGame', { roomId });
    return res.gameId;
  }

  watchRoom(roomId: string, cb: (r: Room | null) => void): Unsub {
    return onSnapshot(doc(this.db, 'rooms', roomId), (s) => cb(s.exists() ? (s.data() as Room) : null), () => cb(null));
  }

  watchOpenRooms(cb: (rooms: Room[]) => void): Unsub {
    const q = query(collection(this.db, 'rooms'), where('status', '==', 'open'), where('settings.visibility', '==', 'public'), orderBy('createdAt', 'desc'), limit(30));
    return onSnapshot(q, (s) => cb(s.docs.map((d) => d.data() as Room)), () => cb([]));
  }

  watchMyRooms(cb: (rooms: Room[]) => void): Unsub {
    const me = this.me();
    const q = query(collection(this.db, 'rooms'), where('memberUids', 'array-contains', me), limit(40));
    return onSnapshot(
      q,
      (s) =>
        cb(
          s.docs
            .map((d) => d.data() as Room)
            .filter((r) => (r.status === 'open' || r.status === 'playing') && r.seats.some((x) => x.uid === me))
            .sort((a, b) => b.updatedAt - a.updatedAt)
        ),
      () => cb([])
    );
  }

  watchChat(roomId: string, cb: (msgs: ChatMessage[]) => void): Unsub {
    const q = query(collection(this.db, 'rooms', roomId, 'chat'), orderBy('createdAt', 'desc'), limit(120));
    return onSnapshot(
      q,
      (s) =>
        cb(
          s.docs
            .map((d) => {
              const data = d.data() as Omit<ChatMessage, 'createdAt'> & { createdAt: number | { toMillis(): number } | null };
              const raw = data.createdAt;
              const at = typeof raw === 'number' ? raw : raw?.toMillis?.() ?? Date.now();
              return { ...data, id: d.id, createdAt: at };
            })
            .reverse()
        ),
      () => cb([])
    );
  }

  async sendChat(roomId: string, text: string): Promise<void> {
    const me = this.me();
    const clean = sanitizeChat(text);
    const name = (await this.currentName()) ?? 'Sailor';
    await addDoc(collection(this.db, 'rooms', roomId, 'chat'), { uid: me, name, text: clean, createdAt: serverTimestamp() });
  }

  private nameCache: string | null = null;
  private async currentName(): Promise<string | null> {
    if (this.nameCache) return this.nameCache;
    return new Promise((resolve) => {
      const unsub = onSnapshot(doc(this.db, 'users', this.me()), (s) => {
        unsub();
        this.nameCache = (s.data() as UserProfile | undefined)?.displayName ?? null;
        resolve(this.nameCache);
      });
    });
  }

  // ── games ────────────────────────────────────────────────────────────────
  watchGame(gameId: string, cb: (g: PublicGameView | null) => void): Unsub {
    return onSnapshot(doc(this.db, 'games', gameId), (s) => cb(s.exists() ? (s.data() as PublicGameView) : null), () => cb(null));
  }

  watchPrivate(gameId: string, cb: (p: PrivateView | null) => void): Unsub {
    const me = this.me();
    return onSnapshot(doc(this.db, 'games', gameId, 'private', me), (s) => cb(s.exists() ? (s.data() as PrivateView) : null), () => cb(null));
  }

  async sendCommand(gameId: string, cmd: Command, expectedVersion: number): Promise<void> {
    await this.call('command', { gameId, cmd, expectedVersion, commandId: crypto.randomUUID() });
  }

  watchHistory(uid: string, cb: (results: GameResult[]) => void): Unsub {
    const q = query(collection(this.db, 'results'), where('playerUids', 'array-contains', uid), orderBy('finishedAt', 'desc'), limit(50));
    return onSnapshot(q, (s) => cb(s.docs.map((d) => d.data() as GameResult)), () => cb([]));
  }
}
