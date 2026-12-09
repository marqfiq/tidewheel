// The authoritative Tidewheel state machine.
import {
  GOOD_INFO,
  HARBORS_PER_PLAYER,
  HOURS,
  ISLAND_NAMES,
  MARKET_MAX,
  MARKET_MIN,
  PORT_BY_ID,
  RINGS,
  STARTING_COINS,
  STARTING_GOODS,
  TOWERS_PER_PLAYER,
  ROMAN_HOURS,
} from './content/board.js';
import { CHARTERS, CHARTER_BY_ID } from './content/charters.js';
import { CURRENTS } from './content/currents.js';
import { ORDERS, ORDER_BY_ID } from './content/orders.js';
import { PATRONS, PATRON_BY_ID } from './content/patrons.js';
import { mod, shuffleInPlace } from './rng.js';
import {
  canFoundOn,
  currentCard,
  deliveryAccess,
  effectsOf,
  eraOf,
  forageBonus,
  foundCost,
  goodsLimit,
  hasGoods,
  hasHarbor,
  islandAt,
  islandById,
  lampRange,
  maxPulls,
  pullCost,
  sellBonus,
  totalGoods,
  towerCost,
  tradeLimit,
  wageFor,
  watchLength,
} from './rules.js';
import { finalScores, reckonRing, visibleScore } from './scoring.js';
import {
  Command,
  GOODS,
  GameSettings,
  GameState,
  Good,
  Goods,
  Island,
  LogEntry,
  PlayerColor,
  PlayerState,
  RingIndex,
  RuleError,
} from './types.js';

export interface NewPlayer {
  uid: string;
  name: string;
  color: PlayerColor;
  isBot?: boolean;
  rating?: number;
}

export interface NewGameInput {
  id: string;
  seed: number;
  players: NewPlayer[];
  settings?: Partial<GameSettings>;
  now: number;
}

const DISPLAY_SIZE = 4;
const MAX_LOG = 250;

export function createGame(input: NewGameInput): GameState {
  if (input.players.length < 2 || input.players.length > 4) {
    throw new RuleError('Tidewheel seats 2 to 4 houses.');
  }
  const holder = { rngState: input.seed | 0 || 1 };
  const settings: GameSettings = {
    rounds: input.settings?.rounds === 6 ? 6 : 9,
    turnTimerSec: input.settings?.turnTimerSec ?? 0,
    ranked: input.settings?.ranked ?? false,
  };

  const names: Record<string, string[]> = {};
  for (const [t, list] of Object.entries(ISLAND_NAMES)) names[t] = shuffleInPlace([...list], holder);
  const islands: Island[] = [];
  for (const ring of [0, 1, 2] as RingIndex[]) {
    const terrains = shuffleInPlace([...RINGS[ring].terrains], holder);
    terrains.forEach((terrain, index) => {
      islands.push({
        id: `r${ring}-${index}`,
        ring,
        index,
        terrain,
        name: terrain === 'shoal' ? 'Open water' : names[terrain].shift() ?? GOOD_INFO[terrain].name,
        harbors: [],
      });
    });
  }

  const order = shuffleInPlace(input.players.map((p) => p.uid), holder);
  const players: Record<string, PlayerState> = {};
  for (const p of input.players) {
    players[p.uid] = {
      uid: p.uid,
      name: p.name,
      color: p.color,
      isBot: Boolean(p.isBot),
      resigned: false,
      coins: STARTING_COINS,
      goods: { kelp: 0, timber: 0, salt: 0, pearl: 0, glass: 0, ...STARTING_GOODS } as Record<Good, number>,
      vp: 0,
      charters: [],
      harborsLeft: HARBORS_PER_PLAYER,
      towersLeft: TOWERS_PER_PLAYER,
      stats: { ordersDelivered: 0, lampOrders: 0, pearlOrders: 0, portsVisited: [], pulls: 0, reckoningVp: 0, orderVp: 0, produced: 0 },
      ...(p.rating !== undefined ? { rating: p.rating } : {}),
    };
  }

  const orderDeck = shuffleInPlace(ORDERS.map((o) => o.id), holder);
  const charterDecks: [string[], string[], string[]] = [1, 2, 3].map((era) =>
    shuffleInPlace(CHARTERS.filter((c) => c.era === era).map((c) => c.id), holder)
  ) as [string[], string[], string[]];
  const currentDeck = shuffleInPlace(CURRENTS.map((c) => c.id), holder);
  const patronDeck = shuffleInPlace(PATRONS.map((p) => p.id), holder);

  const patronOptions: Record<string, string[]> = {};
  const patrons: Record<string, string | null> = {};
  for (const uid of order) {
    patronOptions[uid] = [patronDeck.pop()!, patronDeck.pop()!];
    patrons[uid] = null;
  }

  const state: GameState = {
    id: input.id,
    version: 1,
    seed: input.seed,
    rngState: holder.rngState,
    createdAt: input.now,
    updatedAt: input.now,
    settings,
    phase: 'patrons',
    round: 0,
    turnInRound: 0,
    order,
    firstPlayerIndex: 0,
    activeUid: null,
    turnStartedAt: input.now,
    actionsLeft: 0,
    pulledThisTurn: 0,
    offerUsedThisTurn: false,
    placementQueue: [...order, ...[...order].reverse()],
    beam: 0,
    offsets: [0, 0, 0],
    islands,
    players,
    market: { kelp: 2, timber: 2, salt: 2, pearl: 4, glass: 5 },
    orderDisplay: orderDeck.splice(0, DISPLAY_SIZE),
    orderDeck,
    charterDisplay: charterDecks[0].splice(0, DISPLAY_SIZE),
    charterDecks,
    currentDeck,
    current: currentDeck.pop()!,
    nextCurrent: currentDeck.pop()!,
    patrons,
    patronOptions,
    offer: null,
    log: [],
    logCounter: 0,
    lastLight: null,
    winnerUid: null,
    finalScores: null,
  };
  log(state, 'The houses gather at the Turning Sea. Each chooses a secret Patron.', 'system');
  return state;
}

