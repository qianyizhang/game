import { useLayoutEffect, useRef, useState } from 'react';
import { inspectGear, type GearLocation } from '../application/gear';
import type { Command, Content, Item, State } from '../domain/types';

interface Props {
  state: State;
  content: Content;
  send: (command: Command) => void;
}
function itemSummary(item: Item): string {
  return [
    item.damage ? `${item.damage} damage` : null,
    item.armor ? `${item.armor} armor` : null,
    item.vitality ? `+${item.vitality} vitality` : null,
    item.energy ? `+${item.energy} energy` : null,
    item.resist ? `+${item.resist}% resist` : null,
    item.leech ? `${item.leech}% melee leech` : null,
    item.requiredStrength ? `Requires ${item.requiredStrength} strength` : null,
    `${item.runes}/${item.sockets} sockets`,
  ]
    .filter(Boolean)
    .join(' · ');
}
type Preview = ReturnType<typeof inspectGear>;
const rows = [
  ['damage', 'Basic damage', ''],
  ['armor', 'Armor', ''],
  ['maxHp', 'Max life', ''],
  ['maxMana', 'Max mana', ''],
  ['resist', 'Resistance', '%'],
  ['leech', 'Melee leech', '%'],
] as const;

function StatChanges({ before, after, melee, skills }: Preview) {
  if (!after) return null;
  const changes = [
    ...rows
      .filter(([key]) => before[key] !== after[key] && (key !== 'leech' || melee))
      .map(([key, name, unit]) => ({ key, name, unit, current: before[key], next: after[key] })),
    ...skills.map(({ id, name, current, next }) => ({
      key: 'skill-' + id,
      name: name + ' damage',
      unit: '',
      current,
      next,
    })),
  ];
  if (!changes.length) return <p>No change to hero stats.</p>;
  return (
    <table aria-label="Hero stat changes">
      {changes.some(({ key }) => key === 'damage' || key.startsWith('skill-')) && (
        <caption>Damage before enemy resistance.</caption>
      )}
      <thead>
        <tr>
          <th>Hero stats</th>
          <th>Now</th>
          <th>After</th>
          <th>Change</th>
        </tr>
      </thead>
      <tbody>
        {changes.map(({ key, name, unit, current, next }) => {
          const difference = next - current;
          return (
            <tr key={key}>
              <th scope="row">{name}</th>
              <td>
                {current}
                {unit}
              </td>
              <td>
                {next}
                {unit}
              </td>
              <td className={difference > 0 ? 'gain' : 'loss'}>
                {difference > 0 ? '+' : ''}
                {difference}
                {unit}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const locations = { bag: 'Backpack', gear: 'Equipped', stash: 'Personal stash' };
function GearDetail({
  state,
  content,
  send,
  item,
  location,
}: Props & { item: Item; location: GearLocation }) {
  const preview = inspectGear(state, content, item, location);
  const { primary, transfer, equipped } = preview;
  const worn = location === 'gear';
  const town = state.location === 'town';
  return (
    <>
      <small>
        {locations[location]} · {item.rarity} {item.slot} · {item.width}×{item.height}
      </small>
      <h3 className={item.rarity}>{item.name}</h3>
      <p>{itemSummary(item)}</p>
      {!worn && (
        <p className="ew-replaces">
          {location === 'stash' ? 'If equipped after withdrawal · ' : ''}
          {equipped ? `Replaces ${equipped.name}` : `Empty ${item.slot} slot`}
        </p>
      )}
      {worn && !preview.error && (
        <p className="ew-replaces">
          {town ? 'Preview with one more ember rune' : 'Return to the refuge to add a rune.'}
        </p>
      )}
      <StatChanges {...preview} />
      {preview.error && (
        <p className="ew-denied">
          {location === 'stash' && !primary?.error ? 'After withdrawal · ' : ''}
          {preview.error}
        </p>
      )}
      <div className="ew-gear-actions">
        {primary && (
          <button
            className="ew-primary"
            disabled={!!primary.error}
            onClick={() => send(primary.command)}
          >
            {worn ? 'Socket ember rune' : location === 'stash' ? 'Withdraw' : 'Equip'}
          </button>
        )}
        {transfer && (
          <button disabled={!!transfer.error} onClick={() => send(transfer.command)}>
            {town ? 'Stash' : 'Drop'}
          </button>
        )}
        {location === 'bag' && town && (
          <button
            disabled={state.status !== 'playing'}
            onClick={() => send({ type: 'sell', uid: item.uid })}
          >
            Sell · {item.value}g
          </button>
        )}
      </div>
      {transfer?.error && <p className="ew-denied">{transfer.error}</p>}
    </>
  );
}

export function InventoryPanel(props: Props) {
  const { state } = props;
  const p = state.player;
  const gear = Object.values(p.equipment);
  const [uid, setUid] = useState(() => p.inventory[0]?.uid ?? gear[0]?.uid);
  const panel = useRef<HTMLElement>(null);
  const inBag = p.inventory.find((i) => i.uid === uid);
  const worn = gear.find((i) => i.uid === uid);
  const selection =
    inBag ?? worn ?? (state.location === 'town' ? p.stash.find((i) => i.uid === uid) : undefined);
  const location = inBag ? 'bag' : worn ? 'gear' : 'stash';
  useLayoutEffect(() => {
    if (document.activeElement === panel.current)
      panel.current?.scrollIntoView({ block: 'nearest' });
  }, [uid, location]);
  const inspect = (item: Item) => ({
    'aria-label': `Inspect ${item.name}, ${item.rarity} ${item.slot}`,
    'aria-pressed': item.uid === uid,
    title: item.name + ' · ' + itemSummary(item),
    className: item.rarity,
    onClick: () => {
      setUid(item.uid);
      panel.current?.focus({ preventScroll: true });
      if (item.uid === uid) panel.current?.scrollIntoView({ block: 'nearest' });
    },
  });
  const list = (items: Item[]) => (
    <div className="ew-gear-list">
      {items.map((item) => (
        <button key={item.uid} {...inspect(item)}>
          <small>{item.slot}</small>
          <strong>{item.name}</strong>
          <small>
            {item.runes}/{item.sockets} sockets
          </small>
        </button>
      ))}
    </div>
  );
  return (
    <>
      <div className="ew-supplies">
        <span>{p.gold.toLocaleString('en-US')} gold</span>
        <span>{p.runes} ember runes</span>
        <span>{p.attributes.strength} strength</span>
      </div>
      <div className="ew-inventory">
        <div className="ew-pack">
          <h3>
            Backpack <small>8 × 4</small>
          </h3>
          <div className="ew-bag" role="group" aria-label="8 by 4 backpack">
            {Array.from({ length: 32 }, (_, cell) => (
              <span
                key={cell}
                style={{ gridColumn: (cell % 8) + 1, gridRow: Math.floor(cell / 8) + 1 }}
              />
            ))}
            {p.inventory.map((item) => (
              <button
                key={item.uid}
                {...inspect(item)}
                style={{
                  gridColumn: `${(item.cell % 8) + 1} / span ${item.width}`,
                  gridRow: `${Math.floor(item.cell / 8) + 1} / span ${item.height}`,
                }}
              >
                {item.slot === 'weapon' ? '⚔' : item.slot === 'armor' ? '◇' : '✧'}
                {item.height > 1 && <small>{item.name}</small>}
              </button>
            ))}
          </div>
          <p>
            {p.inventory.length
              ? 'Select an item to compare it with your gear.'
              : 'Walk over dropped loot to collect it.'}
          </p>
        </div>
        <section
          className="ew-compare"
          aria-label="Item inspection"
          aria-live="polite"
          tabIndex={-1}
          ref={panel}
        >
          {selection ? (
            <GearDetail
              {...props}
              send={(command) => {
                panel.current?.focus({ preventScroll: true });
                props.send(command);
              }}
              key={`${selection.uid}-${location}`}
              item={selection}
              location={location}
            />
          ) : (
            <p>Select an item to inspect it.</p>
          )}
        </section>
        <div className="ew-storage">
          <h3>Equipped</h3>
          {list(gear)}
          {state.location === 'town' ? (
            <>
              <h3>
                Personal stash <small>{p.stash.length}/64</small>
              </h3>
              {p.stash.length ? list(p.stash) : <p>Your stash is empty.</p>}
            </>
          ) : (
            <p>Return to the refuge to sell, stash or socket.</p>
          )}
        </div>
      </div>
    </>
  );
}
