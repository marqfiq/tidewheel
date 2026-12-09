// Pure queries over a game state: geometry, costs and modifiers.
import {
  GOODS_LIMIT,
  HOURS,
  PORT_BY_ID,
  PULL_COST,
  RINGS,
  TOWER_COST,
} from './content/board.js';
import { CHARTER_BY_ID, CharterEffect } from './content/charters.js';
import { CURRENT_BY_ID, CurrentCard } from './content/currents.js';
import { ORDER_BY_ID, OrderCard } from './content/orders.js';
import { mod } from './rng.js';
import type { GameState, Good, Goods, Island, PlayerState, RingIndex } from './types.js';
import { GOODS } from './types.js';

type StateLike = Pick<GameState, 'islands' | 'offsets' | 'players' | 'current'> & Partial<GameState>;

export function hourOf(state: Pick<GameState, 'offsets'>, island: Island): number {
  return mod(island.index + state.offsets[island.ring], HOURS);
}

export function islandAt(state: Pick<GameState, 'offsets' | 'islands'>, ring: RingIndex, hour: number): Island {
  const index = mod(hour - state.offsets[ring], HOURS);
  return state.islands[ring * HOURS + index];
}

export function islandById(state: Pick<GameState, 'islands'>, id: string): Island {
  const island = state.islands.find((i) => i.id === id);
  if (!island) throw new Error(`Unknown island ${id}`);
  return island;
}

export function neighbours(state: Pick<GameState, 'offsets' | 'islands'>, island: Island): Island[] {
  if (island.terrain === 'shoal') return [];
  const out: Island[] = [];
  const ringBase = island.ring * HOURS;
  for (const d of [-1, 1]) {
    const n = state.islands[ringBase + mod(island.index + d, HOURS)];
    if (n.terrain !== 'shoal') out.push(n);
  }
  const h = hourOf(state, island);
  for (const r of [island.ring - 1, island.ring + 1]) {
    if (r < 0 || r > 2) continue;
    const n = islandAt(state, r as RingIndex, h);
    if (n.terrain !== 'shoal') out.push(n);
  }
  return out;
}

export function hasHarbor(island: Island, uid: string): boolean {
  return island.harbors.some((h) => h.owner === uid);
}

export function playerIslands(state: Pick<GameState, 'islands'>, uid: string): Island[] {
  return state.islands.filter((i) => hasHarbor(i, uid));
}

export function currentCard(state: Pick<GameState, 'current'>): CurrentCard {
  return CURRENT_BY_ID[state.current];
}

export function effectsOf(player: PlayerState): CharterEffect[] {
  return player.charters.map((id) => CHARTER_BY_ID[id].effect);
}

function effectsOfKind<K extends CharterEffect['kind']>(
  player: PlayerState,
  kind: K
): Extract<CharterEffect, { kind: K }>[] {
  return effectsOf(player).filter((e): e is Extract<CharterEffect, { kind: K }> => e.kind === kind);
}

export function subtractCost(cost: Goods, good: Good, amount = 1): Goods {
  const next = { ...cost };
  if (next[good]) next[good] = Math.max(0, (next[good] ?? 0) - amount);
  if (next[good] === 0) delete next[good];
  return next;
}

export function foundCost(state: StateLike, uid: string, ring: RingIndex): Goods {
  let cost: Goods = { ...RINGS[ring].foundCost };
  const player = state.players[uid];
  for (const e of effectsOfKind(player, 'foundDiscount')) {
    if (e.ring === undefined || e.ring === ring) cost = subtractCost(cost, e.good);
  }
  const cur = currentCard(state);
  if (cur.foundDiscount) cost = subtractCost(cost, cur.foundDiscount);
  return cost;
}

export function towerCost(state: StateLike, uid: string): Goods {
  let cost: Goods = { ...TOWER_COST };
  for (const e of effectsOfKind(state.players[uid], 'towerDiscount')) cost = subtractCost(cost, e.good);
  return cost;
}

export function pullCost(state: StateLike, uid: string): number {
  let cost = PULL_COST + (currentCard(state).pullDelta ?? 0);
  for (const e of effectsOfKind(state.players[uid], 'pullDiscount')) cost -= e.amount;
  return Math.max(0, cost);
}

export function maxPulls(state: StateLike, uid: string): number {
  return effectsOfKind(state.players[uid], 'extraPull').length > 0 ? 2 : 1;
}

