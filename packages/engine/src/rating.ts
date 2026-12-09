// Multiplayer Elo: every pair of players is treated as a head-to-head result by final rank.

export const DEFAULT_RATING = 1200;
export const MIN_RATING = 100;

export interface RatingEntry {
  uid: string;
  rating: number;
  ratedGames: number;
  rank: number; // 1 = best; equal ranks are draws
}

export interface RatingChange {
  before: number;
  after: number;
  delta: number;
}

export function expectedScore(a: number, b: number): number {
  return 1 / (1 + Math.pow(10, (b - a) / 400));
}

export function kFactor(ratedGames: number): number {
  return ratedGames < 10 ? 40 : 32;
}

export function computeRatingChanges(entries: RatingEntry[]): Record<string, RatingChange> {
  const out: Record<string, RatingChange> = {};
  const n = entries.length;
  if (n < 2) {
    for (const e of entries) out[e.uid] = { before: e.rating, after: e.rating, delta: 0 };
    return out;
  }
  for (const a of entries) {
    let sum = 0;
    for (const b of entries) {
      if (a.uid === b.uid) continue;
      const actual = a.rank < b.rank ? 1 : a.rank === b.rank ? 0.5 : 0;
      sum += actual - expectedScore(a.rating, b.rating);
    }
    const delta = Math.round((kFactor(a.ratedGames) / (n - 1)) * sum);
    const after = Math.max(MIN_RATING, a.rating + delta);
    out[a.uid] = { before: a.rating, after, delta: after - a.rating };
  }
  return out;
}

export function ratingTitle(rating: number): string {
  if (rating >= 1800) return 'Lord of the Lamp';
  if (rating >= 1600) return 'Admiral';
  if (rating >= 1450) return 'Commodore';
  if (rating >= 1300) return 'Captain';
  if (rating >= 1150) return 'First Mate';
  if (rating >= 1000) return 'Bosun';
  return 'Deckhand';
}
