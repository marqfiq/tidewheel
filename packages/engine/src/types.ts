// Core types for the Tidewheel rules engine. Pure data: no browser, no Firebase.

export const GOODS = ['kelp', 'timber', 'salt', 'pearl', 'glass'] as const;
export type Good = (typeof GOODS)[number];
export type Goods = Partial<Record<Good, number>>;

export type Terrain = 'kelp' | 'timber' | 'salt' | 'pearl' | 'glass' | 'shoal';

/** Ring index: 0 = outer (Driftmarch), 1 = middle (Lanternrun), 2 = inner (Hollows). */
export type RingIndex = 0 | 1 | 2;

export interface Harbor {
  owner: string;
  tower: boolean;
}

export interface Island {
  id: string; // e.g. "r0-3"
  ring: RingIndex;
  index: number; // 0..11 position within the ring
  terrain: Terrain;
  name: string;
  harbors: Harbor[];
}

export type PlayerColor = 'coral' | 'teal' | 'amber' | 'violet' | 'jade' | 'rose';

export interface PlayerStats {
  ordersDelivered: number;
  lampOrders: number;
  pearlOrders: number;
  portsVisited: string[];
  pulls: number;
  reckoningVp: number;
  orderVp: number;
  produced: number;
}

export interface PlayerState {
  uid: string;
  name: string;
  color: PlayerColor;
  isBot: boolean;
  resigned: boolean;
  coins: number;
  goods: Record<Good, number>;
  vp: number; // public running VP (excluding hidden patron & end-game bonuses)
  charters: string[];
  harborsLeft: number;
  towersLeft: number;
  stats: PlayerStats;
  rating?: number;
}

export type ChoiceAction =
  | 'found'
  | 'tower'
  | 'trade'
  | 'deliver'
  | 'commission'
  | 'pull'
  | 'forage';

export interface TradeOffer {
  from: string;
  give: Goods;
  want: Goods;
  createdAt: number;
}

export type Phase = 'patrons' | 'placement' | 'lamp' | 'actions' | 'finished';

export interface LogEntry {
  n: number;
  round: number;
  uid?: string;
  text: string;
  kind: 'info' | 'produce' | 'action' | 'round' | 'reckon' | 'score' | 'system';
}

export interface ScoreBreakdown {
  uid: string;
  harbors: number;
  towers: number;
  orders: number;
  charters: number;
  charterBonus: number;
  reckoning: number;
  patron: number;
  coins: number;
  total: number;
  rank: number;
}

export interface GameSettings {
  rounds: 6 | 9;
  turnTimerSec: number; // 0 = off
  ranked: boolean;
}

export interface GameState {
  id: string;
  roomId?: string;
  version: number;
  seed: number;
  rngState: number;
  createdAt: number;
  updatedAt: number;
  settings: GameSettings;
  phase: Phase;
  round: number; // 1-based
  turnInRound: number; // 0-based index into seat order for this round
  order: string[]; // seat order (uids)
  firstPlayerIndex: number; // rotates each round
  /** This round's turn sequence: the rotation from firstPlayerIndex, or, in the last round of
   * a Watch (Last Light), by score with the leader first. Absent in games saved before the rule. */
  turnOrder?: string[];
  activeUid: string | null;
  turnStartedAt: number;
  actionsLeft: number;
  pulledThisTurn: number;
  offerUsedThisTurn: boolean;
  placementQueue: string[];
  beam: number; // hour 0..11
  offsets: [number, number, number];
  islands: Island[]; // 36 sectors, ring-major
  players: Record<string, PlayerState>;
  market: Record<Good, number>;
  orderDisplay: string[];
  orderDeck: string[];
  charterDisplay: string[];
  charterDecks: [string[], string[], string[]];
  currentDeck: string[];
  current: string;
  nextCurrent: string;
  patrons: Record<string, string | null>; // hidden
  patronOptions: Record<string, string[]>; // hidden
  offer: TradeOffer | null;
  log: LogEntry[];
  logCounter: number;
  lastLight: { hour: number; by: string; gains: Record<string, Goods> } | null;
  winnerUid: string | null;
  finalScores: ScoreBreakdown[] | null;
}

export type Command =
  | { type: 'choosePatron'; patronId: string }
  | { type: 'place'; islandId: string }
  | { type: 'swing'; steps: number }
  | { type: 'found'; islandId: string }
  | { type: 'tower'; islandId: string }
  | { type: 'trade'; ops: { op: 'buy' | 'sell'; good: Good }[] }
  | { type: 'deliver'; orderId: string }
  | { type: 'commission'; charterId: string }
  | { type: 'pull'; ring: RingIndex; dir: 1 | -1 }
  | { type: 'forage'; take: 'coins' | 'kelp' | 'timber' | 'salt' }
  | { type: 'offer'; give: Goods; want: Goods }
  | { type: 'cancelOffer' }
  | { type: 'acceptOffer' }
  | { type: 'endTurn' }
  | { type: 'resign' }
  | { type: 'claimTimeout' };

export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

/** The hidden-information-free projection of a game that every seat may read. */
export type PublicGameView = Omit<
  GameState,
  'patrons' | 'patronOptions' | 'orderDeck' | 'charterDecks' | 'currentDeck' | 'rngState' | 'seed'
> & {
  orderDeckCount: number;
  charterDeckCounts: [number, number, number];
  patronChosen: Record<string, boolean>;
};

export interface PrivateView {
  uid: string;
  patron: string | null;
  patronOptions: string[];
}
