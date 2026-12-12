import { it, expect } from 'vitest';
import { newSession, dispatch } from './session';
import { inspectGear } from './gear';

// The outgoing axe needs a 2×3 rectangle. Removing the wand only frees two cells.
it('explains a blocked swap without consuming gear or advancing the journey', () => {
  const bought = dispatch(newSession('GLASS-HOUSE', 'barbarian', undefined, true), {
    type: 'buy',
    kind: 'gear',
  }).session;
  const { state, replay } = bought;
  const wand = state.player.inventory[0];
  expect(wand.name).toBe('Worn Bone wand');
  const charm = state.player.equipment.charm!;
  for (let cell = 0; cell < 32; cell++) {
    if (cell === wand.cell || cell === wand.cell + 8) continue;
    state.player.inventory.push({ ...charm, cell, uid: state.nextUid++ });
  }
  const original = structuredClone(bought);
  const preview = inspectGear(state, replay.content, wand, 'bag');
  expect(preview.error).toBe('No room for your old equipment.');
  expect(preview.after).toBeNull();
  expect(preview.transfer?.error).toBeNull();
  expect(dispatch(bought, preview.primary!.command).error).toBe(preview.error);
  expect(bought).toEqual(original);
});

it('previews only the uncapped portion of rune resistance and leaves the rune untouched', () => {
  const { state, replay } = newSession('limit', 'sorceress', undefined, true);
  const item = state.player.equipment.charm!;
  item.resist = 43;
  const preview = inspectGear(state, replay.content, item, 'gear');
  expect(preview.before.resist).toBe(63);
  expect(preview.after?.resist).toBe(65);
  expect(state.player.runes).toBe(20);
  expect(item.runes).toBe(0);
});
