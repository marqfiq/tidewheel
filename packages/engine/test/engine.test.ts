import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  decideBotCommand,
  waitingOn,
  buildGameResult,
  computeRatingChanges,
  createGame,
  createRoom,
  addBot,
  joinRoom,
  startRoomGame,
  updateSeat,
  deliveryAccess,
  hourOf,
  islandAt,
  isLastLightRound,
  roundTurnOrder,
  visibleScore,
  neighbours,
  newProfile,
  ORDER_BY_ID,
  processCommand,
  publicView,
  privateView,
  reckonRing,
  runAutopilot,
  CHARTERS,
  ORDERS,
  CURRENTS,
  PATRONS,
  RuleError,
  type GameState,
} from '../src/index.js';

const NOW = 1_700_000_000_000;

function twoPlayer(seed = 42, extra: Partial<Parameters<typeof createGame>[0]> = {}): GameState {
  return createGame({
    id: 'g1',
    seed,
    now: NOW,
    players: [
      { uid: 'a', name: 'Ada', color: 'coral' },
      { uid: 'b', name: 'Bram', color: 'teal' },
    ],
    ...extra,
  });
}

function throughSetup(s: GameState): GameState {
  for (const uid of s.order) s = applyCommand(s, uid, { type: 'choosePatron', patronId: s.patronOptions[uid][0] }, NOW);
  while (s.phase === 'placement') {
    const uid = s.placementQueue[0];
    const placed = s.islands.filter((i) => i.harbors.some((h) => h.owner === uid)).length;
    const island = s.islands.find(
      (i) => i.terrain !== 'shoal' && i.harbors.length === 0 && (placed === 0 ? i.ring === 0 : i.ring === 1)
    )!;
    s = applyCommand(s, uid, { type: 'place', islandId: island.id }, NOW);
  }
  return s;
}

describe('content', () => {
  it('has the advertised card counts and unique ids', () => {
    expect(CHARTERS).toHaveLength(36);
    expect(CHARTERS.filter((c) => c.era === 1)).toHaveLength(12);
    expect(ORDERS).toHaveLength(36);
    expect(CURRENTS).toHaveLength(16);
    expect(PATRONS).toHaveLength(10);
    for (const list of [CHARTERS, ORDERS, CURRENTS, PATRONS]) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    }
  });
});

describe('setup', () => {
  it('builds a 36-sector wheel with the right terrain mix', () => {
    const s = twoPlayer();
    expect(s.islands).toHaveLength(36);
    expect(s.islands.filter((i) => i.ring === 2 && i.terrain === 'shoal')).toHaveLength(3);
    expect(s.islands.filter((i) => i.terrain === 'glass')).toHaveLength(4);
    expect(s.phase).toBe('patrons');
    expect(s.orderDisplay).toHaveLength(4);
    expect(s.charterDisplay).toHaveLength(4);
  });

  it('is deterministic per seed', () => {
    expect(twoPlayer(7).islands.map((i) => i.terrain)).toEqual(twoPlayer(7).islands.map((i) => i.terrain));
    expect(twoPlayer(7).islands.map((i) => i.terrain)).not.toEqual(twoPlayer(8).islands.map((i) => i.terrain));
  });

  it('enforces placement rules', () => {
    let s = twoPlayer();
    for (const uid of s.order) s = applyCommand(s, uid, { type: 'choosePatron', patronId: s.patronOptions[uid][1] }, NOW);
    expect(s.phase).toBe('placement');
    const first = s.placementQueue[0];
    const middle = s.islands.find((i) => i.ring === 1 && i.terrain !== 'shoal')!;
    expect(() => applyCommand(s, first, { type: 'place', islandId: middle.id }, NOW)).toThrow(RuleError);
    const other = s.order.find((u) => u !== first)!;
    const outer = s.islands.find((i) => i.ring === 0 && i.terrain !== 'shoal')!;
    expect(() => applyCommand(s, other, { type: 'place', islandId: outer.id }, NOW)).toThrow(/Not your placement/);
  });

  it('enters round 1 after snake placement', () => {
    const s = throughSetup(twoPlayer());
    expect(s.phase).toBe('lamp');
    expect(s.round).toBe(1);
    expect(s.activeUid).toBe(s.order[0]);
  });
});

describe('geometry', () => {
  it('rotation changes radial adjacency but not ring adjacency', () => {
    const s = twoPlayer(3);
    const outer = s.islands.find((i) => i.ring === 0 && i.terrain !== 'shoal')!;
    expect(hourOf(s, outer)).toBe(outer.index);
    const s2 = { ...s, offsets: [2, 0, 0] as [number, number, number] };
    expect(hourOf(s2, outer)).toBe((outer.index + 2) % 12);
    expect(islandAt(s2, 0, (outer.index + 2) % 12).id).toBe(outer.id);
    const n1 = neighbours(s, outer).filter((n) => n.ring === 1).map((n) => n.id);
    const n2 = neighbours(s2, outer).filter((n) => n.ring === 1).map((n) => n.id);
    if (n1.length && n2.length) expect(n1).not.toEqual(n2);
  });
});