function log(state: GameState, text: string, kind: LogEntry['kind'] = 'info', uid?: string): void {
  state.logCounter += 1;
  state.log.push({ n: state.logCounter, round: state.round, text, kind, ...(uid ? { uid } : {}) });
  if (state.log.length > MAX_LOG) state.log.splice(0, state.log.length - MAX_LOG);
}

export function goodsText(goods: Goods): string {
  const parts = GOODS.filter((g) => (goods[g] ?? 0) > 0).map((g) => `${goods[g]} ${GOOD_INFO[g].name}`);
  return parts.length ? parts.join(', ') : 'nothing';
}

export function gainsText(g: Goods & { coins?: number }): string {
  const parts = GOODS.filter((x) => (g[x] ?? 0) > 0).map((x) => `${g[x]} ${GOOD_INFO[x].name}`);
  if (g.coins) parts.push(`${g.coins} coin${g.coins > 1 ? 's' : ''}`);
  return parts.length ? parts.join(', ') : 'nothing';
}

function pay(player: PlayerState, cost: Goods): void {
  if (!hasGoods(player, cost)) throw new RuleError(`You need ${goodsText(cost)}.`);
  for (const g of GOODS) player.goods[g] -= cost[g] ?? 0;
}

function gain(player: PlayerState, goods: Goods): void {
  for (const g of GOODS) player.goods[g] += goods[g] ?? 0;
}

function name(state: GameState, uid: string): string {
  return state.players[uid]?.name ?? 'Someone';
}

function validGoods(goods: Goods): boolean {
  return Object.entries(goods).every(
    ([g, n]) => (GOODS as readonly string[]).includes(g) && Number.isInteger(n) && (n as number) >= 0
  );
}

// ── Turn structure ───────────────────────────────────────────────────────────

function startTurn(state: GameState, now: number): void {
  const n = state.order.length;
  state.activeUid = state.turnOrder?.[state.turnInRound] ?? state.order[(state.firstPlayerIndex + state.turnInRound) % n];
  state.phase = 'lamp';
  state.actionsLeft = 0;
  state.pulledThisTurn = 0;
  state.offerUsedThisTurn = false;
  state.offer = null;
  state.turnStartedAt = now;
}

/** True when this round closes a Watch, so a Reckoning follows it. */
export function isLastLightRound(state: Pick<GameState, 'round' | 'settings'>): boolean {
  return state.round > 0 && state.round % watchLength(state) === 0;
}

/**
 * Turn sequence for the current round. Normally the start player rotates each round. In the
 * last round of each Watch (Last Light) houses play in order of score, leader first, so the
 * house furthest behind has the last word before the Reckoning; ties keep the rotation order.
 * Without this, the same seat can move last before every Reckoning (seat 2 in a 3-player game).
 */
