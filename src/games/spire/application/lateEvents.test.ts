import { expect, it } from 'vitest';
import { legalActions } from '../../../shared/engine';
import { replayCodec } from '../../../shared/replay';
import { spireSession, spireV3 } from './session';
import { spireEngine } from './engine';
import { adapter } from '../agent/adapter';
import { poisonChallenge } from './challenges';
import { transitionSpire } from '../domain/game';

// Controlled offers isolate the exact HP/gold boundaries and card identities.
it('keeps copy and kiln choices atomic for stale cards, upgraded duplicates and blocked exchanges', () => {
  const position = spireSession.create('PRESS');
  const run = position.state;
  run.phase = 'event';
  run.event = 'echoPress';
  run.act = 2;
  run.gold = 59;
  const first = run.deck[0];
  first.upgraded = true;
  const copy = { type: 'event', choice: 'copy', card: first.id } as const;
  expect([...legalActions(spireEngine, position)]).toEqual([
    { type: 'event', choice: 'sellPlate' },
    { type: 'event', choice: 'leave' },
  ]);
  expect(transitionSpire(run, copy).state).toBe(run);
  expect(transitionSpire(run, { type: 'event', choice: 'sellPlate' }).state.gold).toBe(104);
  run.gold = 60;
  run.deck.push({ id: 'regret', definitionId: 'regret', upgraded: false });
  for (const card of ['regret', 'unknown', undefined])
    expect(transitionSpire(run, { ...copy, card }).state).toBe(run);
  const printed = transitionSpire(run, copy).state;
  expect(printed.gold).toBe(0);
  const extra = printed.deck.at(-1)!;
  expect(extra).toMatchObject({ definitionId: first.definitionId, upgraded: true });
  expect(extra.id).not.toBe(first.id);
  expect(transitionSpire(printed, copy).state).toBe(printed);

  printed.phase = 'event';
  printed.event = 'ashKiln';
  printed.act = 3;
  printed.hp = 7;
  const plain = printed.deck.find((c) => c.definitionId === first.definitionId && !c.upgraded)!;
  const temper = { type: 'event', choice: 'temper', card: plain.id } as const;
  expect(transitionSpire(printed, temper).state).toBe(printed);
  expect(transitionSpire(printed, { type: 'event', choice: 'burn', card: plain.id }).state).toBe(
    printed,
  );
  printed.hp = 8;
  const fired = transitionSpire(printed, temper).state;
  expect(fired.hp).toBe(1);
  expect(
    fired.deck.filter((c) => c.definitionId === first.definitionId).every((c) => c.upgraded),
  ).toBe(true);
  expect(fired.deck.find((c) => c.id === 'regret')?.upgraded).toBe(false);
  printed.hp = printed.maxHp - 3;
  const burned = transitionSpire(printed, { type: 'event', choice: 'burn', card: extra.id }).state;
  expect(burned.hp).toBe(printed.maxHp);
  expect(burned.deck.map((c) => c.id)).toEqual(run.deck.map((c) => c.id));
  expect(burned.removals).toBe(0);
});

it('preserves v3 configuration, practice, challenge and policy identities alongside new runs', () => {
  expect(spireSession.create('NEW').state.version).toBe(4);
  const old = spireSession.act(spireV3.create('HISTORICAL'), {
    type: 'configure',
    character: 'silent',
    ascension: 3,
  }).session;
  expect(old.state).toMatchObject({ version: 3, character: 'silent', ascension: 3 });
  expect(spireSession.decode(spireV3.encode(old))).toEqual(old);
  const practice = replayCodec(spireSession.rules, true);
  const previous = practice.create(
    'LAB',
    { character: 'silent', deck: ['strike'], enemies: ['cultist'] },
    3,
  );
  expect(practice.decode(practice.encode(previous)).state.version).toBe(3);
  expect(poisonChallenge.codec.rules.version).toBe(3);
  expect(adapter.identity.rules).toBe(3);
  expect(adapter.create('POLICY', {}).state.version).toBe(3);
  expect(() => spireSession.create('FUTURE', undefined, 5)).toThrow(/version/);
});

it('rejects buying into a full belt in v4, but replays v3 payments unchanged', () => {
  for (const version of [3, 4]) {
    const { state } = spireSession.create('POTIONS', undefined, version);
    state.phase = 'event';
    state.event = 'womanInBlue';
    state.potions = ['fire', 'fire', 'fire'];
    const result = transitionSpire(state, { type: 'event', choice: 'one' });
    if (version === 4) expect(result.state).toBe(state);
    else expect(result.state.gold).toBe(state.gold - 20);
  }
});