describe('turns', () => {
  it('swinging the Lamp produces for harbors on the lit spoke', () => {
    let s = throughSetup(twoPlayer(11));
    const uid = s.activeUid!;
    const before = structuredClone(s.players);
    s = applyCommand(s, uid, { type: 'swing', steps: 1 }, NOW);
    expect(s.beam).toBe(1);
    expect(s.phase).toBe('actions');
    expect(s.actionsLeft).toBe(2);
    let producedAny = false;
    for (let ring = 0 as 0 | 1 | 2; ring <= 2; ring = (ring + 1) as 0 | 1 | 2) {
      const island = islandAt(s, ring, 1);
      for (const h of island.harbors) {
        producedAny = true;
        expect(s.players[h.owner].goods[island.terrain as 'kelp']).toBeGreaterThan(before[h.owner].goods[island.terrain as 'kelp']);
      }
      if (ring === 2) break;
    }
    if (!producedAny) expect(s.players[uid].coins).toBeGreaterThan(before[uid].coins);
  });

  it('rejects out-of-turn and out-of-range actions', () => {
    const s = throughSetup(twoPlayer());
    const other = s.order[1];
    expect(() => applyCommand(s, other, { type: 'swing', steps: 1 }, NOW)).toThrow(/not your turn/);
    expect(() => applyCommand(s, s.activeUid!, { type: 'swing', steps: 5 }, NOW)).toThrow(/Swing the beam/);
    expect(() => applyCommand(s, s.activeUid!, { type: 'forage', take: 'coins' }, NOW)).toThrow(/Swing the Lamp/);
  });

  it('market buys and sells move prices', () => {
    let s = throughSetup(twoPlayer());
    const uid = s.activeUid!;
    s = applyCommand(s, uid, { type: 'swing', steps: 1 }, NOW);
    s.players[uid].goods.salt = 2;
    const price = s.market.salt;
    const coins = s.players[uid].coins;
    s = applyCommand(s, uid, { type: 'trade', ops: [{ op: 'sell', good: 'salt' }, { op: 'sell', good: 'salt' }] }, NOW);
    expect(s.players[uid].coins).toBe(coins + price + Math.max(1, price - 1) + 2 * (CURRENTS.find((c) => c.id === s.current)!.sellBonus ?? 0));
    expect(s.market.salt).toBe(Math.max(1, price - 2));
  });

  it('port delivery costs one coin per hour of distance', () => {
    let s = throughSetup(twoPlayer(5));
    const uid = s.activeUid!;
    s = applyCommand(s, uid, { type: 'swing', steps: 1 }, NOW);
    const portOrder = ORDERS.find((o) => o.target !== 'lamp')!;
    s.orderDisplay[0] = portOrder.id;
    s.current = 'steady';
    const access = deliveryAccess(s, uid, ORDER_BY_ID[portOrder.id])!;
    expect(access).not.toBeNull();
    s.players[uid].goods = { kelp: 9, timber: 9, salt: 9, pearl: 9, glass: 9 };
    s.players[uid].coins = 20;
    const after = applyCommand(s, uid, { type: 'deliver', orderId: portOrder.id }, NOW);
    expect(after.players[uid].stats.ordersDelivered).toBe(1);
    expect(after.orderDisplay).not.toContain(portOrder.id);
    expect(after.orderDisplay).toHaveLength(4);
    expect(after.players[uid].coins).toBe(20 - access.coins + portOrder.coins + (portOrder.target === 'halcyon' ? 1 : portOrder.target === 'vesper' ? 2 : 0));
  });

  it('pulling the current rotates a ring immediately and only once per turn', () => {
    let s = throughSetup(twoPlayer());
    const uid = s.activeUid!;
    s = applyCommand(s, uid, { type: 'swing', steps: 1 }, NOW);
    s.current = 'steady';
    s.players[uid].coins = 10;
    s = applyCommand(s, uid, { type: 'pull', ring: 1, dir: -1 }, NOW);
    expect(s.offsets[1]).toBe(11);
    expect(s.players[uid].coins).toBe(8);
    expect(() => applyCommand(s, uid, { type: 'pull', ring: 1, dir: -1 }, NOW)).toThrow(/already pulled/);
  });

  it('trade offers can be accepted by another player', () => {
    let s = throughSetup(twoPlayer());
    const uid = s.activeUid!;
    const other = s.order.find((u) => u !== uid)!;
    s = applyCommand(s, uid, { type: 'swing', steps: 1 }, NOW);
    s.players[uid].goods.kelp = 3;
    s.players[other].goods.salt = 2;
    s = applyCommand(s, uid, { type: 'offer', give: { kelp: 2 }, want: { salt: 1 } }, NOW);
    expect(() => applyCommand(s, uid, { type: 'acceptOffer' }, NOW)).toThrow(/own offer/);
    s = applyCommand(s, other, { type: 'acceptOffer' }, NOW);
    expect(s.players[uid].goods.kelp).toBe(1);
    expect(s.players[uid].goods.salt).toBeGreaterThanOrEqual(1);
    expect(s.offer).toBeNull();
  });
});

