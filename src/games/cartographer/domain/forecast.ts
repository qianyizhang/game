import {
  DELTA,
  ROOM_SIZE,
  sameCell,
  threshold,
  type Cell,
  type Direction,
  type PlacedRoom,
} from '../../../shared/layout/layout';
import { chamber, type RelicId } from './content';
import {
  distance,
  clearLine,
  incomingHit,
  type CombatProfile,
  type Command,
  type Enemy,
  type State,
} from './game';

/** Visible terrain, current resources and announced enemy intentions only. */
export interface AnnouncedTurn {
  player: State['player'];
  combat: CombatProfile;
  tiles: string[];
  room: PlacedRoom;
  enemies: Enemy[];
  cleared: string[];
  relics: RelicId[];
}

export interface Forecast {
  command: Command;
  hpAfter: number;
  damageDealt: number;
  kills: number;
  focusAfter: number;
  clearedRoom: boolean;
  won: boolean;
  playerAfter: Cell;
  enemiesAfter: { id: number; x: number; y: number; hp: number }[];
}

export function moveObstacle(input: AnnouncedTurn, direction: Direction): string | null {
  const to = { x: input.player.x + DELTA[direction].x, y: input.player.y + DELTA[direction].y };
  const tile = input.tiles[to.y]?.[to.x];
  if (tile === '~' && !input.relics.includes('boots')) return 'Water';
  if (tile !== '.' && tile !== '~') return 'Wall';
  if (input.enemies.some((e) => sameCell(e, to))) return 'Enemy';
  if (
    input.enemies.length &&
    (Math.floor(to.x / ROOM_SIZE) !== input.room.x || Math.floor(to.y / ROOM_SIZE) !== input.room.y)
  )
    return 'Sealed';
  return null;
}

export function attackObstacle(
  input: AnnouncedTurn,
  action: Extract<Command, { target: number }>['type'],
  enemy: Cell,
): string | null {
  const player = input.player;
  if (action !== 'flare') return distance(player, enemy) === 1 ? null : 'Move next to target';
  if (!player.focus) return 'Need 1 focus';
  if (distance(player, enemy) > 5) return 'Range is 5 tiles';
  if (player.x !== enemy.x && player.y !== enemy.y) return 'Align row or column';
  return clearLine(input.tiles, player, enemy) ? null : 'Wall in the way';
}

/** Resolve one legal action from the public menu, without generating offers, relics or enemies. */
export function combatForecast(input: AnnouncedTurn, command: Command): Forecast | null {
  if (!['move', 'strike', 'shove', 'flare', 'brace'].includes(command.type)) return null;
  const player = { ...input.player };
  const foes = structuredClone(input.enemies);
  const aliveBefore = foes.length;
  const has = (id: RelicId) => input.relics.includes(id);
  let damageDealt = 0;
  if (command.type === 'move') {
    if (moveObstacle(input, command.direction)) return null;
    player.x += DELTA[command.direction].x;
    player.y += DELTA[command.direction].y;
  } else if ('target' in command) {
    const enemy = foes.find((e) => e.id === command.target);
    if (!enemy || attackObstacle(input, command.type, enemy)) return null;
    const oldHp = enemy.hp;
    if (command.type === 'flare') {
      player.focus--;
      enemy.hp -= 4;
    } else if (command.type === 'strike')
      enemy.hp -=
        player.attack +
        (has('compass') && input.room.doors.some((d) => sameCell(player, threshold(input.room, d)))
          ? 2
          : 0);
    else {
      enemy.hp -= 2 + (has('chisel') ? 2 : 0);
      const to = {
        x: enemy.x + Math.sign(enemy.x - player.x),
        y: enemy.y + Math.sign(enemy.y - player.y),
      };
      const tile = input.tiles[to.y]?.[to.x];
      if (tile === '~') enemy.hp -= 4;
      else if (
        Math.floor(to.x / ROOM_SIZE) !== input.room.x ||
        Math.floor(to.y / ROOM_SIZE) !== input.room.y ||
        tile !== '.' ||
        foes.some((e) => e.id !== enemy.id && e.hp > 0 && sameCell(e, to))
      )
        enemy.hp -= 2;
      else Object.assign(enemy, to);
      enemy.intent = { kind: 'wait', cells: [], damage: 0 };
    }
    damageDealt = oldHp - Math.max(0, enemy.hp);
  }
  for (const enemy of foes.filter((e) => e.hp > 0)) {
    if (enemy.intent.kind === 'attack' && enemy.intent.cells.some((cell) => sameCell(cell, player)))
      player.hp = Math.max(
        0,
        player.hp -
          incomingHit(
            enemy.intent.damage,
            has('shell'),
            command.type === 'brace' ? input.combat.brace : 0,
          ),
      );
    else if (enemy.intent.kind === 'move') {
      const to = enemy.intent.cells[0];
      if (
        to &&
        !sameCell(to, player) &&
        !foes.some((other) => other.id !== enemy.id && other.hp > 0 && sameCell(other, to))
      )
        Object.assign(enemy, to);
    }
  }
  const remaining = foes.filter((e) => e.hp > 0);
  const clearedRoom = player.hp > 0 && !remaining.length && !input.cleared.includes(input.room.id);
  if (clearedRoom) {
    player.focus = 3;
    if (chamber(input.room.template).reward === 'heal')
      player.hp = Math.min(player.maxHp, player.hp + input.combat.healing);
  }
  return {
    command,
    hpAfter: player.hp,
    damageDealt,
    kills: aliveBefore - remaining.length,
    focusAfter: player.focus,
    clearedRoom,
    won: clearedRoom && input.room.template === 'guardian',
    playerAfter: { x: player.x, y: player.y },
    enemiesAfter: foes.map(({ id, x, y, hp }) => ({ id, x, y, hp })),
  };
}