export function lampRange(state: StateLike, uid: string): { min: number; max: number } {
  const player = state.players[uid];
  let max = 3;
  for (const e of effectsOfKind(player, 'lampRange')) max = Math.max(max, e.max);
  const cur = currentCard(state);
  if (cur.lampMax !== undefined) {
    max = cur.lampMax > 3 ? Math.max(max, cur.lampMax) : Math.min(max, cur.lampMax);
  }
  const min = effectsOfKind(player, 'lampHold').length > 0 ? 0 : 1;
  return { min, max };
}

export function wageFor(state: StateLike, uid: string): number {
  let w = 1 + (currentCard(state).wageBonus ?? 0);
  for (const e of effectsOfKind(state.players[uid], 'wage')) w += e.coins;
  return w;
}

export function sellBonus(state: StateLike, uid: string): number {
  let b = currentCard(state).sellBonus ?? 0;
  for (const e of effectsOfKind(state.players[uid], 'sellBonus')) b += e.coins;
  return b;
}

export function tradeLimit(state: StateLike, uid: string): number {
  let n = 3;
  for (const e of effectsOfKind(state.players[uid], 'tradeLimit')) n = Math.max(n, e.ops);
  return n;
}

export function goodsLimit(state: StateLike, uid: string): number {
  let n = GOODS_LIMIT;
  for (const e of effectsOfKind(state.players[uid], 'goodsLimit')) n += e.amount;
  return n;
}

export function forageBonus(state: StateLike, uid: string): number {
  return effectsOfKind(state.players[uid], 'forageBonus').reduce((a, e) => a + e.coins, 0);
}

export function circularDistance(a: number, b: number): number {
  const d = mod(a - b, HOURS);
  return Math.min(d, HOURS - d);
}

/**
 * Coin cost to deliver an order, or null if the player cannot reach it at all.
 * Port orders: distance from the nearest outer-ring harbor to the port.
 * Lamp orders: free with any harbor in the Hollows, otherwise impossible.
 */
export function deliveryAccess(state: StateLike, uid: string, order: OrderCard): { coins: number; fromIsland: string } | null {
  if (order.target === 'lamp') {
    const inner = state.islands.find((i) => i.ring === 2 && hasHarbor(i, uid));
    return inner ? { coins: 0, fromIsland: inner.id } : null;
  }
  const port = PORT_BY_ID[order.target];
  let best: { coins: number; fromIsland: string } | null = null;
  const reach = effectsOfKind(state.players[uid], 'portReach').reduce((a, e) => a + e.free, 0);
  const mult = currentCard(state).portDistanceMultiplier ?? 1;
  for (const island of state.islands) {
    if (island.ring !== 0 || !hasHarbor(island, uid)) continue;
    const dist = Math.max(0, circularDistance(hourOf(state, island), port.hour) - reach) * mult;
    if (!best || dist < best.coins) best = { coins: dist, fromIsland: island.id };
  }
  return best;
}

export function hasGoods(player: PlayerState, cost: Goods): boolean {
  return GOODS.every((g) => (player.goods[g] ?? 0) >= (cost[g] ?? 0));
}

export function totalGoods(player: Pick<PlayerState, 'goods'>): number {
  return GOODS.reduce((a, g) => a + (player.goods[g] ?? 0), 0);
}

export function canFoundOn(state: StateLike, uid: string, island: Island): string | null {
  if (island.terrain === 'shoal') return 'That sector is open water.';
  if (island.harbors.length >= RINGS[island.ring].berths) return 'No free berth on that island.';
  if (hasHarbor(island, uid)) return 'You already have a harbor there.';
  if (island.ring === 0) return null;
  const connected = neighbours(state, island).some((n) => hasHarbor(n, uid));
  return connected ? null : 'Middle and inner islands must be adjacent to one of your harbors right now.';
}

export function orderById(id: string): OrderCard {
  return ORDER_BY_ID[id];
}

export function watchLength(state: Pick<GameState, 'settings'>): number {
  return state.settings.rounds / 3;
}

export function eraOf(state: Pick<GameState, 'settings' | 'round'>): 1 | 2 | 3 {
  const e = Math.floor((Math.max(1, state.round) - 1) / watchLength(state)) + 1;
  return Math.min(3, e) as 1 | 2 | 3;
}

export function presence(state: Pick<GameState, 'islands' | 'players'>, uid: string, ring: RingIndex): number {
  let p = 0;
  for (const island of state.islands) {
    if (island.ring !== ring) continue;
    for (const h of island.harbors) if (h.owner === uid) p += h.tower ? 2 : 1;
  }
  if (p > 0) {
    for (const e of effectsOfKind(state.players[uid], 'reckonPresence')) if (e.ring === ring) p += e.amount;
  }
  return p;
}
