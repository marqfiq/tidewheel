import type { Good, Goods, RingIndex } from '../types.js';

export type CharterEffect =
  | { kind: 'onAcquire'; goods?: Goods; coins?: number }
  | { kind: 'produceBonus'; good: Good; goods?: number; coins?: number }
  | { kind: 'litAny'; good: Good; coins: number }
  | { kind: 'foundDiscount'; good: Good; ring?: RingIndex }
  | { kind: 'towerDiscount'; good: Good }
  | { kind: 'pullDiscount'; amount: number }
  | { kind: 'extraPull' }
  | { kind: 'lampRange'; max: number }
  | { kind: 'lampHold' }
  | { kind: 'wage'; coins: number }
  | { kind: 'sellBonus'; coins: number }
  | { kind: 'tradeLimit'; ops: number }
  | { kind: 'portReach'; free: number }
  | { kind: 'deliveryBonus'; coins?: number; vp?: number; target?: 'lamp' | 'port' }
  | { kind: 'forageBonus'; coins: number }
  | { kind: 'reckonPresence'; ring: RingIndex; amount: number }
  | { kind: 'goodsLimit'; amount: number }
  | { kind: 'endHarborsInRing'; ring: RingIndex; vp: number }
  | { kind: 'endTowers'; vp: number }
  | { kind: 'endOrders'; vp: number }
  | { kind: 'endCharters'; vp: number }
  | { kind: 'endGoodsSet'; vp: number }
  | { kind: 'endGood'; good: Good; per: number; vp: number }
  | { kind: 'endCoins'; per: number }
  | { kind: 'endRings'; vp: number };

export interface CharterCard {
  id: string;
  name: string;
  era: 1 | 2 | 3;
  cost: Goods & { coins?: number };
  vp: number;
  effect: CharterEffect;
  text: string;
  emblem: 'anchor' | 'lantern' | 'compass' | 'shell' | 'wave' | 'key' | 'scroll' | 'star';
}

const c = (
  id: string,
  name: string,
  era: 1 | 2 | 3,
  cost: CharterCard['cost'],
  vp: number,
  effect: CharterEffect,
  text: string,
  emblem: CharterCard['emblem']
): CharterCard => ({ id, name, era, cost, vp, effect, text, emblem });