export function roundTurnOrder(state: GameState): string[] {
  const n = state.order.length;
  const rotation = Array.from({ length: n }, (_, i) => state.order[(state.firstPlayerIndex + i) % n]);
  if (!isLastLightRound(state)) return rotation;
  const score = Object.fromEntries(rotation.map((u) => [u, visibleScore(state, u)]));
  return rotation
    .map((u, i) => ({ u, i }))
    .sort((a, b) => score[b.u] - score[a.u] || a.i - b.i)
    .map((x) => x.u);
}

function startRound(state: GameState, now: number): void {
  state.round += 1;
  state.turnInRound = 0;
  state.turnOrder = roundTurnOrder(state);
  const cur = currentCard(state);
  log(state, `Round ${state.round} — the current is ${cur.name}. ${cur.text}`, 'round');
  if (isLastLightRound(state)) {
    log(state, `Last Light: the Reckoning follows this round, so houses play in order of points, leader first. ${name(state, state.turnOrder[state.turnOrder.length - 1])} has the last word.`, 'round');
  }
  startTurn(state, now);
}

function drawCurrent(state: GameState): string {
  if (state.currentDeck.length === 0) {
    state.currentDeck = shuffleInPlace(
      CURRENTS.map((c) => c.id).filter((id) => id !== state.current && id !== state.nextCurrent),
      state
    );
  }
  return state.currentDeck.pop()!;
}

function refillOrders(state: GameState): void {
  while (state.orderDisplay.length < DISPLAY_SIZE && state.orderDeck.length > 0) {
    state.orderDisplay.push(state.orderDeck.shift()!);
  }
}

function refillCharters(state: GameState): void {
  const deck = state.charterDecks[eraOf(state) - 1];
  while (state.charterDisplay.length < DISPLAY_SIZE && deck.length > 0) {
    state.charterDisplay.push(deck.shift()!);
  }
}

function endRound(state: GameState, now: number): void {
  const cur = currentCard(state);
  state.offsets = state.offsets.map((o, i) => mod(o + cur.rotation[i], HOURS)) as [number, number, number];
  if (cur.rotation.some((r) => r !== 0)) {
    log(state, `The Wheel turns: outer ${fmtRot(cur.rotation[0])}, middle ${fmtRot(cur.rotation[1])}, inner ${fmtRot(cur.rotation[2])}.`, 'round');
  } else {
    log(state, 'The Wheel stalls in the doldrums.', 'round');
  }
  for (const g of GOODS) {
    const base = GOOD_INFO[g].base;
    if (state.market[g] > base) state.market[g] -= 1;
    else if (state.market[g] < base) state.market[g] += 1;
  }

  const watchLen = watchLength(state);
  if (state.round % watchLen === 0) {
    const watch = state.round / watchLen;
    log(state, `The ${['First', 'Second', 'Third'][watch - 1]} Watch ends — Reckoning!`, 'reckon');
    for (const ring of [0, 1, 2] as RingIndex[]) {
      const awards = reckonRing(state, ring);
      const parts: string[] = [];
      for (const [uid, vp] of Object.entries(awards)) {
        state.players[uid].vp += vp;
        state.players[uid].stats.reckoningVp += vp;
        parts.push(`${name(state, uid)} +${vp}`);
      }
      log(state, `${RINGS[ring].name}: ${parts.length ? parts.join(', ') : 'no houses present'}.`, 'reckon');
    }
  }

  if (state.round >= state.settings.rounds) {
    finishGame(state, now);
    return;
  }

  const eraBefore = eraOf(state);
  state.current = state.nextCurrent;
  state.nextCurrent = drawCurrent(state);
  state.firstPlayerIndex = (state.firstPlayerIndex + 1) % state.order.length;
  const nextEra = eraOf({ settings: state.settings, round: state.round + 1 });
  if (nextEra !== eraBefore) {
    state.charterDisplay = [];
    const deck = state.charterDecks[nextEra - 1];
    while (state.charterDisplay.length < DISPLAY_SIZE && deck.length > 0) state.charterDisplay.push(deck.shift()!);
    log(state, `Watch ${['I', 'II', 'III'][nextEra - 1]} begins: new charters are offered.`, 'round');
  }
  startRound(state, now);
}

function fmtRot(n: number): string {
  if (n === 0) return 'holds';
  return `${n > 0 ? '↻' : '↺'}${Math.abs(n)}`;
}