describe('reckoning', () => {
  it('awards majorities with tie sharing', () => {
    const s = throughSetup(twoPlayer());
    for (const i of s.islands) i.harbors = [];
    const outer = s.islands.filter((i) => i.ring === 0 && i.terrain !== 'shoal');
    outer[0].harbors.push({ owner: 'a', tower: false });
    outer[1].harbors.push({ owner: 'b', tower: false });
    expect(reckonRing(s, 0)).toEqual({ a: 2, b: 2 });
    outer[2].harbors.push({ owner: 'a', tower: true });
    expect(reckonRing(s, 0)).toEqual({ a: 3, b: 1 });
  });
});

describe('last light', () => {
  function botUntil(s: GameState, stop: (s: GameState) => boolean): GameState {
    for (let i = 0; i < 5000 && !stop(s) && s.phase !== 'finished'; i++) {
      const uid = waitingOn(s)[0];
      s = applyCommand(s, uid, decideBotCommand(s, uid), NOW + i);
    }
    return s;
  }
  const threePlayer = (seed: number) =>
    createGame({
      id: 'g3',
      seed,
      now: NOW,
      players: ['a', 'b', 'c'].map((uid, i) => ({ uid, name: uid, color: (['coral', 'teal', 'amber'] as const)[i], isBot: true })),
    });

  it('normal rounds follow the rotating first player', () => {
    const s = botUntil(threePlayer(5), (x) => x.round === 2 && x.phase === 'lamp');
    expect(isLastLightRound(s)).toBe(false);
    const n = s.order.length;
    expect(s.turnOrder).toEqual(s.order.map((_, i) => s.order[(s.firstPlayerIndex + i) % n]));
  });

  it('the last round of each Watch is played leader first', () => {
    for (const seed of [3, 11, 29]) {
      const s = botUntil(threePlayer(seed), (x) => x.round === 3 && x.phase === 'lamp');
      expect(isLastLightRound(s)).toBe(true);
      const scores = s.turnOrder!.map((u) => visibleScore(s, u));
      expect([...scores].sort((a, b) => b - a)).toEqual(scores);
      expect(s.activeUid).toBe(s.turnOrder![0]);
      expect(new Set(s.turnOrder).size).toBe(3);
    }
  });

  it('breaks score ties by the normal rotation', () => {
    const s = botUntil(threePlayer(7), (x) => x.round === 3 && x.phase === 'lamp');
    for (const i of s.islands) i.harbors = [];
    for (const uid of s.order) s.players[uid].vp = 0;
    const n = s.order.length;
    expect(roundTurnOrder(s)).toEqual(s.order.map((_, i) => s.order[(s.firstPlayerIndex + i) % n]));
  });

  it('games saved before the rule still play to the end', () => {
    let s = botUntil(threePlayer(13), (x) => x.round === 2 && x.phase === 'lamp');
    delete s.turnOrder;
    s = botUntil(s, () => false);
    expect(s.phase).toBe('finished');
  });
});

describe('hidden information', () => {
  it('public view hides patrons and decks', () => {
    const s = twoPlayer();
    const v = publicView(s) as unknown as Record<string, unknown>;
    expect(v.patrons).toBeUndefined();
    expect(v.patronOptions).toBeUndefined();
    expect(v.orderDeck).toBeUndefined();
    expect(v.seed).toBeUndefined();
    expect(v.orderDeckCount).toBe(32);
    expect(privateView(s, 'a').patronOptions).toHaveLength(2);
  });
});

