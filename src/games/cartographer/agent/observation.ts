import {
  DIRECTIONS,
  frontiers,
  opposite,
  placeRoom,
  renderLayout,
  sameCell,
  threshold,
  type Frontier,
  type Layout,
  type Rotation,
} from '../../../shared/layout/layout';
import {
  CHAMBERS,
  ENTRANCE,
  GUARDIAN,
  RELICS,
  ENEMIES,
  ROOM_LIMIT,
  chamber,
  type RelicId,
} from '../domain/content';
import {
  chamberDescription,
  combatProfile,
  activeRoom,
  type Command,
  type State,
} from '../domain/game';

import {
  attackObstacle,
  moveObstacle,
  combatForecast,
  type AnnouncedTurn,
  type Forecast,
} from '../domain/forecast';
export { combatForecast, type Forecast };
export type PolicyCommand = Command;
export interface Aliases {
  ids: Record<string, number>;
  next: number;
}
export const emptyAliases = (): Aliases => ({ ids: {}, next: 1 });
export interface Observation extends AnnouncedTurn {
  schema: 'cartographer-observation-2';
  phase: 'field' | 'draft' | 'relic' | 'ended';
  status: State['status'];
  layout: Layout;
  relicOffers: RelicId[];
  draft: Frontier | null;
  offers: string[];
  threat: number;
  turn: number;
  frontiers: (Frontier & { buildable: boolean })[];
  definitions: {
    chambers: typeof CHAMBERS;
    entrance: typeof ENTRANCE;
    guardian: typeof GUARDIAN;
    relics: typeof RELICS;
    enemies: typeof ENEMIES;
  };
  actions: PolicyCommand[];
  forecasts: Forecast[];
}
/** Compatibility of an already public template and placed geometry, with no seeded offer stream. */
export function publicDraftRotations(layout: Layout, draft: Frontier, id: string): Rotation[] {
  return ([0, 1, 2, 3] as Rotation[]).filter((rotation) => {
    try {
      const next = placeRoom(layout, chamber(id), draft, rotation);
      return (
        next.rooms.at(-1)!.doors.includes(opposite(draft.direction)) &&
        (next.rooms.length === ROOM_LIMIT || frontiers(next).length > 0)
      );
    } catch {
      return false;
    }
  });
}
export function observe(state: State, aliases: Aliases): Observation {
  const room = activeRoom(state);
  const enemies = state.enemies
    .filter((e) => e.hp > 0 && e.room === room.id)
    .map((e) => ({
      ...structuredClone(e),
      id: aliases.ids[String(e.id)] ?? (aliases.ids[String(e.id)] = aliases.next++),
    }));
  const phase: Observation['phase'] =
    state.status !== 'playing'
      ? 'ended'
      : state.relicOffers.length
        ? 'relic'
        : state.draft
          ? 'draft'
          : 'field';
  const layout = structuredClone(state.layout);
  const input: Observation = {
    schema: 'cartographer-observation-2',
    phase,
    status: state.status,
    player: { ...state.player },
    combat: { ...combatProfile(state) },
    layout,
    tiles: renderLayout(layout),
    room: structuredClone(room),
    enemies,
    cleared: [...state.cleared],
    relics: [...state.relics],
    relicOffers: phase === 'relic' ? [...state.relicOffers] : [],
    draft: phase === 'draft' ? structuredClone(state.draft) : null,
    offers: phase === 'draft' ? [...state.offers] : [],
    threat: state.threat,
    turn: state.turn,
    frontiers: frontiers(layout).map((f) => ({
      ...f,
      buildable: (layout.rooms.length === ROOM_LIMIT - 1 ? [GUARDIAN] : CHAMBERS).some(
        (c) => publicDraftRotations(layout, f, c.id).length > 0,
      ),
    })),
    definitions: structuredClone({
      chambers: CHAMBERS,
      entrance: ENTRANCE,
      guardian: GUARDIAN,
      relics: RELICS,
      enemies: ENEMIES,
    }),
    actions: [],
    forecasts: [],
  };
  input.definitions.chambers.forEach((definition) => {
    definition.description = chamberDescription(definition.id, input.combat);
  });
  const actions = input.actions;
  if (phase === 'ended') return input;
  if (phase === 'relic') {
    for (const id of input.relicOffers) actions.push({ type: 'relic', id });
    return input;
  }
  if (phase === 'draft') {
    actions.push({ type: 'cancel-draft' });
    input.offers.forEach((id, offer) => {
      for (const rotation of publicDraftRotations(layout, input.draft!, id))
        actions.push({ type: 'draft', offer, rotation });
    });
    return input;
  }
  for (const direction of DIRECTIONS) {
    if (!moveObstacle(input, direction)) actions.push({ type: 'move', direction });
  }
  for (const enemy of enemies) {
    for (const type of ['strike', 'shove', 'flare'] as const) {
      if (!attackObstacle(input, type, enemy)) actions.push({ type, target: enemy.id });
    }
  }
  actions.push({ type: 'brace' });
  if (!enemies.length)
    for (const f of input.frontiers)
      if (f.room === room.id && f.buildable && sameCell(input.player, threshold(room, f.direction)))
        actions.push({ type: 'explore', direction: f.direction });
  input.forecasts = actions.flatMap((command) => {
    const forecast = combatForecast(input, command);
    return forecast ? [forecast] : [];
  });
  return input;
}
