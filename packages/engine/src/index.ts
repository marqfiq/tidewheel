export * from './types.js';
export * from './rng.js';
export * from './content/board.js';
export * from './content/charters.js';
export * from './content/currents.js';
export * from './content/orders.js';
export * from './content/patrons.js';
export * from './rules.js';
export * from './scoring.js';
export * from './game.js';
export * from './bot.js';
export * from './view.js';
export * from './rating.js';
export * from './platform.js';

import { applyCommand, runAutopilot } from './game.js';
import './bot.js';
import type { Command, GameState } from './types.js';

/** Apply a human command, then let every bot / resigned seat act until a human is needed. */
export function processCommand(state: GameState, uid: string, cmd: Command, now: number): GameState {
  return runAutopilot(applyCommand(state, uid, cmd, now), now);
}

/**
 * Turn commands must be based on the latest state (no acting on a stale board). Commands that
 * anyone may send at any time are validated against the live state instead.
 */
export function requiresFreshVersion(cmd: Command): boolean {
  return !['choosePatron', 'acceptOffer', 'claimTimeout', 'resign'].includes(cmd.type);
}
