import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { replayCodec } from '../../../shared/replay';
import { blindsideSession } from './session';

describe('save/replay boundary', () => {
  it('reconstructs identical state across export and import', () => {
    let session = blindsideSession.act(blindsideSession.create('REPLAY'), {
      type: 'startBlind',
    }).session;
    session = blindsideSession.act(session, {
      type: 'discard',
      cards: session.state.hand.slice(0, 3),
    }).session;
    session = blindsideSession.act(session, {
      type: 'play',
      cards: session.state.hand.slice(0, 5),
    }).session;
    expect(blindsideSession.decode(blindsideSession.encode(session))).toEqual(session);
  });
  it('does not record rejected commands', () => {
    const session = blindsideSession.create('REJECT');
    const result = blindsideSession.act(session, { type: 'play', cards: [] });
    expect(result.session).toBe(session);
    expect(result.error).toBeTruthy();
    expect(session.replay.commands).toHaveLength(0);
  });
  it('rejects incompatible, corrupt and illegal replays', () => {
    expect(() => blindsideSession.decode('{')).toThrow();
    expect(() =>
      blindsideSession.decode(
        JSON.stringify({ ...blindsideSession.create('V').replay, version: 999 }),
      ),
    ).toThrow('version');
    expect(() =>
      blindsideSession.decode(
        JSON.stringify({
          ...blindsideSession.create('V').replay,
          commands: [{ type: 'moveJoker', id: 'x', direction: 9 }],
        }),
      ),
    ).toThrow('Invalid command');
    expect(() =>
      blindsideSession.decode(
        JSON.stringify({
          ...blindsideSession.create('V').replay,
          commands: [{ type: 'play', cards: ['x'] }],
        }),
      ),
    ).toThrow('step 1');
    expect(() => blindsideSession.decode(' '.repeat(2_000_001))).toThrow('large');
  });
});

describe('versioned Blindside difficulty and recovery', () => {
  it('retains frozen v4 fixture bytes and exact reconstructed state, navigation and continuation', () => {
    const fixtures = [
      [
        'win',
        'ea85ee9a4a0655e0cd1f11b149282c82e90c6eee1136110fac413a459cdfdc0b',
        'f77edd3c2e56682d6fdb39b19346a2329d9182b307f3987eaecc02306402b1dc',
      ],
      [
        'loss',
        '87962a606c7a17b7e47426f9ec186a3aacda7b8cce88f6d4e1f7595bc5aad63f',
        'd8c971037da95779fd5e08ae5ae3ae054d6ed1c1dfab86686802f9c95fdd1c24',
      ],
    ] as const;
    const hash = (text: string) => createHash('sha256').update(text).digest('hex');
    for (const [name, fixtureHash, stateHash] of fixtures) {
      const bytes = readFileSync(`tests/fixtures/blindside-${name}.json`, 'utf8');
      expect(hash(bytes)).toBe(fixtureHash);
      const historical = blindsideSession.decode(bytes);
      expect(hash(JSON.stringify(historical.state))).toBe(stateHash);
      expect(historical.state).not.toHaveProperty('difficulty');
      expect(historical.state).not.toHaveProperty('setupLocked');
      expect(historical.replay.version).toBe(4);
      expect(blindsideSession.rulesForVersion(4).version).toBe(4);
      const beforeLast = blindsideSession.at(historical, historical.replay.commands.length - 1);
      const continued = blindsideSession.act(
        beforeLast,
        historical.replay.commands.at(-1)!,
      ).session;
      expect(continued).toEqual(historical);
      expect(blindsideSession.decode(blindsideSession.encode(continued))).toEqual(continued);
      const lab = replayCodec(blindsideSession.rules, true);
      const branch = lab.decode(JSON.stringify({ ...beforeLast.replay, mode: 'practice' }));
      const alternative = lab.act(branch, historical.replay.commands.at(-1)!).session;
      expect(alternative.state).toEqual(historical.state);
      expect(alternative.replay.version).toBe(4);
      expect(lab.decode(lab.encode(alternative))).toEqual(alternative);
      const first = blindsideSession.at(historical, 0);
      expect(
        blindsideSession.act(first, { type: 'configure', difficulty: 'relaxed' }).error,
      ).toBeTruthy();
      expect(() =>
        blindsideSession.decode(
          JSON.stringify({
            ...first.replay,
            commands: [{ type: 'configure', difficulty: 'standard' }],
          }),
        ),
      ).toThrow(/Invalid command/);
    }
  });

  it('round-trips configured v5 runs and separately validates practice difficulty', () => {
    const initial = blindsideSession.create('SEVERE', undefined, 5);
    expect(initial.state.difficulty).toBe('standard');
    expect(initial.replay.version).toBe(5);
    expect(initial.replay.content).toEqual([{ id: 'base', version: '5', digest: 'dbc8723a' }]);
    expect(initial.state).not.toHaveProperty('startingDeck');
    const configured = blindsideSession.act(initial, {
      type: 'configure',
      difficulty: 'severe',
    }).session;
    expect(configured.state.target).toBe(270);
    expect(blindsideSession.decode(blindsideSession.encode(configured))).toEqual(configured);
    const lab = replayCodec(blindsideSession.rules, true);
    const scenario = lab.create('CUSTOM', { difficulty: 'relaxed', ante: 2 });
    expect(scenario.state.target).toBe(375);
    expect(scenario.state.setupLocked).toBe(true);
    expect(lab.decode(lab.encode(scenario))).toEqual(scenario);
    expect(() => lab.create('INVALID', { difficulty: 'imaginary' })).toThrow(/difficulty/);
    expect(() => lab.create('OLD', { difficulty: 'standard' }, 4)).toThrow(/Unknown setup field/);
  });
});

