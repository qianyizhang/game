import { MinionArt } from './MinionArt';
import { useId, useState } from 'react';
import { minionKeywordText } from './MinionCard';
import { WorkshopSymbol } from '../../../shared/art/WorkshopArt';
import type { BGState } from '../domain/types';
import { MINION_BY_ID } from '../content/minions';

export function Scouting({ run }: { run: BGState }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const index = run.pairings.indexOf(0),
    opponent = run.pairings[index % 2 ? index - 1 : index + 1];
  const seen = run.scouting.find((s) => s.playerId === opponent);
  const board = opponent === undefined ? run.ghost : seen?.board;
  const name = opponent === undefined ? 'Ghost warband' : run.players[opponent].name;
  return (
    <>
      <aside className="scouting">
        <strong>
          <WorkshopSymbol kind="scout" /> Next opponent: {name}
        </strong>
        {!board ? (
          <p>No previous warband to scout yet.</p>
        ) : (
          <button
            aria-expanded={expanded}
            aria-controls={id}
            onClick={() => setExpanded(!expanded)}
          >
            Scout {board.length} {board.length === 1 ? 'minion' : 'minions'} ·{' '}
            {seen ? `Round ${seen.round} · Tier ${seen.tier}` : `Ghost · Tier ${run.ghostTier}`}
          </button>
        )}
      </aside>
      {board && (
        <section
          id={id}
          hidden={!expanded}
          className="scout-report"
          aria-label={`${name} scouting report`}
        >
          <p>
            {seen
              ? `Last seen in round ${seen.round}. Their board may change before combat.`
              : 'A snapshot of the most recently eliminated warband.'}
          </p>
          <ol className="scout-units" aria-label="Last known attack order">
            {board.map((unit) => (
              <li key={unit.id}>
                <MinionArt
                  definitionId={unit.definitionId}
                  tribe={MINION_BY_ID[unit.definitionId].tribe}
                  golden={unit.golden}
                />
                <strong>
                  {MINION_BY_ID[unit.definitionId].name}
                  {unit.golden ? ' ★' : ''}
                </strong>
                <span>
                  {unit.attack} ATK / {unit.health} HP
                </span>
                <small>{minionKeywordText(unit)}</small>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
