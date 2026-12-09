import { RINGS } from './content/board.js';
import { CHARTER_BY_ID } from './content/charters.js';
import { PATRON_BY_ID } from './content/patrons.js';
import { effectsOf, presence, totalGoods } from './rules.js';
import type { GameState, RingIndex, ScoreBreakdown } from './types.js';
import { GOODS } from './types.js';

/** Majority awards for one ring. Returns uid -> VP. */
export function reckonRing(state: Pick<GameState, 'islands' | 'players' | 'order'>, ring: RingIndex): Record<string, number> {
  const [first, second] = RINGS[ring].reckoning;
  const rows = state.order
    .map((uid) => ({ uid, p: presence(state, uid, ring) }))
    .filter((r) => r.p > 0)
    .sort((a, b) => b.p - a.p);
  const out: Record<string, number> = {};
  if (rows.length === 0) return out;
  const top = rows.filter((r) => r.p === rows[0].p);
  if (top.length > 1) {
    const share = Math.floor((first + second) / 2);
    for (const r of top) out[r.uid] = share;
    return out;
  }
  out[top[0].uid] = first;
  const rest = rows.slice(1);
  if (rest.length === 0) return out;
  const seconds = rest.filter((r) => r.p === rest[0].p);
  const val = seconds.length > 1 ? Math.max(1, Math.floor(second / 2)) : second;
  for (const r of seconds) out[r.uid] = val;
  return out;
}

export function countBuildings(state: Pick<GameState, 'islands'>, uid: string): { harbors: number; towers: number } {
  let harbors = 0;
  let towers = 0;
  for (const island of state.islands) {
    for (const h of island.harbors) {
      if (h.owner !== uid) continue;
      if (h.tower) towers++;
      else harbors++;
    }
  }
  return { harbors, towers };
}

export function charterEndBonus(state: Pick<GameState, 'islands' | 'players'>, uid: string): number {
  const p = state.players[uid];
  const { harbors, towers } = countBuildings(state, uid);
  let vp = 0;
  for (const e of effectsOf(p)) {
    switch (e.kind) {
      case 'endHarborsInRing':
        vp += e.vp * state.islands.filter((i) => i.ring === e.ring && i.harbors.some((h) => h.owner === uid)).length;
        break;
      case 'endTowers':
        vp += e.vp * towers;
        break;
      case 'endOrders':
        vp += e.vp * p.stats.ordersDelivered;
        break;
      case 'endCharters':
        vp += e.vp * p.charters.length;
        break;
      case 'endGoodsSet':
        vp += e.vp * Math.min(...GOODS.map((g) => p.goods[g] ?? 0));
        break;
      case 'endGood':
        vp += e.vp * Math.floor((p.goods[e.good] ?? 0) / e.per);
        break;
      case 'endCoins':
        vp += Math.floor(p.coins / e.per);
        break;
      case 'endRings': {
        const rings = new Set(state.islands.filter((i) => i.harbors.some((h) => h.owner === uid)).map((i) => i.ring));
        vp += e.vp * rings.size;
        break;
      }
      default:
        break;
    }
  }
  void harbors;
  return vp;
}

export function patronScore(state: Pick<GameState, 'islands' | 'players'>, uid: string, patronId: string | null): number {
  if (!patronId) return 0;
  const rule = PATRON_BY_ID[patronId].rule;
  const p = state.players[uid];
  const { harbors, towers } = countBuildings(state, uid);
  switch (rule.kind) {
    case 'pearlOrders':
      return rule.vp * p.stats.pearlOrders;
    case 'ringsWithTwo': {
      let n = 0;
      for (const r of [0, 1, 2]) {
        const c = state.islands.filter((i) => i.ring === r && i.harbors.some((h) => h.owner === uid)).length;
        if (c >= 2) n++;
      }
      return rule.vp * n;
    }
    case 'towers':
      return rule.vp * towers;
    case 'harbors':
      return rule.vp * (harbors + towers);
    case 'glassHeld':
      return rule.vp * (p.goods.glass ?? 0);
    case 'pulls':
      return Math.min(rule.max, rule.vp * p.stats.pulls);
    case 'coins':
      return Math.floor(p.coins / rule.per);
    case 'ports':
      return rule.vp * p.stats.portsVisited.length;
    case 'lampOrders':
      return rule.vp * p.stats.lampOrders;
    case 'charters':
      return rule.vp * p.charters.length;
  }
}

/** VP everyone can see right now (no patron, no end-game charter bonuses, no coins). */
export function visibleScore(state: Pick<GameState, 'islands' | 'players'>, uid: string): number {
  const p = state.players[uid];
  const { harbors, towers } = countBuildings(state, uid);
  return harbors + towers * 3 + p.vp;
}

export function finalScores(state: GameState): ScoreBreakdown[] {
  const rows: ScoreBreakdown[] = state.order.map((uid) => {
    const p = state.players[uid];
    const { harbors, towers } = countBuildings(state, uid);
    const charters = p.charters.reduce((a, id) => a + CHARTER_BY_ID[id].vp, 0);
    const charterBonus = charterEndBonus(state, uid);
    const patron = patronScore(state, uid, state.patrons[uid] ?? null);
    const coins = Math.floor(p.coins / 4);
    const orders = p.stats.orderVp;
    const reckoning = p.stats.reckoningVp;
    const total = harbors + towers * 3 + orders + charters + charterBonus + reckoning + patron + coins;
    return { uid, harbors, towers: towers * 3, orders, charters, charterBonus, reckoning, patron, coins, total, rank: 0 };
  });
  const key = (r: ScoreBreakdown) => {
    const p = state.players[r.uid];
    return [p.resigned ? 0 : 1, r.total, p.coins, totalGoods(p)];
  };
  rows.sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
    return 0;
  });
  let rank = 0;
  let prev: number[] | null = null;
  rows.forEach((r, i) => {
    const k = key(r);
    if (!prev || k.some((v, j) => v !== prev![j])) rank = i + 1;
    r.rank = rank;
    prev = k;
  });
  return rows;
}
