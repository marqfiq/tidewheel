import type { Goods } from '../types.js';

export interface OrderCard {
  id: string;
  target: string; // port id or 'lamp'
  title: string;
  goods: Goods;
  vp: number;
  coins: number;
}

type Row = [string, string, Goods, number, number];

// [target, title, goods, vp, coins]
const ROWS: Row[] = [
  ['halcyon', 'Mooring Lines', { kelp: 2, timber: 1 }, 3, 1],
  ['halcyon', 'Pickled Kelp', { kelp: 2, salt: 1 }, 3, 1],
  ['halcyon', 'Harbor Pilings', { timber: 3 }, 3, 2],
  ['halcyon', 'Mayor’s Necklace', { pearl: 2, salt: 1 }, 6, 0],
  ['saltmarsh', 'Curing Houses', { timber: 2, kelp: 1 }, 3, 1],
  ['saltmarsh', 'Seaweed Bales', { kelp: 3 }, 3, 2],
  ['saltmarsh', 'Pearl Tithe', { pearl: 1, kelp: 1, timber: 1 }, 4, 1],
  ['saltmarsh', 'Glass Lenses', { glass: 1, timber: 1 }, 5, 1],
  ['cinderwick', 'Kiln Salt', { salt: 2, kelp: 1 }, 3, 1],
  ['cinderwick', 'Smelter’s Flux', { salt: 3 }, 3, 2],
  ['cinderwick', 'Furnace Glass', { glass: 1, salt: 2 }, 6, 1],
  ['cinderwick', 'Pearl Inlay', { pearl: 1, timber: 2 }, 5, 0],
  ['mirelight', 'Lamp Oil Casks', { kelp: 1, timber: 1, salt: 1 }, 3, 1],
  ['mirelight', 'Shrine Pearls', { pearl: 2 }, 5, 1],
  ['mirelight', 'Bridal Crown', { pearl: 2, glass: 1 }, 9, 0],
  ['mirelight', 'Marsh Boards', { timber: 2, salt: 1 }, 3, 1],
  ['kestrel', 'Fish-Salt', { salt: 2, timber: 1 }, 3, 1],
  ['kestrel', 'Net Repairs', { kelp: 2, timber: 2 }, 4, 2],
  ['kestrel', 'Captain’s Pearl', { pearl: 1, salt: 1 }, 3, 2],
  ['kestrel', 'Lighthouse Lens', { glass: 1, pearl: 1 }, 6, 1],
  ['vesper', 'Evening Market', { kelp: 1, salt: 2 }, 3, 1],
  ['vesper', 'Merchant Barque', { timber: 3, salt: 1 }, 5, 1],
  ['vesper', 'Opera Jewels', { pearl: 1, glass: 1, kelp: 1 }, 7, 0],
  ['vesper', 'Spice Ballast', { salt: 1, kelp: 1, timber: 1 }, 2, 3],
  ['lamp', 'Wick & Tallow', { kelp: 2, salt: 2 }, 6, 0],
  ['lamp', 'Keeper’s Rations', { kelp: 2, timber: 1, salt: 1 }, 6, 1],
  ['lamp', 'New Lens', { glass: 2 }, 8, 0],
  ['lamp', 'Mirror of Pearl', { pearl: 2, timber: 1 }, 7, 1],
  ['lamp', 'The Great Wick', { glass: 1, pearl: 1, salt: 1 }, 8, 1],
  ['lamp', 'Stairway Timbers', { timber: 3, salt: 1 }, 6, 1],
  ['lamp', 'Starglass Crown', { glass: 3 }, 12, 0],
  ['lamp', 'Offering of Pearls', { pearl: 3 }, 9, 0],
  ['lamp', 'Keeper’s Feast', { kelp: 1, timber: 1, salt: 1, pearl: 1 }, 7, 1],
  ['lamp', 'Beacon Oil', { kelp: 3, glass: 1 }, 8, 0],
  ['lamp', 'Lantern Glass', { glass: 1, timber: 2 }, 6, 2],
  ['lamp', 'Tidewheel Gears', { timber: 2, salt: 2, pearl: 1 }, 9, 0],
];

export const ORDERS: OrderCard[] = ROWS.map(([target, title, goods, vp, coins], i) => ({
  id: `o${String(i + 1).padStart(2, '0')}`,
  target,
  title,
  goods,
  vp,
  coins,
}));

export const ORDER_BY_ID: Record<string, OrderCard> = Object.fromEntries(ORDERS.map((o) => [o.id, o]));
