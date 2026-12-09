// A heuristic autopilot. It plays reasonably, never stalls, and is deterministic.
import { GOOD_INFO, MARKET_MAX, RINGS } from './content/board.js';
import { CHARTER_BY_ID } from './content/charters.js';
import { ORDER_BY_ID } from './content/orders.js';
import { previewLight, registerBot } from './game.js';
import {
  canFoundOn,
  deliveryAccess,
  foundCost,
  hasGoods,
  hasHarbor,
  lampRange,
  totalGoods,
  towerCost,
} from './rules.js';
import { Command, GOODS, GameState, Good, Goods, Island } from './types.js';

const PATRON_PREFERENCE = ['harbormaster', 'cartographer', 'patroness', 'lampwright', 'keeper', 'wayfarer', 'countess', 'merchant', 'glassblower', 'tidecaller'];

function goodValue(state: GameState, g: Good): number {
  return (state.market[g] + GOOD_INFO[g].base) / 2;
}

function terrainValue(state: GameState, island: Island, uid: string): number {
  if (island.terrain === 'shoal') return -99;
  const g = island.terrain as Good;
  const owned = state.islands.filter((i) => hasHarbor(i, uid) && i.terrain === g).length;
  return goodValue(state, g) - owned * 0.6;
}

function valueOfGains(state: GameState, g: Goods & { coins?: number } | undefined): number {
  if (!g) return 0;
  return GOODS.reduce((a, x) => a + (g[x] ?? 0) * goodValue(state, x), 0) + (g.coins ?? 0);
}

function missing(player: GameState['players'][string], cost: Goods): Goods {
  const out: Goods = {};
  for (const g of GOODS) {
    const need = (cost[g] ?? 0) - (player.goods[g] ?? 0);
    if (need > 0) out[g] = need;
  }
  return out;
}

