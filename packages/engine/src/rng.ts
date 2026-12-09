/** Deterministic mulberry32 PRNG. The state is a 32-bit integer kept in the game state. */
export function nextRandom(stateHolder: { rngState: number }): number {
  let t = (stateHolder.rngState = (stateHolder.rngState + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function shuffleInPlace<T>(arr: T[], holder: { rngState: number }): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(holder) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}
