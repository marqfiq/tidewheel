// Pure platform logic shared by Cloud Functions and the local sandbox backend:
// rooms, seats, starting games and turning a finished game into rated results.
import { createGame, runAutopilot } from './game.js';
import './bot.js';
import { computeRatingChanges, DEFAULT_RATING } from './rating.js';
import { GameState, PlayerColor, RuleError } from './types.js';

export const PLAYER_COLORS: PlayerColor[] = ['coral', 'teal', 'amber', 'violet', 'jade', 'rose'];

export interface UserProfile {
  uid: string;
  displayName: string;
  nameLower: string;
  isGuest: boolean;
  rating: number;
  ratedGames: number;
  gamesPlayed: number;
  wins: number;
  createdAt: number;
  lastSeenAt: number;
  bio?: string;
}

export interface RoomSettings {
  maxPlayers: number; // 2..4
  rounds: 6 | 9;
  ranked: boolean;
  turnTimerSec: number; // 0 = off
  visibility: 'public' | 'private';
}

export interface RoomSeat {
  uid: string;
  name: string;
  color: PlayerColor;
  ready: boolean;
  isBot: boolean;
  rating: number;
}

export interface Room {
  id: string; // also the join code
  name: string;
  hostUid: string;
  status: 'open' | 'playing' | 'finished' | 'closed';
  settings: RoomSettings;
  seats: RoomSeat[];
  memberUids: string[]; // seated humans + anyone allowed to chat/spectate
  invitedUids: string[];
  gameId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  uid: string;
  name: string;
  text: string;
  createdAt: number;
  system?: boolean;
}

export interface FriendRequest {
  id: string; // `${fromUid}_${toUid}`
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  createdAt: number;
}

export interface Friend {
  uid: string;
  name: string;
  since: number;
}

export interface AppNotification {
  id: string;
  kind: 'invite' | 'friendRequest' | 'friendAccepted' | 'gameStarted' | 'gameOver';
  text: string;
  roomId?: string;
  gameId?: string;
  fromUid?: string;
  createdAt: number;
  read: boolean;
}

export interface GameResultPlayer {
  uid: string;
  name: string;
  color: PlayerColor;
  isBot: boolean;
  rank: number;
  score: number;
  ratingBefore?: number;
  ratingAfter?: number;
}

export interface GameResult {
  gameId: string;
  roomId: string;
  finishedAt: number;
  ranked: boolean;
  rounds: number;
  playerUids: string[];
  players: GameResultPlayer[];
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  maxPlayers: 4,
  rounds: 9,
  ranked: true,
  turnTimerSec: 0,
  visibility: 'public',
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeRoomCode(random: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  return s;
}

export const BOT_NAMES = ['Captain Brine', 'Admiral Gull', 'Mistress Tallow', 'Old Fathom', 'Bosun Kettle'];
export const BOT_RATING = 1200;

export function isBotUid(uid: string): boolean {
  return uid.startsWith('bot:');
}

export function sanitizeName(raw: string): string {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 24);
  if (name.length < 2) throw new RuleError('Names need at least 2 characters.');
  if (!/^[\p{L}\p{N} _.'’-]+$/u.test(name)) throw new RuleError('Names may use letters, numbers, spaces and . _ \' -');
  return name;
}

export function sanitizeChat(raw: string): string {
  const text = String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!text) throw new RuleError('Say something first.');
  return text;
}

export function normalizeSettings(input: Partial<RoomSettings> | undefined, base: RoomSettings = DEFAULT_ROOM_SETTINGS): RoomSettings {
  const s = { ...base, ...(input ?? {}) };
  return {
    maxPlayers: Math.min(4, Math.max(2, Math.round(Number(s.maxPlayers) || 4))),
    rounds: Number(s.rounds) === 6 ? 6 : 9,
    ranked: Boolean(s.ranked),
    turnTimerSec: [0, 60, 90, 120, 180, 300].includes(Number(s.turnTimerSec)) ? Number(s.turnTimerSec) : 0,
    visibility: s.visibility === 'private' ? 'private' : 'public',
  };
}

function freeColor(room: Room, preferred?: PlayerColor): PlayerColor {
  const used = new Set(room.seats.map((s) => s.color));
  if (preferred && !used.has(preferred)) return preferred;
  return PLAYER_COLORS.find((c) => !used.has(c))!;
}

