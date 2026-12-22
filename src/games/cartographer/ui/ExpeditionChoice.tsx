import { useEffect, useRef, useState } from 'react';
import {
  DELTA,
  opposite,
  ROOM_SIZE,
  type Direction,
  type Rotation,
} from '../../../shared/layout/layout';
import { chamber, RELICS, ROOM_LIMIT } from '../domain/content';
import { previewPlacement } from '../domain/draft';
import {
  chamberDescription,
  combatProfile,
  draftRotations,
  threatDamage,
  type Command,
  type State,
} from '../domain/game';

const arrows: Record<Direction, string> = { north: '↑', east: '→', south: '↓', west: '←' };
function RoomPreview({
  preview,
  name,
  rotation,
}: {
  preview: ReturnType<typeof previewPlacement>;
  name: string;
  rotation: Rotation;
}) {
  const middle = Math.floor(ROOM_SIZE / 2);
  const routes = preview.doors.filter((d) => d.kind === 'frontier').map((d) => d.direction);
  const links = preview.doors.filter(
    (d) => d.kind === 'connected' && d.direction !== preview.entry,
  );
  const blocked = preview.doors.filter((d) => d.kind === 'blocked').map((d) => d.direction);
  return (
    <div className="dc-plan">
      <div className="dc-mini" role="img" aria-label={`${name} preview, ${rotation * 90} degrees`}>
        {preview.tiles.flatMap((row, y) =>
          [...row].map((tile, x) => {
            const door = preview.doors.find(
              ({ direction }) =>
                x === middle * (1 + DELTA[direction].x) && y === middle * (1 + DELTA[direction].y),
            );
            return (
              <span
                key={`${x},${y}`}
                className={
                  door ? door.kind : tile === '#' ? 'wall' : tile === '~' ? 'water' : 'floor'
                }
              >
                {door?.kind === 'connected'
                  ? door.number
                  : door?.kind === 'blocked'
                    ? '×'
                    : door
                      ? arrows[door.direction]
                      : ''}
              </span>
            );
          }),
        )}
      </div>
      <div className="dc-routes" aria-live="polite" aria-atomic="true">
        <strong>
          {preview.final
            ? 'Final chamber'
            : routes.length
              ? `Explore ${routes.join(' · ')}`
              : 'Backtrack to explore'}
        </strong>
        {links.map((link) => (
          <span key={link.direction}>
            Room {link.number} to the {link.direction}
          </span>
        ))}
        {blocked.length > 0 && <span>Blocked {blocked.join(' · ')}</span>}
      </div>
    </div>
  );
}

/** Preview rotation is presentation state; only a placed room enters the replay. */
export function ExpeditionChoice({
  state: s,
  send,
}: {
  state: State;
  send: (command: Command) => void;
}) {
  const decision = useRef<HTMLElement>(null);
  const draft = s.draft;
  const lastRoom = s.layout.rooms.length + 1 === ROOM_LIMIT;
  const [rotations, setRotations] = useState<Record<string, Rotation>>({});
  useEffect(() => {
    decision.current?.focus({ preventScroll: true });
    decision.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [draft]);
  return (
    <>
      {draft && (
        <section ref={decision} tabIndex={-1} className="dc-draft" aria-label="Room draft">
          <div className="dc-section-heading">
            <div>
              <p className="dc-eyebrow">
                ROOM {s.layout.rooms.length + 1} OF {ROOM_LIMIT} · BEYOND THE{' '}
                {draft.direction.toUpperCase()} DOOR
              </p>
              <h2>{lastRoom ? 'Face the Unwritten King.' : 'Choose what comes next.'}</h2>
            </div>
            <button onClick={() => send({ type: 'cancel-draft' })}>Back to the room</button>
          </div>
          <p className="dc-draft-key">
            Enter from the {opposite(draft.direction)}.{' '}
            {lastRoom
              ? 'Rotate the terrain before the final fight.'
              : 'Rotate to change the route. Arrows lead to new rooms, numbers to old ones. × marks a blocked door.'}
          </p>
          <div className="dc-offers">
            {s.offers.map((id, index) => {
              const definition = chamber(id),
                allowed = draftRotations(s, index),
                rotation = allowed.includes(rotations[id]) ? rotations[id] : allowed[0];
              const preview = previewPlacement(s, draft, definition, rotation);
              return (
                <article key={id}>
                  <RoomPreview name={definition.name} preview={preview} rotation={rotation} />
                  <h3>{definition.name}</h3>
                  <p>{chamberDescription(id, combatProfile(s))}</p>
                  <div className="dc-pressure">
                    <span>
                      {preview.enemies} {preview.enemies === 1 ? 'enemy' : 'enemies'}
                    </span>
                    <span>
                      Threat {s.threat} → {preview.threat}
                    </span>
                    {preview.damage > 0 && (
                      <strong>
                        {threatDamage(s.threat) ? '+1 enemy damage' : '+1 enemy damage from here'}
                      </strong>
                    )}
                  </div>
                  <div className="dc-offer-actions">
                    <button
                      disabled={allowed.length === 1}
                      aria-label={`Rotate ${definition.name}`}
                      onClick={() =>
                        setRotations({
                          ...rotations,
                          [id]: allowed[(allowed.indexOf(rotation) + 1) % allowed.length],
                        })
                      }
                    >
                      ↻ {rotation * 90}°
                    </button>
                    <button
                      className="dc-primary"
                      onClick={() => send({ type: 'draft', offer: index, rotation })}
                    >
                      Place {definition.name}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
      {s.relicOffers.length > 0 && (
        <section ref={decision} tabIndex={-1} className="dc-draft" aria-label="Relic choice">
          <p className="dc-eyebrow">A TOOL FOR THE ROAD AHEAD</p>
          <h2>Keep one relic.</h2>
          <div className="dc-offers">
            {s.relicOffers.map((id) => {
              const r = RELICS.find((r) => r.id === id)!;
              return (
                <article key={id}>
                  <h3>{r.name}</h3>
                  <p>{r.text}</p>
                  <button className="dc-primary" onClick={() => send({ type: 'relic', id })}>
                    Take {r.name}
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
