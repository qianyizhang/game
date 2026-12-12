import { expect, test } from 'vitest';
import { CHAMBER_LAYOUTS } from './chamber-content';
import { entryHealth, nextChamber, planChamber, waveSize } from './chambers';
import { purchaseBlocker } from './market';
import { applyCommand, createGame } from './game';
import { distance } from './geometry';
import type { Input } from './types';

const idle: Input = {
  x: 0,
  y: 0,
  aim: 0,
  attack: false,
  special: false,
  dash: false,
  cast: false,
  call: false,
};

test('forks announce distinct terrain, avoid the current layout and reject invalid travel atomically', () => {
  for (const layout of CHAMBER_LAYOUTS) {
    const state = applyCommand(createGame(`route-${layout.id}`), {
      type: 'start',
      weapon: 'sword',
      runes: [],
    }).state;
    // Controlled last-wave state exercises the actual clear/reward/route boundary.
    state.room.layout = layout.id;
    state.enemies = [];
    const cleared = applyCommand(state, { type: 'frame', input: idle, ticks: 1 }).state;
    const routed = applyCommand(cleared, { type: 'choose', id: cleared.offers[0] }).state;
    expect(routed.phase).toBe('route');
    const ids = routed.routes.map((route) => route.layout);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(layout.id);
    expect(ids).not.toContain(undefined);
    expect(applyCommand(routed, { type: 'travel', index: 99 }).state).toBe(routed);
    for (const [index, route] of routed.routes.entries()) {
      const definition = CHAMBER_LAYOUTS.find((item) => item.id === route.layout)!;
      expect(route.detail).toContain(definition.name);
      const traveled = applyCommand(routed, { type: 'travel', index }).state;
      expect(traveled.room.layout).toBe(definition.id);
      expect(traveled.room.pillars).toEqual(definition.pillars);
      expect(traveled.room.hazards.map(({ x, y, offset }) => ({ x, y, offset }))).toEqual(
        definition.hazards,
      );
      expect(traveled).toEqual(applyCommand(routed, { type: 'travel', index }).state);
    }
  }
});

test('reinforcements preserve terrain and enter away from the player in every layout', () => {
  for (const layout of CHAMBER_LAYOUTS) {
    const state = applyCommand(createGame(`waves-${layout.id}`), {
      type: 'start',
      weapon: 'bow',
      runes: [],
    }).state;
    state.region = 3;
    state.phase = 'route';
    state.routes = [{ reward: 'trial', layout: layout.id, label: 'Trial', detail: '' }];
    const room = applyCommand(state, { type: 'travel', index: 0 }).state;
    for (const position of layout.spawns) {
      const before = structuredClone(room);
      before.enemies = [];
      Object.assign(before.player, position);
      const after = applyCommand(before, { type: 'frame', input: idle, ticks: 1 }).state;
      expect(after.room).toEqual({ ...before.room, wave: before.room.wave + 1 });
      expect(after.enemies).toHaveLength(5);
      for (const enemy of after.enemies) {
        expect(distance(enemy, after.player)).toBeGreaterThanOrEqual(140);
        for (const pillar of after.room.pillars)
          expect(distance(enemy, pillar)).toBeGreaterThan(enemy.radius + pillar.radius);
      }
    }
  }
});

test('published entry plans agree with travel across regions, safe stops and guardian springs', () => {
  const fork = applyCommand(createGame('cross-the-threshold'), {
    type: 'start',
    weapon: 'bow',
    difficulty: 'ordeal',
    runes: [],
  }).state;
  fork.phase = 'route';
  fork.region = 1;
  fork.chamber = 7;
  fork.routes = [{ reward: 'trial', layout: 'gallery', label: 'Trial', detail: '' }];
  const before = structuredClone(fork);
  const next = nextChamber(fork);
  const plan = planChamber(next, 'trial', 'gallery');
  expect(plan).toMatchObject({ boss: false, waves: 4 });
  expect(plan.hazards[0]).toMatchObject({ kind: 'flame', radius: 60 });
  expect(waveSize(next.region, plan)).toBe(5);
  expect(fork).toEqual(before);
  const travel = applyCommand(fork, { type: 'travel', index: 0 }).state;
  expect(travel.room).toEqual(plan);
  expect(travel.enemies).toHaveLength(5);

  for (const [chamber, reward, hp, after] of [
    [5, 'fountain', 40, 63],
    [5, 'fountain', 117, 120],
    [6, 'boon', 40, 56],
    [6, 'boon', 120, 120],
  ] as const) {
    fork.chamber = chamber;
    fork.player.hp = hp;
    fork.routes = [{ reward, label: 'Spring', detail: '' }];
    const room = planChamber(nextChamber(fork), reward);
    expect(entryHealth(fork, room)).toBe(after);
    expect(applyCommand(fork, { type: 'travel', index: 0 }).state.player.hp).toBe(after);
  }
});

test('a future market resets old purchases but still checks available gold and full health', () => {
  const fork = createGame('window-shopping');
  fork.phase = 'route';
  fork.chamber = 2;
  fork.gold = 60;
  fork.purchases = ['heart'];
  fork.routes = [{ reward: 'shop', label: 'Market', detail: '' }];
  expect(purchaseBlocker(fork, 'heart')).toBeNull();
  const shop = applyCommand(fork, { type: 'travel', index: 0 }).state;
  for (const item of ['heal', 'boon'] as const) {
    const rejected = applyCommand(shop, { type: 'buy', item });
    expect(rejected.state).toBe(shop);
    expect(rejected.error).toBe(purchaseBlocker(fork, item));
  }
  const bought = applyCommand(shop, { type: 'buy', item: 'heart' }).state;
  expect(bought.gold).toBe(0);
  expect(purchaseBlocker(bought, 'heart')).toMatch(/Already purchased/);
});

test('safe stops and guardian arenas do not inherit ordinary terrain', () => {
  for (const reward of ['shop', 'fountain', 'boon'] as const) {
    const state = applyCommand(createGame('special-room'), {
      type: 'start',
      weapon: 'sword',
      runes: [],
    }).state;
    state.phase = 'route';
    if (reward === 'boon') state.chamber = 6;
    state.routes = [{ reward, label: 'Next', detail: '' }];
    const next = applyCommand(state, { type: 'travel', index: 0 }).state;
    expect(next.room.layout).toBeUndefined();
    expect(next.room.pillars).toEqual([]);
    expect(next.room.boss).toBe(reward === 'boon');
    expect(next.room.hazards).toHaveLength(reward === 'boon' ? 2 : 0);
  }
});