function finishGame(state: GameState, now: number): void {
  state.phase = 'finished';
  state.activeUid = null;
  state.offer = null;
  const scores = finalScores(state);
  state.finalScores = scores;
  state.winnerUid = scores[0]?.uid ?? null;
  log(state, `The Third Watch is over. ${name(state, scores[0].uid)} is the greatest house of the Turning Sea with ${scores[0].total} VP!`, 'score');
  state.updatedAt = now;
}

function advanceTurn(state: GameState, now: number): void {
  const uid = state.activeUid!;
  const p = state.players[uid];
  const limit = goodsLimit(state, uid);
  let excess = totalGoods(p) - limit;
  if (excess > 0) {
    const lost: Goods = {};
    const cheapest = [...GOODS].sort((a, b) => state.market[a] - state.market[b]);
    while (excess > 0) {
      const g = cheapest.find((x) => p.goods[x] > 0)!;
      p.goods[g] -= 1;
      lost[g] = (lost[g] ?? 0) + 1;
      excess--;
    }
    log(state, `${p.name}'s hold overflows: ${goodsText(lost)} washed overboard.`, 'info', uid);
  }
  state.offer = null;
  state.turnInRound += 1;
  if (state.turnInRound >= state.order.length) {
    endRound(state, now);
  } else {
    startTurn(state, now);
  }
}

// ── Production ───────────────────────────────────────────────────────────────

export function previewLight(state: GameState, hour: number): Record<string, Goods & { coins?: number }> {
  const clone = structuredClone(state);
  return lightSpoke(clone, hour, null).gains;
}

function lightSpoke(
  state: GameState,
  hour: number,
  byUid: string | null
): { gains: Record<string, Goods & { coins?: number }> } {
  const cur = currentCard(state);
  const gains: Record<string, Goods & { coins?: number }> = {};
  const add = (uid: string, key: Good | 'coins', n: number) => {
    gains[uid] = gains[uid] ?? {};
    (gains[uid] as Record<string, number>)[key] = ((gains[uid] as Record<string, number>)[key] ?? 0) + n;
  };
  const spokes = [0, 1, 2].flatMap((ring) => [islandAt(state, ring as RingIndex, hour), islandAt(state, ring as RingIndex, hour + 6)]);
  for (const island of spokes) {
    if (island.terrain === 'shoal') continue;
    const good = island.terrain as Good;
    for (const uid of state.order) {
      for (const e of effectsOf(state.players[uid])) {
        if (e.kind === 'litAny' && e.good === good) add(uid, 'coins', e.coins);
      }
    }
    for (const h of island.harbors) {
      let n = h.tower ? 2 : 1;
      if (cur.produceBonus === good) n += 1;
      for (const e of effectsOf(state.players[h.owner])) {
        if (e.kind === 'produceBonus' && e.good === good) {
          n += e.goods ?? 0;
          if (e.coins) add(h.owner, 'coins', e.coins);
        }
      }
      add(h.owner, good, n);
    }
  }
  for (const [uid, g] of Object.entries(gains)) {
    const p = state.players[uid];
    for (const good of GOODS) {
      p.goods[good] += g[good] ?? 0;
      p.stats.produced += g[good] ?? 0;
    }
    p.coins += g.coins ?? 0;
  }
  if (byUid) {
    const own = gains[byUid];
    const gotGoods = own && GOODS.some((g) => (own[g] ?? 0) > 0);
    if (!gotGoods) {
      const wage = wageFor(state, byUid);
      state.players[byUid].coins += wage;
      add(byUid, 'coins', wage);
    }
  }
  return { gains };
}

// ── Commands ─────────────────────────────────────────────────────────────────

