import { JOKER_BY_ID } from '../content/jokers';
import { HANDS, rankLabel } from '../domain/poker';
import type { RunState, ScoreResult, ScoreStep } from '../domain/types';
import { JokerArt } from './art/jokers';
import { PokerArt } from './art/cards';
import { ScoreFeedback } from './ScoreFeedback';
import './ScoringTable.css';

function Sources({ table, step }: { table: NonNullable<ScoreResult['table']>; step: ScoreStep }) {
  const held = table.held.find((card) => card.id === step.cardId);
  const cards = held ? [...table.played, held] : table.played;
  return (
    <div className="scoring-table">
      {!!table.jokers.length && (
        <ol aria-label="Jokers at play" className="scoring-jokers">
          {table.jokers.map((joker) => (
            <li key={joker.id} aria-current={joker.id === step.jokerId}>
              <JokerArt id={joker.definitionId} />
              <span>{JOKER_BY_ID[joker.definitionId].name}</span>
            </li>
          ))}
        </ol>
      )}
      <ol aria-label="Cards at play" className="scoring-cards">
        {cards.map((card) => (
          <li key={card.id} className={card.suit} aria-current={card.id === step.cardId}>
            <span>
              {rankLabel(card.rank)}
              <span className="visually-hidden"> of {card.suit}</span>
            </span>
            <PokerArt rank={card.rank} suit={card.suit} />
            {card === held && <small>Held</small>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function handSummary(run: RunState) {
  const score = run.lastScore;
  if (!score) return null;
  const outcome =
    run.phase === 'won'
      ? 'Run won'
      : run.phase === 'shop' || run.phase === 'pack'
        ? 'Blind cleared'
        : score.blocked
          ? 'Blocked'
          : '';
  return [outcome, HANDS[score.poker.type].name, `+${score.total.toLocaleString('en-US')} points`]
    .filter(Boolean)
    .join(' · ');
}

/** Revisit the recorded play even after a sale, reordering, or a broken glass card. */
export function ScoringTable({
  step,
  previous,
  run,
}: {
  step: ScoreStep;
  previous?: ScoreStep;
  run: RunState;
}) {
  const score = run.lastScore;
  const table = score?.table;
  const last = score && step === score.steps.at(-1);
  const joker = table?.jokers.findIndex((item) => item.id === step.jokerId) ?? -1;
  const held = table?.held.some((card) => card.id === step.cardId);
  return (
    <div className="score-feedback">
      {table && <Sources table={table} step={step} />}
      <ScoreFeedback
        step={step}
        previous={previous}
        caption={
          table
            ? joker >= 0
              ? `Joker ${joker + 1}`
              : held
                ? 'Held card'
                : step.cardId
                  ? 'Played card'
                  : 'Hand'
            : undefined
        }
      />
      {score && (
        <div className="score-payoff">
          {last ? (
            <strong>{handSummary(run)}</strong>
          ) : (
            <span>
              {HANDS[score.poker.type].name} · Blind target {run.target.toLocaleString('en-US')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
