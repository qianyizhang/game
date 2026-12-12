import { applyCommand, stats } from '../domain/game';
import { skillDamage } from '../domain/stats';
import type { Command, Content, Item, State } from '../domain/types';

type ItemAction = Extract<Command, { uid: number }>;
export type GearLocation = 'bag' | 'gear' | 'stash';

/** Only try deterministic inventory commands on disposable states. No clock or journal. */
export function inspectGear(state: State, content: Content, item: Item, location: GearLocation) {
  const town = state.location === 'town';
  const equipped = location === 'gear';
  const action = (type: ItemAction['type'], from = state) => {
    const command = { type, uid: item.uid };
    const result = applyCommand(from, command, content);
    return { command, error: result.error, state: result.state };
  };
  const primary = equipped
    ? town
      ? action('socket')
      : null
    : action(location === 'stash' ? 'withdraw' : 'equip');
  const swap =
    primary?.command.type === 'withdraw' && !primary.error
      ? action('equip', primary.state)
      : primary;
  const transfer = location === 'bag' ? action(town ? 'stash' : 'drop') : null;
  const hero = content.heroes.find((h) => h.id === state.hero)!;
  const before = stats(state, content);
  const after = swap && !swap.error ? stats(swap.state, content) : null;
  const skills = [];
  if (after && after.spell !== before.spell) {
    for (const skill of content.skills) {
      const rank = state.player.skills[skill.id];
      if (!rank || !hero.skills.includes(skill.id)) continue;
      const damage = (spell: number) =>
        skillDamage(skill, rank, state.player.attributes.strength, spell);
      const current = damage(before.spell);
      const next = damage(after.spell);
      if (current !== next) skills.push({ id: skill.id, name: skill.name, current, next });
    }
  }
  return {
    primary: primary && { command: primary.command, error: primary.error },
    transfer: transfer && { command: transfer.command, error: transfer.error },
    equipped: state.player.equipment[item.slot],
    error: swap?.error ?? null,
    before,
    after,
    skills,
    melee: hero.attack === 'melee',
  };
}
