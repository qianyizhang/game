import { BASE_CAST, SPELLS, weapon } from './content';
import { power } from './effects';
import type { Action, Move, StateView } from './types';

export function actionMove(state: StateView, action: Action, dashed: boolean): Move {
  if (action === 'cast' || action === 'call') {
    const god = power(state, action).god;
    return god ? SPELLS[god][action] : BASE_CAST;
  }
  return action === 'attack' && dashed
    ? weapon(state.player.weapon).dash
    : weapon(state.player.weapon)[action];
}

/** The launch pattern at the current confirmed aim. No future positions are sampled. */
export function shotPattern(move: Move, aim: number) {
  const count = move.shots ?? (move.kind === 'fan' ? 5 : 1);
  const speed = move.speed ?? 12;
  const angles = Array.from({ length: count }, (_, i) => {
    const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * move.arc;
    return aim + offset;
  });
  return { angles, speed, life: Math.ceil(move.reach / speed) };
}
