import type { Good, Goods, RingIndex, Terrain } from '../types.js';

export const HOURS = 12;

export const GOOD_INFO: Record<Good, { name: string; base: number; tier: 'common' | 'fine' | 'rare' }> = {
  kelp: { name: 'Kelp', base: 2, tier: 'common' },
  timber: { name: 'Timber', base: 2, tier: 'common' },
  salt: { name: 'Salt', base: 2, tier: 'common' },
  pearl: { name: 'Pearl', base: 4, tier: 'fine' },
  glass: { name: 'Starglass', base: 5, tier: 'rare' },
};

export const MARKET_MIN = 1;
export const MARKET_MAX = 8;
export const GOODS_LIMIT = 10;

export interface RingInfo {
  name: string;
  short: string;
  berths: number;
  terrains: Terrain[]; // 12 entries, shuffled per game
  foundCost: Goods;
  reckoning: [number, number];
}

export const RINGS: Record<RingIndex, RingInfo> = {
  0: {
    name: 'The Driftmarch',
    short: 'Outer',
    berths: 3,
    terrains: ['kelp', 'kelp', 'kelp', 'timber', 'timber', 'timber', 'salt', 'salt', 'salt', 'pearl', 'shoal', 'shoal'],
    foundCost: { timber: 1, kelp: 1 },
    reckoning: [3, 1],
  },
  1: {
    name: 'The Lanternrun',
    short: 'Middle',
    berths: 2,
    terrains: ['kelp', 'kelp', 'timber', 'timber', 'salt', 'salt', 'pearl', 'pearl', 'pearl', 'glass', 'shoal', 'shoal'],
    foundCost: { timber: 1, kelp: 1, salt: 1 },
    reckoning: [4, 2],
  },
  2: {
    name: 'The Hollows',
    short: 'Inner',
    berths: 1,
    terrains: ['kelp', 'timber', 'salt', 'pearl', 'pearl', 'pearl', 'glass', 'glass', 'glass', 'shoal', 'shoal', 'shoal'],
    foundCost: { timber: 1, salt: 1, pearl: 1 },
    reckoning: [6, 3],
  },
};

export const TOWER_COST: Goods = { timber: 2, salt: 2 };
export const PULL_COST = 2;
export const HARBORS_PER_PLAYER = 8;
export const TOWERS_PER_PLAYER = 3;
export const STARTING_COINS = 4;
export const STARTING_GOODS: Goods = { kelp: 1, timber: 1, salt: 1 };

export interface PortInfo {
  id: string;
  name: string;
  hour: number;
  bonus: { coins?: number; vp?: number; goods?: Goods };
  bonusText: string;
}

export const PORTS: PortInfo[] = [
  { id: 'halcyon', name: 'Halcyon', hour: 0, bonus: { coins: 1 }, bonusText: '+1 coin' },
  { id: 'saltmarsh', name: 'Saltmarsh', hour: 2, bonus: { goods: { salt: 1 } }, bonusText: '+1 Salt' },
  { id: 'cinderwick', name: 'Cinderwick', hour: 4, bonus: { goods: { timber: 1 } }, bonusText: '+1 Timber' },
  { id: 'mirelight', name: 'Mirelight', hour: 6, bonus: { vp: 1 }, bonusText: '+1 VP' },
  { id: 'kestrel', name: 'Kestrel Bay', hour: 8, bonus: { goods: { kelp: 1 } }, bonusText: '+1 Kelp' },
  { id: 'vesper', name: 'Vesper Quay', hour: 10, bonus: { coins: 2 }, bonusText: '+2 coins' },
];

export const PORT_BY_ID: Record<string, PortInfo> = Object.fromEntries(PORTS.map((p) => [p.id, p]));

export const ISLAND_NAMES: Record<Exclude<Terrain, 'shoal'>, string[]> = {
  kelp: ['Greenmantle', 'Otter’s Rest', 'Swaying Hold', 'Mossreach', 'Weedwater', 'Brinewood'],
  timber: ['Driftholm', 'Spar Island', 'Bleachbone Key', 'Wrackwood', 'Splinter Isle', 'Old Mast'],
  salt: ['White Pans', 'Saltcrown', 'Grist Flats', 'Glimmerbank', 'Rimecairn', 'Crystal Steps'],
  pearl: ['Nacre Bay', 'Moonbed', 'Pale Grotto', 'Mother’s Lagoon', 'Pearlbarrow', 'Lustre Key', 'Oyster Hold'],
  glass: ['Starfall Reef', 'Prism Atoll', 'Shardlight', 'Lumen Shelf'],
};

export const ROMAN_HOURS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
