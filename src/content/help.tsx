// Plain-language explanations shared by the Rules page, the in-game quick reference and the
// walkthrough, so every part of the game is explained the same way wherever it appears.
import React from 'react';
import { PULL_COST, RINGS, TOWER_COST, type RingIndex } from '@tidewheel/engine';
import { CostRow } from '../components/Cards';

/** The whole game in one sentence. */
export const PITCH =
  'Tidewheel is a game about timing on a sea that keeps moving: the light decides who prospers, the turning rings decide who can reach whom, and you win by being in the right place when the tide brings it to you.';

/** The core loop, step by step. */
export const LOOP: { title: string; text: string }[] = [
  { title: 'Light islands', text: 'The lighthouse beam wakes the islands it points at.' },
  { title: 'Collect goods', text: 'Every harbor on a lit island produces a good for its owner, whoever’s turn it is.' },
  { title: 'Build or deliver', text: 'Spend goods on more harbors (more goods later) or on orders (points now).' },
  { title: 'Time the tide', text: 'The rings turn every round, so plan for when your islands and the ports line up.' },
];

/** Where points come from, in rough order of size. */
export const SCORING: { source: string; text: string }[] = [
  { source: 'Orders', text: 'The biggest source. Pay the goods on an order card and ship them to its port for 2–12 points.' },
  { source: 'Reckonings', text: 'At the end of each third of the game, whoever has the most harbors on a ring scores for it. Towers count double.' },
  { source: 'Buildings', text: '1 point per harbor and 3 per tower, all game long.' },
  { source: 'Charters', text: 'Some charter cards are worth points, and some pay a bonus at the end.' },
  { source: 'Secret goal', text: 'Your Patron card pays bonus points at the end for one goal only you know.' },
  { source: 'Coins', text: '1 point per 4 coins left at the end.' },
];

/** What each action does, in plain words. Keys match the action buttons. */
export const ACTIONS: Record<string, { name: string; plain: string; detail: React.ReactNode }> = {
  found: {
    name: 'Found harbor',
    plain: 'Build a harbor. It produces whenever the light hits its island.',
    detail: (
      <>
        Pay the ring’s cost and place a harbor on an island with a free berth. Anywhere on the outer ring; on the middle or inner ring only if the island is <b>next to one of your harbors right now</b> (beside it in its ring, or facing it across rings). The rings turn, so that chance comes and goes.
      </>
    ),
  },
  tower: {
    name: 'Raise tower',
    plain: 'Upgrade a harbor. It makes 2 goods instead of 1 and is worth 3 points.',
    detail: (
      <>
        Pay <CostRow cost={TOWER_COST} size={15} /> to turn one of your harbors into a tower. It produces 2 goods, counts double in Reckonings and is worth 3 points instead of 1.
      </>
    ),
  },
  deliver: {
    name: 'Deliver order',
    plain: 'Pay the goods on an order, plus shipping, to score its points.',
    detail: (
      <>
        Pick an order from the Orders tab. Pay its goods, plus <b>1 coin per hour</b> between its port and your nearest outer-ring harbor, free when they line up. Lamp orders need a harbor in the inner ring instead. You score the points and coins shown, plus the port’s bonus.
      </>
    ),
  },
  commission: {
    name: 'Commission charter',
    plain: 'Buy a charter card: a lasting power, sometimes worth points.',
    detail: <>Pick a charter from the Charters tab and pay its cost. Its power lasts the whole game. New charters appear in each third of the game.</>,
  },
  trade: {
    name: 'Trade',
    plain: 'Buy and sell goods at the market, up to 3 deals for one action.',
    detail: <>Sell a good for its price (the price then drops by 1), or buy one for price + 1 (it then rises by 1). Prices drift back toward normal each round.</>,
  },
  pull: {
    name: 'Pull the current',
    plain: `Pay ${PULL_COST} coins to turn one ring a step right now.`,
    detail: <>Turn any ring one hour either way, immediately. Use it to line your harbor up with a port, open a path inward, or spoil a rival’s plan. Once per turn.</>,
  },
  forage: {
    name: 'Forage',
    plain: 'Take 2 coins, or 1 Kelp, Timber or Salt.',
    detail: <>A safe action when nothing else fits.</>,
  },
  offer: {
    name: 'Offer trade',
    plain: 'Free: propose a swap of goods to the other players.',
    detail: <>Once per turn, and it doesn’t use an action. The first player to accept completes the swap. The offer ends with your turn.</>,
  },
};

