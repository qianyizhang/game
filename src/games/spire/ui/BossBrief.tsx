import { ENEMY_BY_ID } from '../content/world';
import { enemyDescription } from '../domain/difficulty';
import type { SpireState } from '../domain/types';

/** Only the boss revealed on this act's map is public before a fight. */
export function BossBrief({ run, onMap = false }: { run: SpireState; onMap?: boolean }) {
  const node = run.map.find((n) => n.kind === 'boss');
  if (!node || node.visited || run.practiceEncounter) return null;
  const bosses = node.encounter
    .map((id) => ENEMY_BY_ID[id])
    .filter((enemy) => enemy.kind === 'boss');
  if (!bosses.length) return null;
  const names = bosses.map((enemy) => enemy.name).join(' & ');
  const notes = bosses.map((enemy) => (
    <p key={enemy.id}>
      {bosses.length > 1 && <strong>{enemy.name} · </strong>}
      {enemyDescription(enemy, run.ascension)}
    </p>
  ));
  return onMap ? (
    <div className="sts-boss-brief">
      <strong>Boss · {names}</strong>
      {notes}
    </div>
  ) : (
    <details className="sts-boss-brief" key={node.id}>
      <summary>Act boss · {names}</summary>
      {notes}
    </details>
  );
}