export function createRoom(host: UserProfile, id: string, settings: Partial<RoomSettings> | undefined, now: number, name?: string): Room {
  return {
    id,
    name: (name && name.trim().slice(0, 40)) || `${host.displayName}'s table`,
    hostUid: host.uid,
    status: 'open',
    settings: normalizeSettings(settings),
    seats: [{ uid: host.uid, name: host.displayName, color: 'coral', ready: true, isBot: false, rating: host.rating }],
    memberUids: [host.uid],
    invitedUids: [],
    gameId: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function joinRoom(room: Room, user: UserProfile, now: number): Room {
  const r = structuredClone(room);
  if (r.seats.some((s) => s.uid === user.uid)) return r;
  if (r.status === 'playing' || r.status === 'finished') {
    // Join as spectator so the user can watch and chat.
    if (!r.memberUids.includes(user.uid)) r.memberUids.push(user.uid);
    r.updatedAt = now;
    return r;
  }
  if (r.status !== 'open') throw new RuleError('This room is closed.');
  if (r.settings.visibility === 'private' && !r.invitedUids.includes(user.uid) && r.hostUid !== user.uid) {
    // Private rooms still admit anyone holding the code/link: the code is the invitation.
  }
  if (r.seats.length >= r.settings.maxPlayers) throw new RuleError('This table is full.');
  r.seats.push({ uid: user.uid, name: user.displayName, color: freeColor(r), ready: false, isBot: false, rating: user.rating });
  if (!r.memberUids.includes(user.uid)) r.memberUids.push(user.uid);
  r.invitedUids = r.invitedUids.filter((u) => u !== user.uid);
  r.updatedAt = now;
  return r;
}

export function leaveRoom(room: Room, uid: string, now: number): Room {
  const r = structuredClone(room);
  if (r.status === 'open') {
    r.seats = r.seats.filter((s) => s.uid !== uid);
    r.memberUids = r.memberUids.filter((u) => u !== uid);
    if (r.hostUid === uid) {
      const nextHost = r.seats.find((s) => !s.isBot);
      if (nextHost) {
        r.hostUid = nextHost.uid;
        nextHost.ready = true;
      } else {
        r.status = 'closed';
        r.seats = [];
      }
    }
  }
  r.updatedAt = now;
  return r;
}

export function updateSeat(room: Room, uid: string, patch: { color?: PlayerColor; ready?: boolean }, now: number): Room {
  const r = structuredClone(room);
  if (r.status !== 'open') throw new RuleError('The game has already started.');
  const seat = r.seats.find((s) => s.uid === uid);
  if (!seat) throw new RuleError('You are not seated here.');
  if (patch.color && patch.color !== seat.color) {
    if (!PLAYER_COLORS.includes(patch.color)) throw new RuleError('Unknown color.');
    if (r.seats.some((s) => s.color === patch.color)) throw new RuleError('That color is taken.');
    seat.color = patch.color;
  }
  if (typeof patch.ready === 'boolean') seat.ready = patch.ready || r.hostUid === uid;
  r.updatedAt = now;
  return r;
}

export function updateRoomSettings(room: Room, uid: string, settings: Partial<RoomSettings>, now: number): Room {
  const r = structuredClone(room);
  if (r.hostUid !== uid) throw new RuleError('Only the host can change the table.');
  if (r.status !== 'open') throw new RuleError('The game has already started.');
  r.settings = normalizeSettings(settings, r.settings);
  if (r.seats.length > r.settings.maxPlayers) throw new RuleError('Remove a seat before lowering the player count.');
  r.updatedAt = now;
  return r;
}

export function addBot(room: Room, uid: string, now: number): Room {
  const r = structuredClone(room);
  if (r.hostUid !== uid) throw new RuleError('Only the host can seat a bot.');
  if (r.status !== 'open') throw new RuleError('The game has already started.');
  if (r.seats.length >= r.settings.maxPlayers) throw new RuleError('This table is full.');
  const taken = new Set(r.seats.map((s) => s.name));
  const name = BOT_NAMES.find((n) => !taken.has(n)) ?? `Bot ${r.seats.length + 1}`;
  const botUid = `bot:${r.id}:${r.seats.length}:${now % 100000}`;
  r.seats.push({ uid: botUid, name, color: freeColor(r), ready: true, isBot: true, rating: BOT_RATING });
  r.updatedAt = now;
  return r;
}

export function removeSeat(room: Room, hostUid: string, target: string, now: number): Room {
  const r = structuredClone(room);
  if (r.hostUid !== hostUid) throw new RuleError('Only the host can remove a seat.');
  if (r.status !== 'open') throw new RuleError('The game has already started.');
  if (target === hostUid) throw new RuleError('The host cannot remove themself; leave the room instead.');
  r.seats = r.seats.filter((s) => s.uid !== target);
  r.memberUids = r.memberUids.filter((u) => u !== target);
  r.updatedAt = now;
  return r;
}

export function inviteToRoom(room: Room, uid: string, target: string, now: number): Room {
  const r = structuredClone(room);
  if (!r.seats.some((s) => s.uid === uid)) throw new RuleError('Only seated players can invite.');
  if (r.status !== 'open') throw new RuleError('The game has already started.');
  if (!r.invitedUids.includes(target)) r.invitedUids.push(target);
  r.updatedAt = now;
  return r;
}

export function effectiveRanked(room: Room): boolean {
  return room.settings.ranked && room.seats.every((s) => !s.isBot);
}

export function startRoomGame(room: Room, uid: string, gameId: string, seed: number, now: number): { room: Room; game: GameState } {
  const r = structuredClone(room);
  if (r.hostUid !== uid) throw new RuleError('Only the host can start the game.');
  if (r.status !== 'open') throw new RuleError('The game has already started.');
  if (r.seats.length < 2) throw new RuleError('Seat at least two houses (add a bot to play solo).');
  const notReady = r.seats.filter((s) => !s.ready && s.uid !== r.hostUid);
  if (notReady.length) throw new RuleError(`Waiting for ${notReady.map((s) => s.name).join(', ')} to be ready.`);
  const game0 = createGame({
    id: gameId,
    seed,
    now,
    players: r.seats.map((s) => ({ uid: s.uid, name: s.name, color: s.color, isBot: s.isBot, rating: s.rating })),
    settings: { rounds: r.settings.rounds, turnTimerSec: r.settings.turnTimerSec, ranked: effectiveRanked(r) },
  });
  game0.roomId = r.id;
  const game = runAutopilot(game0, now);
  r.status = 'playing';
  r.gameId = gameId;
  r.updatedAt = now;
  return { room: r, game };
}

/** Build the result record (with rating changes when ranked) for a finished game. */
export function buildGameResult(
  game: GameState,
  roomId: string,
  profiles: Record<string, Pick<UserProfile, 'rating' | 'ratedGames'> | undefined>,
  now: number
): GameResult {
  if (game.phase !== 'finished' || !game.finalScores) throw new RuleError('The game is not finished.');
  const ranked = game.settings.ranked;
  const changes = ranked
    ? computeRatingChanges(
        game.finalScores
          .filter((s) => !game.players[s.uid].isBot)
          .map((s) => ({
            uid: s.uid,
            rating: profiles[s.uid]?.rating ?? DEFAULT_RATING,
            ratedGames: profiles[s.uid]?.ratedGames ?? 0,
            rank: s.rank,
          }))
      )
    : {};
  return {
    gameId: game.id,
    roomId,
    finishedAt: now,
    ranked,
    rounds: game.settings.rounds,
    playerUids: game.order.filter((u) => !game.players[u].isBot),
    players: game.finalScores.map((s) => {
      const p = game.players[s.uid];
      const ch = changes[s.uid];
      return {
        uid: s.uid,
        name: p.name,
        color: p.color,
        isBot: p.isBot,
        rank: s.rank,
        score: s.total,
        ...(ch ? { ratingBefore: ch.before, ratingAfter: ch.after } : {}),
      };
    }),
  };
}

export function newProfile(uid: string, displayName: string, isGuest: boolean, now: number): UserProfile {
  return {
    uid,
    displayName,
    nameLower: displayName.toLowerCase(),
    isGuest,
    rating: DEFAULT_RATING,
    ratedGames: 0,
    gamesPlayed: 0,
    wins: 0,
    createdAt: now,
    lastSeenAt: now,
  };
}

/** Apply a finished game's result to a player's profile. */
export function applyResultToProfile(profile: UserProfile, result: GameResult): UserProfile {
  const row = result.players.find((p) => p.uid === profile.uid);
  if (!row) return profile;
  const next = { ...profile, gamesPlayed: profile.gamesPlayed + 1, wins: profile.wins + (row.rank === 1 ? 1 : 0) };
  if (result.ranked && row.ratingAfter !== undefined) {
    next.rating = row.ratingAfter;
    next.ratedGames = profile.ratedGames + 1;
  }
  return next;
}
