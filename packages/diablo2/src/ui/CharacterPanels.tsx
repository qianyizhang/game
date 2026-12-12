import type { Attribute, Command, Content, State } from '../domain/types';
import { stats } from '../domain/stats';
interface Props {
  state: State;
  content: Content;
  send: (command: Command) => void;
}
const attributes: Attribute[] = ['strength', 'dexterity', 'vitality', 'energy'];
export function CharacterPanel({ state, content: pack, send }: Props) {
  const p = state.player,
    s = stats(state, pack),
    h = pack.heroes.find((h) => h.id === state.hero)!;
  return (
    <>
      <p>
        Level {p.level} · {s.damage} basic damage · {s.armor} armor · {s.resist}% elemental
        resistance
      </p>
      <h3>Attributes · {p.statPoints} points available</h3>
      <div className="ew-attributes">
        {attributes.map((a) => (
          <div key={a}>
            <strong>{a}</strong>
            <span>{p.attributes[a]}</span>
            <small>
              {a === 'strength'
                ? 'Physical damage and gear requirements'
                : a === 'dexterity'
                  ? 'Attack speed and armor'
                  : a === 'vitality'
                    ? '5 life per point'
                    : '3 mana per point and spell damage'}
            </small>
            <button
              aria-label={`Increase ${a}`}
              disabled={!p.statPoints}
              onClick={() => send({ type: 'attribute', attribute: a })}
            >
              +
            </button>
          </div>
        ))}
      </div>
      <h3>Skills · {p.skillPoints} points available</h3>
      <div className="ew-skill-tree">
        {h.skills.map((id) => {
          const skill = pack.skills.find((s) => s.id === id)!;
          return (
            <article key={id}>
              <strong>
                {skill.name} <span>Rank {p.skills[id] ?? 0}/10</span>
              </strong>
              <p>{skill.description}</p>
              <small>
                Level {skill.level} · {skill.mana} mana · {(skill.cooldown / 10).toFixed(1)}s
                recovery · {skill.element}
              </small>
              <button
                disabled={!p.skillPoints || p.level < skill.level || (p.skills[id] ?? 0) >= 10}
                onClick={() => send({ type: 'learn', skill: id })}
              >
                Invest skill point
              </button>
            </article>
          );
        })}
      </div>
    </>
  );
}
