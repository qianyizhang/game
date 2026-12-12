import { expect, it } from 'vitest';
import { placeRoom, frontiers, renderLayout, threshold } from '../../../shared/layout/layout';
import { chamber, ENTRANCE } from './content';
import { previewPlacement } from './draft';
import { dispatch, exportSession, importSession, newSession } from '../application/session';
import { activeRoom, applyCommand, combatProfile, createGame, type Enemy } from './game';
import { combatForecast } from './forecast';

it('rejects actions atomically and restores drafts and accepted decisions exactly', () => {
  let session = newSession('journal');
  const original = structuredClone(session);
  expect(dispatch(session, { type: 'strike', target: 999 }).session).toBe(session);
  expect(session).toEqual(original);
  for (let n = 0; n < 3; n++)
    session = dispatch(session, { type: 'move', direction: 'north' }).session;
  session = dispatch(session, { type: 'explore', direction: 'north' }).session;
  expect(session.state.offers).toHaveLength(3);
  expect(importSession(exportSession(session))).toEqual(session);
  const corrupt = JSON.parse(exportSession(session)) as { commands: unknown[] };
  corrupt.commands.push({ type: 'draft', offer: 999, rotation: 0 });
  expect(() => importSession(JSON.stringify(corrupt))).toThrow();
  expect(() => importSession(exportSession(session).replace('rooms-1', 'rooms-future'))).toThrow(
    'Unsupported',
  );
});

// A corner loop lets the same offer face a wall, a new frontier or a cleared room.
it('previews the doors that actually connect and the cost of crossing eight threat', () => {
  const state = createGame('loop');
  for (const [x, y] of [
    [2, 1],
    [1, 1],
    [1, 0],
  ])
    state.layout = placeRoom(state.layout, ENTRANCE, { x, y });
  state.cleared = state.layout.rooms.map((room) => room.id);
  Object.assign(state.player, threshold(state.layout.rooms[1], 'north'));
  state.threat = 6;
  const draft = applyCommand(state, { type: 'explore', direction: 'north' }).state;
  draft.offers = ['vault', 'shrine'];
  const original = structuredClone(draft);
  const blocked = previewPlacement(draft, draft.draft!, chamber('vault'), 1);
  expect(blocked.doors).toContainEqual({ direction: 'north', kind: 'blocked' });
  const loop = previewPlacement(draft, draft.draft!, chamber('vault'), 2);
  expect(loop.doors).toEqual([
    { direction: 'south', kind: 'connected', number: 2 },
    { direction: 'west', kind: 'connected', number: 4 },
    { direction: 'east', kind: 'frontier' },
  ]);
  expect(loop).toMatchObject({ threat: 8, damage: 1, enemies: 5 });
  expect(previewPlacement(draft, draft.draft!, chamber('shrine'), 0)).toMatchObject({
    threat: 7,
    damage: 0,
    enemies: 4,
  });
  expect(draft).toEqual(original);
  const placed = applyCommand(draft, { type: 'draft', offer: 0, rotation: 2 }).state;
  expect(placed.threat).toBe(loop.threat);
  expect(placed.enemies).toHaveLength(loop.enemies);
  expect(
    frontiers(placed.layout)
      .filter((f) => f.room === '2,0')
      .map((f) => f.direction),
  ).toEqual(['east']);
  expect(renderLayout(placed.layout)[4].slice(17, 19)).toBe('..');
});

// Controlled intentions isolate attack timing; a winning policy could avoid this ordering defect.
it('resolves marked cells without retargeting, cancels a shoved attack, and ends a lethal run', () => {
  const state = createGame('intent');
  const p = state.player;
  const enemy: Enemy = {
    id: 1,
    room: state.layout.rooms[0].id,
    kind: 'keeper',
    hp: 6,
    x: p.x + 1,
    y: p.y,
    intent: { kind: 'attack', cells: [{ x: p.x, y: p.y }], damage: 4 },
  };
  state.enemies = [enemy];
  state.cleared = [];
  const moved = applyCommand(state, { type: 'move', direction: 'north' }).state;
  expect(moved.player.hp).toBe(36);
  const shoved = applyCommand(state, { type: 'shove', target: 1 }).state;
  expect(shoved.player.hp).toBe(36);
  expect(shoved.enemies[0].hp).toBe(4);
  expect(shoved.enemies[0].x).toBe(enemy.x + 1);
  expect(applyCommand(state, { type: 'brace' }).state.player.hp).toBe(34);
  state.player.hp = 1;
  const lost = applyCommand(state, { type: 'brace' }).state;
  expect(lost.status).toBe('lost');
  expect(applyCommand(lost, { type: 'move', direction: 'north' }).state).toBe(lost);
});

it('keeps a shoved guardian inside the sealed room at an already connected doorway', () => {
  const state = createGame('sealed-door');
  state.layout = placeRoom(state.layout, ENTRANCE, { x: 1, y: 2 });
  state.player.x = 19;
  state.player.y = 22;
  state.enemies = [
    {
      id: 1,
      kind: 'keeper',
      hp: 6,
      room: '2,2',
      x: 18,
      y: 22,
      intent: { kind: 'attack', cells: [{ x: 19, y: 22 }], damage: 3 },
    },
  ];
  const result = applyCommand(state, { type: 'shove', target: 1 });
  expect(result.error).toBeNull();
  expect(result.state.enemies[0].x).toBe(18);
  expect(result.state.enemies[0].hp).toBe(2);
  expect(result.state.player.hp).toBe(36);
});

// The one remaining guardian stands beside a flooded bed. Shove clears the room before it can hit.
it('forecasts lethal hits and capped healing without moving pieces or spending focus', () => {
  const state = createGame('garden-edge');
  state.layout = placeRoom(state.layout, chamber('garden'), { x: 2, y: 3 });
  Object.assign(state.player, { x: 22, y: 28, hp: 34, focus: 1 });
  const room = activeRoom(state);
  state.enemies = [
    {
      id: 1,
      kind: 'keeper',
      room: room.id,
      x: 21,
      y: 28,
      hp: 6,
      intent: { kind: 'attack', cells: [{ x: 22, y: 28 }], damage: 4 },
    },
  ];
  const turn = {
    player: state.player,
    combat: combatProfile(state),
    room,
    tiles: renderLayout(state.layout),
    enemies: state.enemies,
    cleared: state.cleared,
    relics: state.relics,
  };
  const before = structuredClone(state);
  const shove = { type: 'shove', target: 1 } as const;
  expect(combatForecast(turn, { type: 'flare', target: 1 })).toMatchObject({
    damageDealt: 4,
    hpAfter: 30,
    focusAfter: 0,
  });
  expect(combatForecast(turn, { type: 'move', direction: 'west' })).toBeNull();
  expect(combatForecast(turn, { type: 'strike', target: 99 })).toBeNull();
  expect(combatForecast(turn, shove)).toMatchObject({
    damageDealt: 6,
    hpAfter: 36,
    focusAfter: 3,
    clearedRoom: true,
    kills: 1,
  });
  expect(state).toEqual(before);
  const after = applyCommand(state, shove);
  expect(after.error).toBeNull();
  expect(after.state.player).toMatchObject({ hp: 36, focus: 3 });
  state.player.hp = 1;
  state.player.focus = 0;
  expect(combatForecast(turn, { type: 'flare', target: 1 })).toBeNull();
  expect(combatForecast(turn, { type: 'brace' })).toMatchObject({ hpAfter: 0, clearedRoom: false });
  expect(applyCommand(state, { type: 'brace' }).state.status).toBe('lost');
});