export function applyCommand(prev: GameState, uid: string, cmd: Command, now: number): GameState {
  const state = structuredClone(prev);
  const player = state.players[uid];
  if (!player) throw new RuleError('You are not seated in this game.');
  if (state.phase === 'finished') throw new RuleError('The game is over.');

  switch (cmd.type) {
    case 'resign': {
      if (player.resigned) throw new RuleError('You have already resigned.');
      player.resigned = true;
      log(state, `${player.name} has struck their colors. The house autopilot takes the helm.`, 'system', uid);
      break;
    }
    case 'claimTimeout': {
      if (!state.settings.turnTimerSec) throw new RuleError('This game has no turn timer.');
      if (now - state.turnStartedAt < state.settings.turnTimerSec * 1000) throw new RuleError('There is still time on the clock.');
      const late = lateUids(state);
      if (late.length === 0) throw new RuleError('Nobody is late.');
      return withTimeouts(state, late, now);
    }
    case 'choosePatron': {
      if (state.phase !== 'patrons') throw new RuleError('Patrons are chosen at the start.');
      if (state.patrons[uid]) throw new RuleError('You have already chosen a Patron.');
      if (!state.patronOptions[uid]?.includes(cmd.patronId)) throw new RuleError('That Patron was not offered to you.');
      state.patrons[uid] = cmd.patronId;
      log(state, `${player.name} has chosen a Patron.`, 'info', uid);
      if (state.order.every((u) => state.patrons[u])) {
        state.phase = 'placement';
        state.turnStartedAt = now;
        state.activeUid = state.placementQueue[0];
        log(state, 'Placement begins. Found your first harbor on the outer ring.', 'system');
      }
      break;
    }
    case 'place': {
      if (state.phase !== 'placement') throw new RuleError('Not the placement phase.');
      if (state.placementQueue[0] !== uid) throw new RuleError('Not your placement.');
      const island = islandById(state, cmd.islandId);
      const placedBefore = state.islands.filter((i) => hasHarbor(i, uid)).length;
      if (island.terrain === 'shoal') throw new RuleError('That sector is open water.');
      if (island.harbors.length >= RINGS[island.ring].berths) throw new RuleError('No free berth there.');
      if (hasHarbor(island, uid)) throw new RuleError('You already have a harbor there.');
      if (placedBefore === 0 && island.ring !== 0) throw new RuleError('Your first harbor must be on the outer ring.');
      if (placedBefore >= 1 && island.ring === 2) throw new RuleError('Starting harbors go on the outer or middle ring.');
      island.harbors.push({ owner: uid, tower: false });
      player.harborsLeft -= 1;
      if (placedBefore >= 1) {
        const g = island.terrain as Good;
        player.goods[g] += 1;
        log(state, `${player.name} founds a harbor on ${island.name} and gathers 1 ${GOOD_INFO[g].name}.`, 'action', uid);
      } else {
        log(state, `${player.name} founds a harbor on ${island.name}.`, 'action', uid);
      }
      state.placementQueue.shift();
      state.turnStartedAt = now;
      if (state.placementQueue.length === 0) {
        state.firstPlayerIndex = 0;
        startRound(state, now);
      } else {
        state.activeUid = state.placementQueue[0];
      }
      break;
    }
    case 'acceptOffer': {
      const offer = state.offer;
      if (!offer) throw new RuleError('There is no open offer.');
      if (offer.from === uid) throw new RuleError('You cannot accept your own offer.');
      const from = state.players[offer.from];
      if (!hasGoods(from, offer.give)) throw new RuleError('The offering house no longer has those goods.');
      if (!hasGoods(player, offer.want)) throw new RuleError(`You need ${goodsText(offer.want)}.`);
      pay(from, offer.give);
      gain(player, offer.give);
      pay(player, offer.want);
      gain(from, offer.want);
      state.offer = null;
      log(state, `${player.name} accepts ${from.name}'s offer: ${goodsText(offer.give)} for ${goodsText(offer.want)}.`, 'action', uid);
      break;
    }
    default:
      applyTurnCommand(state, uid, player, cmd, now);
  }
  state.version += 1;
  state.updatedAt = now;
  return state;
}

