import { useEffect, useState, useSyncExternalStore } from 'react';
import type {
  AppNotification,
  ChatMessage,
  GameResult,
  PrivateView,
  PublicGameView,
  Room,
  UserProfile,
} from '@tidewheel/engine';
import { firebaseEnabled } from './config';
import { FirebaseBackend } from './firebase';
import { LocalBackend } from './local';
import type { Backend, FriendsState, Presence, SessionState, Unsub } from './types';

export const backend: Backend = firebaseEnabled ? new FirebaseBackend() : new LocalBackend();
export type { Backend, FriendsState, Presence, SessionState };

// ── session store (single subscription shared by every component) ─────────
let session: SessionState = { status: 'loading', uid: null, profile: null, email: null };
const sessionListeners = new Set<() => void>();
backend.onSession((s) => {
  session = s;
  sessionListeners.forEach((l) => l());
});

export function useSession(): SessionState {
  return useSyncExternalStore(
    (cb) => {
      sessionListeners.add(cb);
      return () => sessionListeners.delete(cb);
    },
    () => session
  );
}

/** Subscribe to a backend watcher; re-subscribes when deps change. */
export function useWatch<T>(subscribe: ((cb: (v: T) => void) => Unsub) | null, initial: T, deps: unknown[]): T {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    if (!subscribe) {
      setValue(initial);
      return;
    }
    return subscribe(setValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}

export const useRoom = (id: string | undefined) =>
  useWatch<Room | null | undefined>(id ? (cb) => backend.watchRoom(id, cb) : null, undefined, [id]);
export const useGame = (id: string | undefined) =>
  useWatch<PublicGameView | null | undefined>(id ? (cb) => backend.watchGame(id, cb) : null, undefined, [id]);
export const usePrivate = (id: string | undefined, uid: string | null) =>
  useWatch<PrivateView | null>(id && uid ? (cb) => backend.watchPrivate(id, cb) : null, null, [id, uid]);
export const useChat = (roomId: string | undefined) =>
  useWatch<ChatMessage[]>(roomId ? (cb) => backend.watchChat(roomId, cb) : null, [], [roomId]);
export const useProfile = (uid: string | undefined) =>
  useWatch<UserProfile | null | undefined>(uid ? (cb) => backend.watchProfile(uid, cb) : null, undefined, [uid]);
export const useHistory = (uid: string | undefined) =>
  useWatch<GameResult[]>(uid ? (cb) => backend.watchHistory(uid, cb) : null, [], [uid]);

export function useFriends(): FriendsState {
  const { uid } = useSession();
  return useWatch<FriendsState>(uid ? (cb) => backend.watchFriends(cb) : null, { friends: [], incoming: [], outgoing: [] }, [uid]);
}
export function useNotifications(): AppNotification[] {
  const { uid } = useSession();
  return useWatch<AppNotification[]>(uid ? (cb) => backend.watchNotifications(cb) : null, [], [uid]);
}
export function useMyRooms(): Room[] {
  const { uid } = useSession();
  return useWatch<Room[]>(uid ? (cb) => backend.watchMyRooms(cb) : null, [], [uid]);
}
export const useOpenRooms = () => useWatch<Room[]>((cb) => backend.watchOpenRooms(cb), [], []);
export const useLeaderboard = () => useWatch<UserProfile[]>((cb) => backend.watchLeaderboard(cb), [], []);
export function usePresence(uids: string[]): Record<string, Presence> {
  const key = [...uids].sort().join(',');
  return useWatch<Record<string, Presence>>(uids.length ? (cb) => backend.watchPresence(uids, cb) : null, {}, [key]);
}

export function errorText(err: unknown): string {
  if (err instanceof Error) {
    const m = err.message;
    if (/auth\/(invalid-credential|wrong-password|user-not-found)/.test(m)) return 'Wrong email or password.';
    if (/auth\/email-already-in-use/.test(m)) return 'An account with that email already exists.';
    if (/auth\/weak-password/.test(m)) return 'Passwords need at least 6 characters.';
    if (/auth\/invalid-email/.test(m)) return 'Enter a valid email address.';
    if (/auth\/operation-not-allowed/.test(m)) return 'That sign-in method is not enabled for this Firebase project.';
    return m.replace(/^Firebase:\s*/, '');
  }
  return String(err);
}
