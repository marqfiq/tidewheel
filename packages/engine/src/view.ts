import type { GameState, PrivateView, PublicGameView } from './types.js';

/** Everything any seat or spectator may see. Deck order, seeds and patrons are removed. */
export function publicView(state: GameState): PublicGameView {
  const { patrons, patronOptions, orderDeck, charterDecks, currentDeck, rngState, seed, ...rest } = state;
  void rngState;
  void seed;
  void patronOptions;
  void currentDeck;
  return {
    ...structuredClone(rest),
    orderDeckCount: orderDeck.length,
    charterDeckCounts: charterDecks.map((d) => d.length) as [number, number, number],
    patronChosen: Object.fromEntries(Object.entries(patrons).map(([u, p]) => [u, Boolean(p)])),
  };
}

export function privateView(state: GameState, uid: string): PrivateView {
  return {
    uid,
    patron: state.patrons[uid] ?? null,
    patronOptions: state.patronOptions[uid] ?? [],
  };
}
