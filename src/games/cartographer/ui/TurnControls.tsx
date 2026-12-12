import { DIRECTIONS } from '../../../shared/layout/layout';
import { ENEMIES } from '../domain/content';
import type { Command, Enemy } from '../domain/game';
import {
  moveObstacle,
  attackObstacle,
  combatForecast,
  type AnnouncedTurn,
  type Forecast,
} from '../domain/forecast';
import './TurnControls.css';

export const arrows = { north: '↑', east: '→', south: '↓', west: '←' };
const attacks = [
  ['strike', 'Strike'],
  ['shove', 'Shove'],
  ['flare', 'Flare'],
] as const;

function LifeAfter({ outcome, life }: { outcome: Forecast; life: number }) {
  return (
    <strong
      className="dc-life-after"
      data-cost={outcome.hpAfter === 0 ? 'fatal' : outcome.hpAfter < life ? 'hurt' : 'safe'}
    >
      {outcome.hpAfter === 0 ? 'Fatal' : outcome.won ? 'Victory' : `You → ${outcome.hpAfter} life`}
    </strong>
  );
}

export function TurnControls({
  turn,
  selected,
  busy,
  send,
}: {
  turn: AnnouncedTurn;
  selected: Enemy | undefined;
  busy: boolean;
  send: (command: Command) => void;
}) {
  const { player, combat } = turn;
  const fighting = selected && !busy;
  const brace = { type: 'brace' } as const;
  const afterBrace = fighting ? combatForecast(turn, brace) : null;
  return (
    <div
      className="dc-controls"
      data-fighting={!!fighting}
      role="group"
      aria-label={fighting ? 'Combat choices' : 'Room controls'}
    >
      {fighting && (
        <div className="dc-turn-summary" aria-live="polite" aria-atomic="true">
          <span>
            Target{' '}
            <strong>
              {ENEMIES[selected.kind].name} · {selected.hp} life
            </strong>
          </span>
          <span>
            You{' '}
            <strong>
              {player.hp} life · {player.focus} focus
            </strong>
          </span>
        </div>
      )}
      <div className="dc-actions">
        {attacks.map(([type, label]) => {
          const command = selected ? { type, target: selected.id } : null;
          const blocked = selected ? attackObstacle(turn, type, selected) : null;
          const outcome = command && !blocked && !busy ? combatForecast(turn, command) : null;
          const base =
            type === 'strike'
              ? `${player.attack} damage`
              : type === 'shove'
                ? 'push + interrupt'
                : '4 damage · 1 focus';
          let effect = blocked ?? base;
          if (outcome) {
            effect = outcome.kills
              ? outcome.clearedRoom
                ? 'Clear room'
                : 'Defeat target'
              : `${outcome.damageDealt} damage`;
            if (type === 'flare') effect += ' · 1 focus';
            if (type === 'shove' && !outcome.kills) effect += ' · interrupt';
          }
          return (
            <button key={type} disabled={!outcome} onClick={() => command && send(command)}>
              {label}
              <small>{effect}</small>
              {outcome && <LifeAfter outcome={outcome} life={player.hp} />}
            </button>
          );
        })}
        <button disabled={busy} onClick={() => send(brace)}>
          Brace / wait <small>block {combat.brace} per hit</small>
          {afterBrace && <LifeAfter outcome={afterBrace} life={player.hp} />}
        </button>
      </div>
      <div className="dc-dpad">
        {DIRECTIONS.map((direction) => {
          const command = { type: 'move', direction } as const;
          const blocked = moveObstacle(turn, direction);
          const outcome = fighting && !blocked ? combatForecast(turn, command) : null;
          const detail = blocked ?? (outcome ? `${outcome.hpAfter} life left` : undefined);
          return (
            <button
              key={direction}
              className={direction}
              aria-label={`Move ${direction}`}
              aria-description={detail}
              title={detail}
              disabled={busy || !!blocked}
              onClick={() => send(command)}
            >
              {arrows[direction]}
              {fighting && (
                <small data-hurt={outcome && outcome.hpAfter < player.hp}>
                  {blocked ?? (outcome?.hpAfter === 0 ? 'Fatal' : `♥ ${outcome?.hpAfter}`)}
                </small>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