function applyTurnCommand(state: GameState, uid: string, player: PlayerState, cmd: Command, now: number): void {
  if (state.activeUid !== uid || (state.phase !== 'lamp' && state.phase !== 'actions')) {
    throw new RuleError('It is not your turn.');
  }
  if (cmd.type === 'swing') {
    if (state.phase !== 'lamp') throw new RuleError('You have already swung the Lamp this turn.');
    const { min, max } = lampRange(state, uid);
    if (!Number.isInteger(cmd.steps) || cmd.steps < min || cmd.steps > max) {
      throw new RuleError(`Swing the beam ${min}–${max} hours.`);
    }
    state.beam = mod(state.beam + cmd.steps, HOURS);
    const { gains } = lightSpoke(state, state.beam, uid);
    state.lastLight = { hour: state.beam, by: uid, gains };
    const parts = Object.entries(gains).map(([u, g]) => `${name(state, u)} ${gainsText(g)}`);
    log(state, `${player.name} swings the Lamp to ${ROMAN_HOURS[state.beam]} & ${ROMAN_HOURS[(state.beam + 6) % 12]}. ${parts.length ? parts.join('; ') : 'The spoke is dark.'}`, 'produce', uid);
    state.phase = 'actions';
    state.actionsLeft = 2;
    return;
  }
  if (cmd.type === 'endTurn') {
    if (state.phase === 'lamp') throw new RuleError('Swing the Lamp first.');
    advanceTurn(state, now);
    return;
  }
  if (cmd.type === 'offer') {
    if (state.phase !== 'actions') throw new RuleError('Swing the Lamp first.');
    if (state.offerUsedThisTurn) throw new RuleError('You may post one offer per turn.');
    if (!validGoods(cmd.give) || !validGoods(cmd.want)) throw new RuleError('Invalid goods.');
    const giveN = GOODS.reduce((a, g) => a + (cmd.give[g] ?? 0), 0);
    const wantN = GOODS.reduce((a, g) => a + (cmd.want[g] ?? 0), 0);
    if (giveN < 1 || wantN < 1 || giveN > 6 || wantN > 6) throw new RuleError('Offer 1–6 goods for 1–6 goods.');
    if (!hasGoods(player, cmd.give)) throw new RuleError('You do not have those goods.');
    state.offer = { from: uid, give: cleanGoods(cmd.give), want: cleanGoods(cmd.want), createdAt: now };
    state.offerUsedThisTurn = true;
    log(state, `${player.name} offers ${goodsText(cmd.give)} for ${goodsText(cmd.want)}.`, 'action', uid);
    return;
  }
  if (cmd.type === 'cancelOffer') {
    if (!state.offer || state.offer.from !== uid) throw new RuleError('You have no open offer.');
    state.offer = null;
    log(state, `${player.name} withdraws the offer.`, 'info', uid);
    return;
  }

  if (state.phase !== 'actions') throw new RuleError('Swing the Lamp first.');
  if (state.actionsLeft <= 0) throw new RuleError('You have no actions left. End your turn.');

  switch (cmd.type) {
    case 'found': {
      if (player.harborsLeft <= 0) throw new RuleError('You have no harbors left.');
      const island = islandById(state, cmd.islandId);
      const why = canFoundOn(state, uid, island);
      if (why) throw new RuleError(why);
      const cost = foundCost(state, uid, island.ring);
      pay(player, cost);
      island.harbors.push({ owner: uid, tower: false });
      player.harborsLeft -= 1;
      log(state, `${player.name} founds a harbor on ${island.name} (${RINGS[island.ring].short}).`, 'action', uid);
      break;
    }
    case 'tower': {
      if (player.towersLeft <= 0) throw new RuleError('You have no towers left.');
      const island = islandById(state, cmd.islandId);
      const h = island.harbors.find((x) => x.owner === uid);
      if (!h) throw new RuleError('You have no harbor there.');
      if (h.tower) throw new RuleError('That harbor is already a tower.');
      pay(player, towerCost(state, uid));
      h.tower = true;
      player.towersLeft -= 1;
      player.harborsLeft += 1;
      log(state, `${player.name} raises a Lantern Tower on ${island.name}.`, 'action', uid);
      break;
    }
    case 'trade': {
      const ops = cmd.ops ?? [];
      if (ops.length < 1 || ops.length > tradeLimit(state, uid)) {
        throw new RuleError(`Make 1–${tradeLimit(state, uid)} transactions.`);
      }
      const bonus = sellBonus(state, uid);
      const parts: string[] = [];
      for (const op of ops) {
        if (!(GOODS as readonly string[]).includes(op.good)) throw new RuleError('Unknown good.');
        const price = state.market[op.good];
        if (op.op === 'sell') {
          if (player.goods[op.good] < 1) throw new RuleError(`You have no ${GOOD_INFO[op.good].name} to sell.`);
          player.goods[op.good] -= 1;
          player.coins += price + bonus;
          state.market[op.good] = Math.max(MARKET_MIN, price - 1);
          parts.push(`sells ${GOOD_INFO[op.good].name} for ${price + bonus}`);
        } else if (op.op === 'buy') {
          if (player.coins < price + 1) throw new RuleError(`${GOOD_INFO[op.good].name} costs ${price + 1} coins.`);
          player.coins -= price + 1;
          player.goods[op.good] += 1;
          state.market[op.good] = Math.min(MARKET_MAX, price + 1);
          parts.push(`buys ${GOOD_INFO[op.good].name} for ${price + 1}`);
        } else {
          throw new RuleError('Unknown market operation.');
        }
      }
      log(state, `${player.name} ${parts.join(', ')}.`, 'action', uid);
      break;
    }
    case 'deliver': {
      if (!state.orderDisplay.includes(cmd.orderId)) throw new RuleError('That order is not on offer.');
      const order = ORDER_BY_ID[cmd.orderId];
      const access = deliveryAccess(state, uid, order);
      if (!access) {
        throw new RuleError(order.target === 'lamp' ? 'Lamp orders need a harbor in the Hollows.' : 'You need a harbor on the outer ring.');
      }
      if (!hasGoods(player, order.goods)) throw new RuleError(`You need ${goodsText(order.goods)}.`);
      if (player.coins < access.coins) throw new RuleError(`Shipping costs ${access.coins} coins.`);
      pay(player, order.goods);
      player.coins -= access.coins;
      let vp = order.vp;
      let coins = order.coins;
      const cur = currentCard(state);
      if (order.target !== 'lamp') {
        const port = PORT_BY_ID[order.target];
        if (cur.festivalPort === port.id) vp += 2;
        vp += port.bonus.vp ?? 0;
        coins += port.bonus.coins ?? 0;
        if (port.bonus.goods) gain(player, port.bonus.goods);
        if (!player.stats.portsVisited.includes(port.id)) player.stats.portsVisited.push(port.id);
      } else {
        player.stats.lampOrders += 1;
      }
      for (const e of effectsOf(player)) {
        if (e.kind === 'deliveryBonus' && (!e.target || e.target === (order.target === 'lamp' ? 'lamp' : 'port'))) {
          vp += e.vp ?? 0;
          coins += e.coins ?? 0;
        }
      }
      if (order.goods.pearl) player.stats.pearlOrders += 1;
      player.stats.ordersDelivered += 1;
      player.stats.orderVp += vp;
      player.vp += vp;
      player.coins += coins;
      state.orderDisplay = state.orderDisplay.filter((id) => id !== order.id);
      refillOrders(state);
      const dest = order.target === 'lamp' ? 'the Lamp' : PORT_BY_ID[order.target].name;
      log(state, `${player.name} delivers “${order.title}” to ${dest}${access.coins ? ` (shipping ${access.coins})` : ''}: +${vp} VP${coins ? `, +${coins} coins` : ''}.`, 'action', uid);
      break;
    }
    case 'commission': {
      if (!state.charterDisplay.includes(cmd.charterId)) throw new RuleError('That charter is not on offer.');
      const card = CHARTER_BY_ID[cmd.charterId];
      const { coins = 0, ...goods } = card.cost;
      if (player.coins < coins) throw new RuleError(`That charter costs ${coins} coins.`);
      pay(player, goods);
      player.coins -= coins;
      player.charters.push(card.id);
      player.vp += card.vp;
      if (card.effect.kind === 'onAcquire') {
        if (card.effect.goods) gain(player, card.effect.goods);
        player.coins += card.effect.coins ?? 0;
      }
      state.charterDisplay = state.charterDisplay.filter((id) => id !== card.id);
      refillCharters(state);
      log(state, `${player.name} commissions ${card.name}.`, 'action', uid);
      break;
    }
    case 'pull': {
      if (![0, 1, 2].includes(cmd.ring) || ![1, -1].includes(cmd.dir)) throw new RuleError('Pull a ring one hour either way.');
      if (state.pulledThisTurn >= maxPulls(state, uid)) throw new RuleError('You have already pulled the current this turn.');
      const cost = pullCost(state, uid);
      if (player.coins < cost) throw new RuleError(`Pulling costs ${cost} coins.`);
      player.coins -= cost;
      state.offsets[cmd.ring] = mod(state.offsets[cmd.ring] + cmd.dir, HOURS);
      state.pulledThisTurn += 1;
      player.stats.pulls += 1;
      log(state, `${player.name} pulls the current: ${RINGS[cmd.ring].name} turns ${cmd.dir > 0 ? 'clockwise' : 'counter-clockwise'}.`, 'action', uid);
      break;
    }
    case 'forage': {
      const bonus = forageBonus(state, uid);
      if (cmd.take === 'coins') {
        player.coins += 2 + bonus;
        log(state, `${player.name} forages for ${2 + bonus} coins.`, 'action', uid);
      } else if (cmd.take === 'kelp' || cmd.take === 'timber' || cmd.take === 'salt') {
        player.goods[cmd.take] += 1;
        player.coins += bonus;
        log(state, `${player.name} forages 1 ${GOOD_INFO[cmd.take].name}${bonus ? ` and ${bonus} coin` : ''}.`, 'action', uid);
      } else {
        throw new RuleError('Forage coins, Kelp, Timber or Salt.');
      }
      break;
    }
    default:
      throw new RuleError('Unknown command.');
  }
  state.actionsLeft -= 1;
}

