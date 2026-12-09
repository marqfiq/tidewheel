import type { Good } from '../types.js';

export interface CurrentCard {
  id: string;
  name: string;
  rotation: [number, number, number]; // outer, middle, inner (+ = clockwise)
  text: string;
  produceBonus?: Good;
  pullDelta?: number;
  lampMax?: number;
  wageBonus?: number;
  sellBonus?: number;
  portDistanceMultiplier?: number;
  festivalPort?: string;
  foundDiscount?: Good;
}

export const CURRENTS: CurrentCard[] = [
  { id: 'steady', name: 'Steady Drift', rotation: [1, -1, 1], text: 'The sea keeps its old rhythm.' },
  { id: 'reverse', name: 'Reverse Gyre', rotation: [-1, 1, -1], text: 'Every ring turns against its habit.' },
  { id: 'spring', name: 'Spring Tide', rotation: [2, -1, 1], produceBonus: 'kelp', text: 'Kelp yields +1 when lit.' },
  { id: 'saltgale', name: 'Salt Gales', rotation: [2, -2, 2], produceBonus: 'salt', text: 'Salt yields +1 when lit.' },
  { id: 'timberrun', name: 'Timber Run', rotation: [1, -2, 1], produceBonus: 'timber', text: 'Timber yields +1 when lit.' },
  { id: 'pearlmoon', name: 'Pearl Moon', rotation: [1, -1, 2], produceBonus: 'pearl', text: 'Pearl yields +1 when lit.' },
  { id: 'glassbloom', name: 'Glass Bloom', rotation: [1, -1, -1], produceBonus: 'glass', text: 'Starglass yields +1 when lit.' },
  { id: 'undertow', name: 'Undertow', rotation: [1, -2, 1], pullDelta: -1, text: 'Pulling the current costs 1 less.' },
  { id: 'doldrums', name: 'Doldrums', rotation: [0, 0, 0], pullDelta: 2, lampMax: 2, text: 'The wheel stalls. Pull costs +2; the beam swings at most 2.' },
  { id: 'squall', name: 'Squall', rotation: [1, -1, 3], wageBonus: 1, text: 'Lamplighter’s wage is 2 coins.' },
  { id: 'tradewinds', name: 'Trade Winds', rotation: [1, 0, 1], sellBonus: 1, text: 'Each sale at the market earns +1 coin.' },
  { id: 'fogbank', name: 'Fogbank', rotation: [1, -1, 1], portDistanceMultiplier: 2, text: 'Port distance costs are doubled.' },
  { id: 'calm', name: 'Calm Seas', rotation: [1, -1, 0], foundDiscount: 'kelp', text: 'Founding a harbor costs 1 Kelp less.' },
  { id: 'lanternfest', name: 'Lantern Festival', rotation: [1, -1, 1], lampMax: 4, wageBonus: 1, text: 'The beam may swing 4. Wage is 2 coins.' },
  { id: 'fest-mirelight', name: 'Festival at Mirelight', rotation: [2, -1, 1], festivalPort: 'mirelight', text: 'Orders to Mirelight score +2 VP.' },
  { id: 'fest-vesper', name: 'Festival at Vesper Quay', rotation: [1, -2, 2], festivalPort: 'vesper', text: 'Orders to Vesper Quay score +2 VP.' },
];

export const CURRENT_BY_ID: Record<string, CurrentCard> = Object.fromEntries(CURRENTS.map((c) => [c.id, c]));
