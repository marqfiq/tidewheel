export type PatronRule =
  | { kind: 'pearlOrders'; vp: number }
  | { kind: 'ringsWithTwo'; vp: number }
  | { kind: 'towers'; vp: number }
  | { kind: 'harbors'; vp: number }
  | { kind: 'glassHeld'; vp: number }
  | { kind: 'pulls'; vp: number; max: number }
  | { kind: 'coins'; per: number }
  | { kind: 'ports'; vp: number }
  | { kind: 'lampOrders'; vp: number }
  | { kind: 'charters'; vp: number };

export interface PatronCard {
  id: string;
  name: string;
  title: string;
  rule: PatronRule;
  text: string;
}

export const PATRONS: PatronCard[] = [
  { id: 'countess', name: 'Ysolde Varre', title: 'The Pearl Countess', rule: { kind: 'pearlOrders', vp: 2 }, text: '+2 VP per delivered order that asked for Pearl.' },
  { id: 'cartographer', name: 'Oren Hask', title: 'The Cartographer', rule: { kind: 'ringsWithTwo', vp: 4 }, text: '+4 VP per ring where you have 2 or more harbors.' },
  { id: 'lampwright', name: 'Mother Ilse', title: 'The Lampwright', rule: { kind: 'towers', vp: 3 }, text: '+3 VP per tower.' },
  { id: 'harbormaster', name: 'Dov Callan', title: 'The Harbormaster', rule: { kind: 'harbors', vp: 1 }, text: '+1 VP per harbor or tower.' },
  { id: 'glassblower', name: 'Sefa Imre', title: 'The Glassblower', rule: { kind: 'glassHeld', vp: 2 }, text: '+2 VP per Starglass you hold at the end.' },
  { id: 'tidecaller', name: 'Wren Moraine', title: 'The Tidecaller', rule: { kind: 'pulls', vp: 2, max: 10 }, text: '+2 VP per time you pulled the current (max 10 VP).' },
  { id: 'merchant', name: 'Aurel Fenn', title: 'The Merchant Prince', rule: { kind: 'coins', per: 3 }, text: 'An extra +1 VP per 3 coins at the end.' },
  { id: 'wayfarer', name: 'Lio Brandt', title: 'The Wayfarer', rule: { kind: 'ports', vp: 2 }, text: '+2 VP per different Rim Port you delivered to.' },
  { id: 'keeper', name: 'The Old Keeper', title: 'Keeper of the Eye', rule: { kind: 'lampOrders', vp: 3 }, text: '+3 VP per Lamp order you delivered.' },
  { id: 'patroness', name: 'Mira Delacourt', title: 'The Patroness', rule: { kind: 'charters', vp: 2 }, text: '+2 VP per charter you hold.' },
];

export const PATRON_BY_ID: Record<string, PatronCard> = Object.fromEntries(PATRONS.map((p) => [p.id, p]));