describe('full games', () => {
  it('every bot move is legal (no autopilot fallback)', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const n = 2 + (seed % 3);
      let s = createGame({
        id: `strict${seed}`,
        seed,
        now: NOW,
        players: Array.from({ length: n }, (_, i) => ({ uid: `p${i}`, name: `P${i}`, color: (['coral', 'teal', 'amber', 'violet'] as const)[i], isBot: true })),
      });
      for (let i = 0; i < 4000 && s.phase !== 'finished'; i++) {
        const u = waitingOn(s)[0];
        const cmd = decideBotCommand(s, u);
        expect(() => { s = applyCommand(s, u, cmd, NOW + i); }, `seed ${seed}: ${JSON.stringify(cmd)}`).not.toThrow();
      }
      expect(s.phase).toBe('finished');
    }
  });

  it('bots finish hundreds of games without errors', () => {
    const totals: number[] = [];
    const patronWins: Record<string, number> = {};
    for (let seed = 1; seed <= 120; seed++) {
      const n = 2 + (seed % 3);
      let s = createGame({
        id: `sim${seed}`,
        seed,
        now: NOW,
        settings: { rounds: seed % 4 === 0 ? 6 : 9 },
        players: Array.from({ length: n }, (_, i) => ({ uid: `p${i}`, name: `P${i}`, color: (['coral', 'teal', 'amber', 'violet'] as const)[i], isBot: true })),
      });
      s = runAutopilot(s, NOW);
      expect(s.phase).toBe('finished');
      expect(s.finalScores).toHaveLength(n);
      expect(s.finalScores![0].rank).toBe(1);
      for (const p of Object.values(s.players)) {
        expect(p.coins).toBeGreaterThanOrEqual(0);
        for (const g of Object.values(p.goods)) expect(g).toBeGreaterThanOrEqual(0);
      }
      totals.push(s.finalScores![0].total);
      const w = s.patrons[s.winnerUid!]!;
      patronWins[w] = (patronWins[w] ?? 0) + 1;
    }
    const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
    // Winning scores should land in a sensible band for a 9-round euro.
    expect(avg).toBeGreaterThan(25);
    expect(avg).toBeLessThan(160);
  });

  it('a human seat with bot opponents is driven by processCommand', () => {
    let s = createGame({
      id: 'mixed',
      seed: 9,
      now: NOW,
      players: [
        { uid: 'h', name: 'Human', color: 'coral' },
        { uid: 'bot:1', name: 'Bot', color: 'teal', isBot: true },
      ],
    });
    s = runAutopilot(s, NOW);
    expect(s.patrons['bot:1']).toBeTruthy();
    s = processCommand(s, 'h', { type: 'choosePatron', patronId: s.patronOptions.h[0] }, NOW);
    expect(['placement']).toContain(s.phase);
    // Resigning hands the seat to the autopilot, which finishes the game.
    s = processCommand(s, 'h', { type: 'resign' }, NOW);
    expect(s.phase).toBe('finished');
    expect(s.finalScores!.find((r) => r.uid === 'h')!.rank).toBe(2);
  });

  it('turn timer lets anyone claim a timeout', () => {
    let s = twoPlayer(4, { settings: { turnTimerSec: 60 } });
    expect(() => applyCommand(s, 'a', { type: 'claimTimeout' }, NOW + 1000)).toThrow(/still time/);
    s = applyCommand(s, 'a', { type: 'claimTimeout' }, NOW + 61_000);
    expect(s.phase).toBe('placement');
  });
});

describe('rooms and rating', () => {
  it('runs a room from creation to a rated result', () => {
    const host = newProfile('h', 'Host', false, NOW);
    const guest = newProfile('g', 'Guest', true, NOW);
    let room = createRoom(host, 'ABC123', { ranked: true }, NOW);
    room = joinRoom(room, guest, NOW);
    expect(room.seats).toHaveLength(2);
    expect(() => startRoomGame(room, 'h', 'game1', 5, NOW)).toThrow(/Waiting for Guest/);
    room = updateSeat(room, 'g', { ready: true }, NOW);
    const { room: r2, game } = startRoomGame(room, 'h', 'game1', 5, NOW);
    expect(r2.status).toBe('playing');
    expect(game.settings.ranked).toBe(true);
    let s = game;
    s = processCommand(s, 'h', { type: 'resign' }, NOW);
    s = processCommand(s, 'g', { type: 'resign' }, NOW);
    expect(s.phase).toBe('finished');
    const result = buildGameResult(s, r2.id, { h: host, g: guest }, NOW);
    expect(result.ranked).toBe(true);
    const sum = result.players.reduce((a, p) => a + (p.ratingAfter! - p.ratingBefore!), 0);
    expect(Math.abs(sum)).toBeLessThanOrEqual(1);
  });

  it('bots make a room unranked', () => {
    let room = createRoom(newProfile('h', 'Host', false, NOW), 'XYZ999', { ranked: true }, NOW);
    room = addBot(room, 'h', NOW);
    const { game } = startRoomGame(room, 'h', 'g2', 1, NOW);
    expect(game.settings.ranked).toBe(false);
    expect(game.patrons[room.seats[1].uid]).toBeTruthy();
  });

  it('elo favours upsets', () => {
    const ch = computeRatingChanges([
      { uid: 'low', rating: 1000, ratedGames: 20, rank: 1 },
      { uid: 'high', rating: 1400, ratedGames: 20, rank: 2 },
    ]);
    expect(ch.low.delta).toBeGreaterThan(25);
    expect(ch.high.delta).toBeLessThan(-25);
  });
});