/** Every term the game uses, explained. */
/** The turn-order rule for the round before each Reckoning, in one sentence. */
export const LAST_LIGHT =
  'Last Light: in the last round of each Watch, houses play in order of points, leader first, so the house that is behind gets the last move before the Reckoning.';

export const GLOSSARY: { term: string; text: string }[] = [
  { term: 'The Lamp', text: 'The lighthouse in the middle. It never moves; the sea turns around it.' },
  { term: 'Beams', text: 'The Lamp shines two beams in opposite directions. The islands under them produce goods.' },
  { term: 'Hours (I–XII)', text: 'The board is a clock face. Hours name directions from the Lamp; the beams point at two hours.' },
  { term: 'Rings', text: 'Three circles of islands around the Lamp: the outer Driftmarch, the middle Lanternrun and the inner Hollows. Each turns at its own pace at the end of every round.' },
  { term: 'Island', text: 'A sector of a ring. It produces one good, shown by its icon.' },
  { term: 'Shoal', text: 'Open water with no island. Nothing can be built there.' },
  { term: 'Berth', text: 'A space for a harbor: 3 per island on the outer ring, 2 on the middle, 1 on the inner.' },
  { term: 'Harbor', text: 'Your building on an island. It gives you that island’s good whenever the island is lit.' },
  { term: 'Tower', text: 'An upgraded harbor: 2 goods when lit, 3 points, and double weight in Reckonings.' },
  { term: 'Goods', text: 'Kelp, Timber and Salt are common. Pearl and Starglass are rarer and found nearer the centre. You can hold 10.' },
  { term: 'Port', text: 'Six fixed harbors on the rim of the board. Orders are shipped to them; the outer ring slides past them.' },
  { term: 'Order', text: 'A card asking for certain goods at a port, or at the Lamp itself. Deliver it for points.' },
  { term: 'Shipping', text: '1 coin per hour between the order’s port and your nearest outer-ring harbor. Free when they line up.' },
  { term: 'Current', text: 'This round’s card. It shows how each ring will turn at the end of the round, and a small rule twist for the round.' },
  { term: 'Forecast', text: 'Next round’s Current, shown in advance so you can plan.' },
  { term: 'Pull the current', text: `Paying ${PULL_COST} coins to turn a ring one step yourself, right now.` },
  { term: 'Charter', text: 'A card you buy for a lasting power. Some are also worth points.' },
  { term: 'Patron', text: 'Your secret goal card. It scores at the end of the game; nobody else can see it.' },
  { term: 'Watch', text: 'A third of the game. A Reckoning closes each Watch.' },
  { term: 'Last Light', text: 'The last round of each Watch. Houses play in order of points, leader first, so the house that is behind moves last before the Reckoning. Ties keep the usual order.' },
  { term: 'Reckoning', text: 'Majority scoring at the end of each Watch: on each ring, the most and second-most harbors score points.' },
  { term: 'Lamplighter’s wage', text: 'If your own swing lights none of your harbors, you take 1 coin instead.' },
  { term: 'Market', text: 'Where goods are bought and sold. Prices move with every deal.' },
];

/** The rings, explained as places: further in is richer and harder to reach. */
export function RingSummary(): React.ReactElement {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {([0, 1, 2] as RingIndex[]).map((r) => (
        <div key={r} className="rounded-xl bg-black/25 p-3 text-sm">
          <div className="font-semibold text-foam">
            {RINGS[r].short} ring · {RINGS[r].name}
          </div>
          <div className="mt-1 text-xs leading-snug text-mist">
            {r === 0
              ? 'The frontier. Cheap to build on, common goods, and it passes the ports.'
              : r === 1
                ? 'Richer. You can only build here next to one of your harbors.'
                : 'Closest to the light. Rare goods and the biggest Reckoning prizes.'}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-mist">
            Build: <CostRow cost={RINGS[r].foundCost} size={15} />
          </div>
        </div>
      ))}
    </div>
  );
}