describe('starting decks', () => {
  it('keeps the deal and pressure independent, replaces setup without stacking and locks on skips', () => {
    const start = blindsideSession.create('PRESSURE');
    expect(start.replay.version).toBe(6);
    expect(start.state).toMatchObject({ startingDeck: 'classic', cash: 6, discardsLeft: 3 });
    const pockets = blindsideSession.act(start, {
      type: 'selectDeck',
      deck: 'deepPockets',
    }).session;
    const hard = blindsideSession.act(pockets, { type: 'configure', difficulty: 'severe' }).session;
    expect(hard.state).toMatchObject({ cash: 10, discardsLeft: 2, target: 270 });
    const wind = blindsideSession.act(hard, { type: 'selectDeck', deck: 'secondWind' }).session;
    expect(wind.state).toMatchObject({ cash: 2, discardsLeft: 4, target: 270 });
    const deal = blindsideSession.act(wind, { type: 'startBlind' }).session;
    expect(deal.state.hand).toEqual(
      blindsideSession.act(start, { type: 'startBlind' }).session.state.hand,
    );
    expect(blindsideSession.at(deal, 2)).toEqual(hard);
    const skipped = blindsideSession.act(wind, { type: 'skipBlind' }).session;
    expect(skipped.state).toMatchObject({ phase: 'ready', blind: 1, setupLocked: true });
    for (const locked of [deal, skipped]) {
      const change = blindsideSession.act(locked, { type: 'selectDeck', deck: 'classic' });
      expect(change.error).toMatch(/first gameplay action/);
      expect(change.session).toBe(locked);
      expect(blindsideSession.decode(blindsideSession.encode(locked))).toEqual(locked);
    }
  });
  it('changes the first purchase on the same deal and pays interest only on held cash', () => {
    const lab = replayCodec(blindsideSession.rules, true);
    const deck = Array.from({ length: 8 }, (_, i) => ({ rank: i + 2, suit: 'hearts' }));
    for (const [startingDeck, cash] of [
      ['deepPockets', 18],
      ['classic', 13],
      ['secondWind', 8],
    ] as const) {
      const deal = lab.create('SHOP-CHOICE', { startingDeck, deck });
      const cards = deal.state.deck.slice(0, 5).map((card) => card.id);
      const shop = lab.act(deal, { type: 'play', cards }).session;
      expect(shop.state).toMatchObject({ phase: 'shop', cash });
      const purchase = lab.act(shop, { type: 'buyVoucher' });
      if (startingDeck === 'secondWind') {
        expect(purchase.error).toMatch(/insufficient cash/);
        expect(purchase.session).toBe(shop);
      } else {
        expect(purchase.error).toBeUndefined();
        expect(purchase.session.state.cash).toBe(cash - 10);
      }
    }
  });
  it('rejects foreign decks and historical deck changes, including practice setup', () => {
    const lab = replayCodec(blindsideSession.rules, true);
    for (const version of [4, 5, 6]) {
      const run = blindsideSession.create('BAD', undefined, version);
      const deck = version === 6 ? 'constructor' : 'deepPockets';
      expect(() =>
        blindsideSession.decode(
          JSON.stringify({ ...run.replay, commands: [{ type: 'selectDeck', deck }] }),
        ),
      ).toThrow(/Invalid command/);
      expect(() => lab.create('BAD', { startingDeck: deck }, version)).toThrow(/startingDeck/);
    }
    const practice = lab.create('WIND', { startingDeck: 'secondWind', difficulty: 'severe' });
    expect(practice.state).toMatchObject({ cash: 2, discardsLeft: 4, target: 270 });
    expect(lab.decode(lab.encode(practice))).toEqual(practice);
  });
});
