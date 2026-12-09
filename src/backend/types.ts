import type {
  AppNotification,
  ChatMessage,
  Command,
  Friend,
  FriendRequest,
  GameResult,
  PlayerColor,
  PrivateView,
  PublicGameView,
  Room,
  RoomSettings,
  UserProfile,
} from '@tidewheel/engine';

export type Unsub = () => void;

export interface SessionState {
  status: 'loading' | 'signedOut' | 'signedIn';
  uid: string | null;
  profile: UserProfile | null;
  email: string | null;
}

export interface FriendsState {
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

export interface Presence {
  online: boolean;
  lastSeen: number;
}

/**
 * Everything the UI needs from a server. Two implementations: LocalBackend (this browser only,
 * multiplayer across tabs) and FirebaseBackend (Auth + Firestore + RTDB + Cloud Functions).
 */
export interface Backend {
  mode: 'local' | 'firebase';

  onSession(cb: (s: SessionState) => void): Unsub;
  signUp(email: string, password: string, displayName: string): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signInGuest(displayName: string): Promise<void>;
  upgradeGuest(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  updateProfile(patch: { displayName?: string; bio?: string }): Promise<void>;

  watchProfile(uid: string, cb: (p: UserProfile | null) => void): Unsub;
  watchLeaderboard(cb: (rows: UserProfile[]) => void): Unsub;
  searchUsers(query: string): Promise<UserProfile[]>;

  watchFriends(cb: (f: FriendsState) => void): Unsub;
  sendFriendRequest(toUid: string): Promise<void>;
  respondFriendRequest(fromUid: string, accept: boolean): Promise<void>;
  cancelFriendRequest(toUid: string): Promise<void>;
  removeFriend(uid: string): Promise<void>;
  watchPresence(uids: string[], cb: (p: Record<string, Presence>) => void): Unsub;

  watchNotifications(cb: (n: AppNotification[]) => void): Unsub;
  markNotificationsRead(ids: string[]): Promise<void>;

  createRoom(settings: Partial<RoomSettings>, name?: string): Promise<string>;
  joinRoom(roomId: string): Promise<void>;
  leaveRoom(roomId: string): Promise<void>;
  updateSeat(roomId: string, patch: { color?: PlayerColor; ready?: boolean }): Promise<void>;
  updateRoomSettings(roomId: string, settings: Partial<RoomSettings>): Promise<void>;
  addBot(roomId: string): Promise<void>;
  removeSeat(roomId: string, uid: string): Promise<void>;
  inviteToRoom(roomId: string, uid: string): Promise<void>;
  startGame(roomId: string): Promise<string>;
  watchRoom(roomId: string, cb: (r: Room | null) => void): Unsub;
  watchOpenRooms(cb: (rooms: Room[]) => void): Unsub;
  watchMyRooms(cb: (rooms: Room[]) => void): Unsub;

  watchChat(roomId: string, cb: (msgs: ChatMessage[]) => void): Unsub;
  sendChat(roomId: string, text: string): Promise<void>;

  watchGame(gameId: string, cb: (g: PublicGameView | null) => void): Unsub;
  watchPrivate(gameId: string, cb: (p: PrivateView | null) => void): Unsub;
  sendCommand(gameId: string, cmd: Command, expectedVersion: number): Promise<void>;

  watchHistory(uid: string, cb: (results: GameResult[]) => void): Unsub;
}
