import {
  DELTA,
  frontiers,
  opposite,
  placeRoom,
  type Frontier,
  type Rotation,
} from '../../../shared/layout/layout';
import { GUARDIAN, type Chamber } from './content';
import { combatProfile, enemyCount, threatDamage, type State } from './game';

/** Only published terrain and encounter rules. No seed or future enemy positions. */
export function previewPlacement(
  expedition: Pick<State, 'layout' | 'threat' | 'difficulty' | 'rulesVersion'>,
  draft: Frontier,
  definition: Chamber,
  rotation: Rotation,
) {
  const { layout } = expedition;
  const next = placeRoom(layout, definition, draft, rotation);
  const room = next.rooms.at(-1)!;
  const entry = opposite(draft.direction);
  const final = definition.id === GUARDIAN.id;
  const exits = frontiers(next).filter((f) => f.room === room.id);
  const doors = room.doors
    .filter((d) => !final || d === entry)
    .map((direction) => {
      const delta = DELTA[direction];
      const index = layout.rooms.findIndex(
        (r) =>
          r.x === room.x + delta.x &&
          r.y === room.y + delta.y &&
          r.doors.includes(opposite(direction)),
      );
      if (index >= 0) return { direction, kind: 'connected' as const, number: index + 1 };
      if (exits.some((f) => f.direction === direction))
        return { direction, kind: 'frontier' as const };
      return { direction, kind: 'blocked' as const };
    });
  const threat = expedition.threat + definition.danger;
  return {
    tiles: room.tiles,
    doors,
    entry,
    final,
    threat,
    damage: threatDamage(threat),
    enemies: enemyCount(definition, combatProfile(expedition)),
  };
}
