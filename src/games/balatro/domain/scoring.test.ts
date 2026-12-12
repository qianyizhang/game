import { describe, expect, it } from 'vitest';
import { createRun, drawCount, transition } from './game';
import { previewSelection } from './selection';
import { scoreHand } from './scoring';
import type { Card, RunState } from './types';

function fixture(jokers: string[] = []): RunState {
  const run = transition(createRun('SCORING'), { type: 'startBlind' }).state;
  const cards: Card[] = [
    { id: 'a', rank: 2, suit: 'hearts', enhancement: 'plain' },
    { id: 'b', rank: 2, suit: 'spades', enhancement: 'plain' },
    { id: 'c', rank: 13, suit: 'clubs', enhancement: 'plain' },
  ];
  run.deck = cards;
  run.hand = cards.map((c) => c.id);
  run.draw = [];
  run.cash = 30;
  run.jokers = jokers.map((definitionId, i) => ({ id: `j${i}`, definitionId, growth: 0, paid: 5 }));
  return run;
}

describe('ordered scoring', () => {
  it('previews the actual card roles, including held and debuffed cards, without saving a table', () => {
    const run = fixture(['locket']);
    const before = structuredClone(run);
    const pair = previewSelection(run, ['b', 'a']);
    expect(pair?.roles).toEqual(
      new Map([
        ['a', 'scores'],
        ['b', 'scores'],
        ['c', 'held'],
      ]),
    );
    expect(pair?.score?.table).toBeUndefined();
    expect(pair?.score?.total).toBe(98);
    expect(previewSelection(run, ['a', 'a'])).toBeNull();
    expect(previewSelection(run, ['a', 'b', 'c'])?.roles?.get('c')).toBe('extra');
    expect(run).toEqual(before);
    run.jokers[0].definitionId = 'splash';
    expect(previewSelection(run, run.hand)?.roles?.get('c')).toBe('scores');
    run.blind = 2;
    run.bossIds[0] = 'mask';
    expect(previewSelection(run, run.hand)?.roles?.get('c')).toBe('debuffed');
    run.bossIds[0] = 'lock';
    run.firstHandType = 'straight';
    expect(previewSelection(run, run.hand)?.roles?.get('a')).toBe('blocked');
    run.bossIds[0] = 'five';
    expect(previewSelection(run, run.hand)).toMatchObject({
      kind: 'incomplete',
      missing: 2,
      score: null,
    });
    expect(transition(run, { type: 'play', cards: run.hand }).error).toMatch(/exactly five/);
  });
  it('gives clearing priority over the last hand and running out of cards, including partial refills', () => {
    const run = fixture();
    const play = { type: 'play' as const, cards: run.hand };
    expect(previewSelection(run, run.hand)?.kind).toBe('depleted');
    expect(transition(run, play).state.phase).toBe('lost');
    run.handsLeft = 1;
    expect(previewSelection(run, run.hand)?.kind).toBe('last');
    expect(transition(run, play).state.phase).toBe('lost');
    run.roundScore = 172;
    expect(previewSelection(run, run.hand)).toMatchObject({ kind: 'clear', margin: 0, total: 200 });
    expect(transition(run, play).state.phase).toBe('shop');

    const full = transition(createRun('SHORT-DRAW'), { type: 'startBlind' }).state;
    full.discard = full.draw.splice(2);
    expect(drawCount(full, 5)).toBe(2);
    const after = transition(full, { type: 'discard', cards: full.hand.slice(0, 5) }).state;
    expect(after.hand).toEqual([...full.hand.slice(5), ...full.draw]);
    expect(after.draw).toHaveLength(0);
    expect(drawCount(after, 5)).toBe(0);
    expect(transition(after, { type: 'discard', cards: after.hand }).state.phase).toBe('lost');
  });
  it('checks the five-card minimum after both a short draw and an incomplete selection', () => {
    const run = transition(createRun('SHORT-FIVE'), { type: 'startBlind' }).state;
    run.blind = 2;
    run.bossIds[0] = 'five';
    run.target = 10000;
    run.discard = run.draw.splice(1);
    const four = run.hand.slice(0, 4);
    const five = run.hand.slice(0, 5);
    expect(previewSelection(run, four)).toMatchObject({ kind: 'incomplete', noNextHand: false });
    expect(transition(run, { type: 'discard', cards: four }).state.hand).toHaveLength(5);
    expect(previewSelection(run, five)).toMatchObject({ kind: 'depleted', noNextHand: true });
    for (const type of ['play', 'discard'] as const) {
      const after = transition(run, { type, cards: five }).state;
      expect(after.hand).toHaveLength(4);
      expect(after.phase).toBe('lost');
    }
    run.draw.push(run.discard.pop()!);
    expect(previewSelection(run, five)).toMatchObject({ kind: 'continue', noNextHand: false });
    expect(transition(run, { type: 'play', cards: five }).state.phase).toBe('playing');
  });
  it('resolves additive and multiplicative Jokers in slot order', () => {
    expect(scoreHand(fixture(['spark', 'bankroll']), ['a', 'b']).total).toBe(210);
    expect(scoreHand(fixture(['bankroll', 'spark']), ['a', 'b']).total).toBe(126);
  });
  it('later money-dependent Jokers see cash earned earlier in the score', () => {
    const run = fixture(['toll', 'bankroll']);
    run.cash = 23;
    expect(scoreHand(run, ['a', 'b']).total).toBe(70);
    run.jokers.reverse();
    expect(scoreHand(run, ['a', 'b']).total).toBe(28);
    expect(run.cash).toBe(23);
  });
  it('resolves glass, held steel, then whole-hand Jokers', () => {
    const run = fixture(['spark']);
    run.deck[0].enhancement = 'glass';
    run.deck[2].enhancement = 'steel';
    const result = scoreHand(run, ['a', 'b']);
    expect(result.total).toBe(140);
    expect(result.steps.map((s) => s.source)).toEqual([
      'Pair · level 1',
      '2 hearts',
      'Glass card',
      '2 spades',
      'Held steel K',
      'Spark',
    ]);
  });
  it('retrigger repeats chips, enhancement and card effects', () => {
    const run = fixture(['echo', 'spark']);
    run.deck[0].enhancement = 'glass';
    run.deck[2].enhancement = 'steel';
    expect(scoreHand(run, ['a', 'b']).total).toBe(288);
  });
  it('tracks duplicate card and Joker instances through retriggers and held effects', () => {
    const run = fixture(['echo', 'hearts', 'hearts']);
    run.deck[1].suit = 'hearts';
    run.deck[2].enhancement = 'steel';
    const after = transition(run, { type: 'play', cards: ['b', 'a'] }).state;
    const score = after.lastScore!;
    expect(score.table?.played.map((card) => card.id)).toEqual(['a', 'b']);
    expect(score.steps.filter((step) => step.cardId === 'b').map((step) => step.jokerId)).toEqual([
      undefined,
      'j1',
      'j2',
      'j0',
      'j1',
      'j2',
    ]);
    expect(score.steps.at(-1)).toMatchObject({ source: 'Held steel K', cardId: 'c' });
    after.deck[2].enhancement = 'plain';
    expect(score.table?.held[0].enhancement).toBe('steel');
  });
  it('card order matters but click-selection order does not', () => {
    const run = fixture();
    run.deck[0].enhancement = 'glass';
    run.deck[1].enhancement = 'mult';
    expect(scoreHand(run, ['a', 'b']).total).toBe(112);
    expect(scoreHand(run, ['b', 'a']).total).toBe(112);
    run.hand = ['b', 'a', 'c'];
    expect(scoreHand(run, ['a', 'b']).total).toBe(168);
  });
  it('debuffs remove card triggers without removing hand membership', () => {
    const run = fixture(['portrait']);
    run.deck[0].rank = 12;
    run.deck[1].rank = 12;
    run.deck[0].enhancement = 'glass';
    run.blind = 2;
    run.bossIds[0] = 'mask';
    const result = scoreHand(run, ['a', 'b']);
    expect(result.poker.type).toBe('pair');
    expect(result.total).toBe(20);
  });
  it('splash scores kickers and the lock suppresses all score/money hooks', () => {
    const run = fixture(['splash', 'toll']);
    expect(scoreHand(run, ['a', 'b', 'c']).total).toBe(48);
    run.blind = 2;
    run.bossIds[0] = 'lock';
    run.firstHandType = 'flush';
    const result = scoreHand(run, ['a', 'b']);
    expect(result.blocked).toBe(true);
    expect(result.total).toBe(0);
    expect(result.cash).toBe(0);
  });
  it('preview does not change RNG, growth, cards, or cash', () => {
    const run = fixture(['vine', 'toll']);
    run.deck[0].enhancement = 'glass';
    const before = structuredClone(run);
    expect(scoreHand(run, ['a', 'b'])).toEqual(scoreHand(run, ['a', 'b']));
    expect(run).toEqual(before);
    const after = transition(run, { type: 'play', cards: ['a', 'b'] }).state;
    expect(after.jokers[0].growth).toBe(2);
    expect(after.cash).toBe(32);
    expect(after.lastScore?.total).toBe(84);
  });
});
