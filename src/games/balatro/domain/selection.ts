import { activeBoss } from '../content/blinds';
import { contextFor, isDebuffed, resolveHand } from './scoring';
import type { RunState } from './types';

export type CardRole = 'scores' | 'extra' | 'debuffed' | 'blocked' | 'held';

export const selectedValid = (run: Readonly<RunState>, ids: readonly string[]) =>
  ids.length >= 1 &&
  ids.length <= 5 &&
  new Set(ids).size === ids.length &&
  ids.every((id) => run.hand.includes(id));

export function cardsNeeded(run: Readonly<RunState>, count: number) {
  return Math.max(0, (activeBoss(run) === 'five' ? 5 : 1) - count);
}

/** Compare a possible play against this blind without revealing draws or rolling for glass. */
export function previewSelection(run: Readonly<RunState>, selected: readonly string[]) {
  if (run.phase !== 'playing' || !selectedValid(run, selected)) return null;
  // Both playing and discarding remove the selected cards. Even a partial
  // refill can leave a legal next hand, unless The Five needs more cards.
  const remaining = run.hand.length - selected.length + run.draw.length;
  const noNextHand = cardsNeeded(run, remaining) > 0;
  const missing = cardsNeeded(run, selected.length);
  if (missing) return { kind: 'incomplete' as const, missing, score: null, noNextHand };
  const context = contextFor(run, selected);
  const score = resolveHand(context, 'sources');
  const roles = new Map<string, CardRole>();
  for (const card of context.played) {
    if (score.blocked) roles.set(card.id, 'blocked');
    else if (!score.scoredIds.includes(card.id)) roles.set(card.id, 'extra');
    else roles.set(card.id, isDebuffed(card, run) ? 'debuffed' : 'scores');
  }
  for (const card of context.held) {
    if (score.steps.some((step) => step.cardId === card.id)) roles.set(card.id, 'held');
  }
  const total = run.roundScore + score.total;
  const margin = total - run.target;
  const kind =
    margin >= 0 ? 'clear' : run.handsLeft === 1 ? 'last' : noNextHand ? 'depleted' : 'continue';
  return { kind, score, total, margin, roles, noNextHand } as const;
}
export type SelectionPreview = ReturnType<typeof previewSelection>;
