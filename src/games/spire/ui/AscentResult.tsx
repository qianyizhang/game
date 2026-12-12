import { ENEMY_BY_ID } from '../content/world';
import type { SpireState } from '../domain/types';
import { ActArt } from './SpireSceneArt';
import './result.css';

function encounterName(run: SpireState) {
  const node = run.map.find((n) => n.id === run.currentNode);
  const opponents = (node?.encounter ?? []).map((id) => ENEMY_BY_ID[id]);
  const bosses = opponents.filter((enemy) => enemy.kind === 'boss');
  const names = (bosses.length && !run.practiceEncounter ? bosses : opponents).map(
    (enemy) => enemy.name,
  );
  const groups = [...new Set(names)].map((name) => {
    const count = names.filter((other) => other === name).length;
    return count > 1 ? `${name} × ${count}` : name;
  });
  return new Intl.ListFormat('en').format(groups);
}

export function AscentResult({ run }: { run: SpireState }) {
  const won = run.phase === 'won';
  const practice = run.practiceEncounter;
  const survivors = run.combat?.enemies.filter((enemy) => enemy.hp > 0) ?? [];
  return (
    <section className={`choice-panel sts-room sts-result ${won ? 'victory' : 'defeat'}`}>
      <header>
        <ActArt act={run.act} />
        <div>
          <p className="eyebrow">
            {practice ? 'Practice encounter' : `Act ${run.act} · Room ${run.row + 1}`} ·{' '}
            {run.character === 'silent' ? 'Silent' : 'Ironclad'} · Ascension {run.ascension}
          </p>
          <h1>{won ? 'Victory' : 'Defeat'}</h1>
          <p>
            {won ? 'You defeated' : 'You fell in the fight against'}{' '}
            <strong>{encounterName(run)}</strong>.
          </p>
        </div>
      </header>
      <dl>
        <div>
          <dt>Last turn</dt>
          <dd>{run.combat?.turn}</dd>
        </div>
        <div>
          <dt>HP left</dt>
          <dd>
            {run.hp} / {run.maxHp}
          </dd>
        </div>
        <div>
          <dt>Upgraded cards</dt>
          <dd>
            {run.deck.filter((card) => card.upgraded).length} / {run.deck.length}
          </dd>
        </div>
        <div>
          <dt>Relics</dt>
          <dd>{run.relics.length}</dd>
        </div>
      </dl>
      {!won && survivors.length > 0 && (
        <p>
          Still standing ·{' '}
          {survivors
            .map((enemy) => `${ENEMY_BY_ID[enemy.definitionId].name} (${enemy.hp} HP)`)
            .join(' · ')}
        </p>
      )}
      <p>
        {practice
          ? 'Practice only. Your normal ascent is unchanged.'
          : won
            ? 'All three acts cleared.'
            : 'Replay this seed to try another route.'}{' '}
        Seed <strong>{run.seed}</strong>
      </p>
    </section>
  );
}