export function decideBotCommand(state: GameState, uid: string): Command {
  const player = state.players[uid];

  if (state.phase === 'patrons') {
    const opts = state.patronOptions[uid];
    const best = [...opts].sort((a, b) => PATRON_PREFERENCE.indexOf(a) - PATRON_PREFERENCE.indexOf(b))[0];
    return { type: 'choosePatron', patronId: best };
  }

  if (state.phase === 'placement') {
    const placed = state.islands.filter((i) => hasHarbor(i, uid)).length;
    let best: Island | null = null;
    let bestScore = -Infinity;
    for (const island of state.islands) {
      if (island.terrain === 'shoal' || island.harbors.length >= RINGS[island.ring].berths || hasHarbor(island, uid)) continue;
      if (placed === 0 && island.ring !== 0) continue;
      if (placed >= 1 && island.ring === 2) continue;
      const score = terrainValue(state, island, uid) + (island.ring === 1 ? 1 : 0) - island.harbors.length * 0.3 + (island.index % 5) * 0.01;
      if (score > bestScore) {
        bestScore = score;
        best = island;
      }
    }
    return { type: 'place', islandId: best!.id };
  }

  if (state.phase === 'lamp') {
    const { min, max } = lampRange(state, uid);
    let bestSteps = Math.max(1, min);
    let bestScore = -Infinity;
    for (let s = min; s <= max; s++) {
      const hour = (state.beam + s) % 12;
      const gains = previewLight(state, hour);
      const mine = valueOfGains(state, gains[uid]);
      const others = Math.max(0, ...Object.entries(gains).filter(([u]) => u !== uid).map(([, g]) => valueOfGains(state, g)));
      const ownGoods = gains[uid] && GOODS.some((g) => (gains[uid][g] ?? 0) > 0);
      const score = (ownGoods ? mine : 1) - others * 0.4 + s * 0.01;
      if (score > bestScore) {
        bestScore = score;
        bestSteps = s;
      }
    }
    return { type: 'swing', steps: bestSteps };
  }

  if (state.phase !== 'actions' || state.actionsLeft <= 0) return { type: 'endTurn' };

  const candidates: { score: number; cmd: Command }[] = [];

  // Deliver orders.
  for (const id of state.orderDisplay) {
    const order = ORDER_BY_ID[id];
    const access = deliveryAccess(state, uid, order);
    if (!access || !hasGoods(player, order.goods) || player.coins < access.coins) continue;
    candidates.push({ score: 3 + order.vp * 1.4 + order.coins * 0.5 - access.coins * 0.6, cmd: { type: 'deliver', orderId: id } });
  }

  // Commission charters.
  for (const id of state.charterDisplay) {
    const card = CHARTER_BY_ID[id];
    const { coins = 0, ...goods } = card.cost;
    if (player.coins < coins || !hasGoods(player, goods)) continue;
    const engine = card.era === 1 ? 2.5 : card.era === 2 ? 1.5 : 0.5;
    candidates.push({ score: 2 + card.vp * 1.3 + engine, cmd: { type: 'commission', charterId: id } });
  }

  // Raise towers.
  if (player.towersLeft > 0 && hasGoods(player, towerCost(state, uid))) {
    const mine = state.islands.filter((i) => i.harbors.some((h) => h.owner === uid && !h.tower));
    mine.sort((a, b) => terrainValue(state, b, uid) - terrainValue(state, a, uid));
    if (mine[0]) candidates.push({ score: 7.5, cmd: { type: 'tower', islandId: mine[0].id } });
  }

  // Found harbors.
  if (player.harborsLeft > 0) {
    for (const island of state.islands) {
      if (canFoundOn(state, uid, island)) continue;
      if (!hasGoods(player, foundCost(state, uid, island.ring))) continue;
      const score = 4 + island.ring * 1.2 + terrainValue(state, island, uid) * 0.5;
      candidates.push({ score, cmd: { type: 'found', islandId: island.id } });
    }
  }

  // Buy toward the best order we can reach.
  const target = state.orderDisplay
    .map((id) => ORDER_BY_ID[id])
    .filter((o) => deliveryAccess(state, uid, o))
    .sort((a, b) => b.vp - a.vp)[0];
  if (target) {
    const need = missing(player, target.goods);
    const needList = GOODS.flatMap((g) => Array(need[g] ?? 0).fill(g) as Good[]);
    const price = buyTotal(state, needList);
    if (needList.length > 0 && needList.length <= 2 && price <= player.coins - 1) {
      candidates.push({ score: 3 + target.vp * 0.3, cmd: { type: 'trade', ops: needList.map((g) => ({ op: 'buy' as const, good: g })) } });
    }
  }

  // Save up for a tower once the network is established.
  const myHarbors = state.islands.filter((i) => hasHarbor(i, uid)).length;
  if (player.towersLeft > 0 && myHarbors >= 3) {
    const need = missing(player, towerCost(state, uid));
    const needList = GOODS.flatMap((g) => Array(need[g] ?? 0).fill(g) as Good[]);
    const price = buyTotal(state, needList);
    if (needList.length > 0 && needList.length <= 2 && price <= player.coins) {
      candidates.push({ score: myHarbors >= 4 ? 5.8 : 4.2, cmd: { type: 'trade', ops: needList.map((g) => ({ op: 'buy' as const, good: g })) } });
    }
  }

  // Sell surplus when the hold is getting full.
  if (totalGoods(player) >= 8) {
    const richest = [...GOODS].sort((a, b) => player.goods[b] * state.market[b] - player.goods[a] * state.market[a])[0];
    if (player.goods[richest] > 0) candidates.push({ score: 2.5, cmd: { type: 'trade', ops: [{ op: 'sell', good: richest }, ...(player.goods[richest] > 1 ? [{ op: 'sell' as const, good: richest }] : [])] } });
  }

  // Forage is always possible.
  const lacking = (['kelp', 'timber', 'salt'] as ('kelp' | 'timber' | 'salt')[]).sort((a, b) => player.goods[a] - player.goods[b])[0];
  candidates.push({ score: player.coins < 3 ? 1.6 : 1.2, cmd: { type: 'forage', take: player.coins < 3 ? 'coins' : lacking } });

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].cmd;
}

registerBot(decideBotCommand);

/** Total cost of buying these goods in order; each purchase raises that good's price by 1. */
function buyTotal(state: GameState, goods: Good[]): number {
  const market = { ...state.market };
  let total = 0;
  for (const g of goods) {
    total += market[g] + 1;
    market[g] = Math.min(MARKET_MAX, market[g] + 1);
  }
  return total;
}