function cleanGoods(g: Goods): Goods {
  const out: Goods = {};
  for (const k of GOODS) if ((g[k] ?? 0) > 0) out[k] = g[k];
  return out;
}

// ── Autopilot hooks (bots, resigned players and timeouts) ───────────────────

/** Players whose input the game is waiting on right now. */
export function waitingOn(state: GameState): string[] {
  if (state.phase === 'finished') return [];
  if (state.phase === 'patrons') return state.order.filter((u) => !state.patrons[u]);
  if (state.phase === 'placement') return state.placementQueue.length ? [state.placementQueue[0]] : [];
  return state.activeUid ? [state.activeUid] : [];
}

function lateUids(state: GameState): string[] {
  return waitingOn(state);
}

export function isAutopiloted(state: GameState, uid: string): boolean {
  const p = state.players[uid];
  return Boolean(p && (p.isBot || p.resigned));
}

// Implemented in bot.ts; injected to avoid a circular import.
let botDecide: ((state: GameState, uid: string) => Command) | null = null;
export function registerBot(fn: (state: GameState, uid: string) => Command): void {
  botDecide = fn;
}

function withTimeouts(state: GameState, uids: string[], now: number): GameState {
  let s = state;
  log(s, `Time ran out for ${uids.map((u) => name(s, u)).join(', ')}; the autopilot steps in.`, 'system');
  for (const uid of uids) {
    s = autoplayUntilDone(s, uid, now);
  }
  s.version += 1;
  s.updatedAt = now;
  return s;
}