export const CHARTERS: CharterCard[] = [
  // ── Watch I: cheap engines ───────────────────────────────────────────────
  c('kelp-cutters', 'Kelp Cutters’ Guild', 1, { timber: 1, salt: 1 }, 0, { kind: 'produceBonus', good: 'kelp', goods: 1 }, 'When you produce Kelp, gain 1 more.', 'wave'),
  c('sawyers', 'Sawyers of Driftholm', 1, { kelp: 1, salt: 1 }, 0, { kind: 'produceBonus', good: 'timber', goods: 1 }, 'When you produce Timber, gain 1 more.', 'anchor'),
  c('salt-rakers', 'Salt Rakers', 1, { kelp: 1, timber: 1 }, 0, { kind: 'produceBonus', good: 'salt', goods: 1 }, 'When you produce Salt, gain 1 more.', 'shell'),
  c('beam-tithe', 'Beam Tithe', 1, { kelp: 1, salt: 1 }, 1, { kind: 'litAny', good: 'pearl', coins: 1 }, 'Whenever the beam lights a Pearl Bed, gain 1 coin.', 'lantern'),
  c('shipwrights', 'Shipwrights’ Hall', 1, { kelp: 2 }, 0, { kind: 'foundDiscount', good: 'timber' }, 'Founding a harbor costs 1 Timber less.', 'anchor'),
  c('chandlers', 'Chandlers’ Row', 1, { timber: 1, coins: 1 }, 0, { kind: 'sellBonus', coins: 1 }, 'Each sale at the market earns +1 coin.', 'scroll'),
  c('pilots', 'Harbor Pilots', 1, { salt: 1, coins: 1 }, 0, { kind: 'portReach', free: 1 }, 'Port deliveries ignore 1 hour of distance.', 'compass'),
  c('tide-readers', 'Tide Readers', 1, { kelp: 1, timber: 1 }, 0, { kind: 'lampRange', max: 4 }, 'You may swing the beam up to 4 hours.', 'star'),
  c('wardens', 'Lamp Wardens', 1, { salt: 2 }, 1, { kind: 'wage', coins: 1 }, 'Your Lamplighter’s wage is +1 coin.', 'lantern'),
  c('foragers', 'Beachcombers', 1, { kelp: 1 }, 0, { kind: 'forageBonus', coins: 1 }, 'Forage gives +1 coin as well.', 'shell'),
  c('first-charter', 'First Charter', 1, { kelp: 1, timber: 1, salt: 1 }, 2, { kind: 'onAcquire', coins: 2 }, 'Gain 2 coins now.', 'scroll'),
  c('rope-makers', 'Rope Makers', 1, { kelp: 2, coins: 1 }, 0, { kind: 'pullDiscount', amount: 1 }, 'Pulling the current costs you 1 less.', 'wave'),

  // ── Watch II: the mid-game swing ─────────────────────────────────────────
  c('pearl-divers', 'Pearl Divers', 2, { kelp: 2, salt: 1 }, 1, { kind: 'produceBonus', good: 'pearl', goods: 1 }, 'When you produce Pearl, gain 1 more.', 'shell'),
  c('glaziers', 'Glaziers of the Hollows', 2, { pearl: 1, timber: 1 }, 1, { kind: 'produceBonus', good: 'glass', coins: 2 }, 'When you produce Starglass, also gain 2 coins.', 'star'),
  c('currentwrights', 'Currentwrights', 2, { timber: 1, salt: 1, coins: 2 }, 1, { kind: 'extraPull' }, 'You may Pull the Current twice per turn.', 'wave'),
  c('masons', 'Tower Masons', 2, { kelp: 1, salt: 1, coins: 1 }, 1, { kind: 'towerDiscount', good: 'timber' }, 'Raising a tower costs 1 Timber less.', 'key'),
  c('inner-surveyors', 'Inner Surveyors', 2, { kelp: 1, timber: 1, salt: 1 }, 1, { kind: 'foundDiscount', good: 'pearl', ring: 2 }, 'Founding in the Hollows costs no Pearl.', 'compass'),
  c('brokers', 'Tide Brokers', 2, { salt: 1, pearl: 1 }, 1, { kind: 'tradeLimit', ops: 5 }, 'Your Trade action allows 5 transactions.', 'scroll'),
  c('couriers', 'Lamp Couriers', 2, { timber: 1, pearl: 1 }, 1, { kind: 'deliveryBonus', vp: 2, target: 'lamp' }, 'Lamp orders give you +2 VP.', 'lantern'),
  c('factors', 'Port Factors', 2, { kelp: 1, timber: 1, coins: 2 }, 1, { kind: 'deliveryBonus', coins: 2, target: 'port' }, 'Port orders give you +2 coins.', 'anchor'),
  c('holdmasters', 'Holdmasters', 2, { timber: 2 }, 1, { kind: 'goodsLimit', amount: 5 }, 'You may keep 5 more goods (15).', 'key'),
  c('drift-claim', 'Driftmarch Claim', 2, { kelp: 1, timber: 1, salt: 1 }, 1, { kind: 'reckonPresence', ring: 0, amount: 2 }, 'Count +2 presence in the outer ring at Reckonings.', 'compass'),
  c('lantern-claim', 'Lanternrun Claim', 2, { salt: 1, pearl: 1 }, 1, { kind: 'reckonPresence', ring: 1, amount: 2 }, 'Count +2 presence in the middle ring at Reckonings.', 'compass'),
  c('keepers', 'Keepers of the Wick', 2, { pearl: 1, kelp: 1 }, 2, { kind: 'lampHold' }, 'You may swing the beam 0 hours and relight the same spoke.', 'lantern'),

  // ── Watch III: points and finales ────────────────────────────────────────
  c('admiralty', 'Admiralty of the Wheel', 3, { pearl: 1, glass: 1, timber: 1 }, 3, { kind: 'endRings', vp: 2 }, 'End: +2 VP per ring where you have a harbor.', 'anchor'),
  c('lighthouse-order', 'Order of the Lighthouse', 3, { glass: 1, salt: 2 }, 3, { kind: 'endTowers', vp: 2 }, 'End: +2 VP per tower.', 'lantern'),
  c('hollow-crown', 'Crown of the Hollows', 3, { glass: 2, pearl: 1 }, 4, { kind: 'endHarborsInRing', ring: 2, vp: 2 }, 'End: +2 VP per harbor in the Hollows.', 'star'),
  c('drift-lords', 'Lords of the Driftmarch', 3, { kelp: 2, timber: 2, pearl: 1 }, 3, { kind: 'endHarborsInRing', ring: 0, vp: 1 }, 'End: +1 VP per harbor in the outer ring.', 'anchor'),
  c('ledger', 'Great Ledger', 3, { pearl: 2, salt: 1 }, 3, { kind: 'endOrders', vp: 1 }, 'End: +1 VP per order you delivered.', 'scroll'),
  c('collectors', 'Cabinet of Curiosities', 3, { glass: 1, pearl: 1, kelp: 1 }, 3, { kind: 'endGoodsSet', vp: 4 }, 'End: +4 VP per full set of all five goods.', 'shell'),
  c('patronage', 'Grand Patronage', 3, { pearl: 1, glass: 1, coins: 2 }, 3, { kind: 'endCharters', vp: 1 }, 'End: +1 VP per charter you hold (this one too).', 'key'),
  c('treasury', 'Sea Treasury', 3, { salt: 2, pearl: 1, coins: 3 }, 3, { kind: 'endCoins', per: 3 }, 'End: +1 VP per 3 coins (on top of the usual).', 'scroll'),
  c('starglass-vault', 'Starglass Vault', 3, { pearl: 2, timber: 1 }, 2, { kind: 'endGood', good: 'glass', per: 1, vp: 2 }, 'End: +2 VP per Starglass you hold.', 'star'),
  c('pearl-vault', 'Pearl Vault', 3, { glass: 1, kelp: 2 }, 2, { kind: 'endGood', good: 'pearl', per: 1, vp: 1 }, 'End: +1 VP per Pearl you hold.', 'shell'),
  c('hollow-claim', 'Hollows Claim', 3, { glass: 1, pearl: 1 }, 2, { kind: 'reckonPresence', ring: 2, amount: 2 }, 'Count +2 presence in the Hollows at Reckonings.', 'compass'),
  c('last-light', 'Last Light Charter', 3, { glass: 2, salt: 1, timber: 1 }, 6, { kind: 'onAcquire', coins: 0 }, 'A monument to the house. 6 VP.', 'lantern'),
];

export const CHARTER_BY_ID: Record<string, CharterCard> = Object.fromEntries(CHARTERS.map((ch) => [ch.id, ch]));