/** Let the bot act for `uid` until the game no longer waits on them (one turn / one choice). */
function autoplayUntilDone(state: GameState, uid: string, now: number): GameState {
  let s = state;
  for (let i = 0; i < 40 && waitingOn(s).includes(uid); i++) {
    s = botStep(s, uid, now);
  }
  return s;
}

function botStep(state: GameState, uid: string, now: number): GameState {
  if (!botDecide) throw new Error('Bot not registered');
  const cmd = botDecide(state, uid);
  try {
    return applyCommand(state, uid, cmd, now);
  } catch {
    // A bot must never stall the table: fall back to the simplest legal move.
    const fallback: Command =
      state.phase === 'patrons'
        ? { type: 'choosePatron', patronId: state.patronOptions[uid][0] }
        : state.phase === 'lamp'
          ? { type: 'swing', steps: Math.max(1, lampRange(state, uid).min) }
          : state.phase === 'placement'
            ? { type: 'place', islandId: firstLegalPlacement(state, uid) }
            : { type: 'endTurn' };
    return applyCommand(state, uid, fallback, now);
  }
}

function firstLegalPlacement(state: GameState, uid: string): string {
  const placed = state.islands.filter((i) => hasHarbor(i, uid)).length;
  const island = state.islands.find(
    (i) =>
      i.terrain !== 'shoal' &&
      i.harbors.length < RINGS[i.ring].berths &&
      !hasHarbor(i, uid) &&
      (placed === 0 ? i.ring === 0 : i.ring !== 2)
  );
  return island!.id;
}

/**
 * Run every pending bot / resigned decision. Call after each human command (server side).
 * Stops as soon as a human must act.
 */
export function runAutopilot(state: GameState, now: number): GameState {
  let s = state;
  for (let guard = 0; guard < 2000; guard++) {
    if (s.phase === 'finished') return s;
    const pending = waitingOn(s).filter((u) => isAutopiloted(s, u));
    if (pending.length === 0) return s;
    s = botStep(s, pending[0], now);
  }
  return s;
}

/** Seconds left on the active turn clock, or null if no timer. */
export function turnSecondsLeft(state: Pick<GameState, 'settings' | 'turnStartedAt'>, now: number): number | null {
  if (!state.settings.turnTimerSec) return null;
  return Math.max(0, Math.ceil((state.settings.turnTimerSec * 1000 - (now - state.turnStartedAt)) / 1000));
}

export { PATRON_BY_ID };
