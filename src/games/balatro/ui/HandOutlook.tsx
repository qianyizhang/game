import type { SelectionPreview, CardRole } from '../domain/selection';
import type { RunState } from '../domain/types';
import { HANDS } from '../domain/poker';
import './HandOutlook.css';

const points = (value: number) => value.toLocaleString('en-US');

function verdict(run: RunState, plan: SelectionPreview) {
  if (!plan) return null;
  if (plan.kind === 'incomplete') return ['The Five', `Pick ${plan.missing} more`];
  const loss = plan.kind === 'depleted' || plan.kind === 'last';
  if (plan.score.blocked && run.firstHandType) {
    return [
      loss ? 'Run ends · 0 points' : 'The Lock · 0 points',
      `Only ${HANDS[run.firstHandType].name} scores`,
    ];
  }
  if (plan.kind === 'clear')
    return ['Clears blind', plan.margin ? `${points(plan.margin)} over` : 'Exact score'];
  if (loss)
    return [
      plan.kind === 'last' ? 'Last hand · run ends' : 'Too few cards · run ends',
      `${points(-plan.margin)} short`,
    ];
  return ['After play', `${points(-plan.margin)} to go`];
}

export const cardRoles: Record<CardRole, { label: string; description: string }> = {
  scores: { label: 'Scores', description: 'Contributes card chips.' },
  extra: {
    label: 'Extra',
    description: 'Played without its own card score. Counts toward the number of cards played.',
  },
  debuffed: { label: '0 pts', description: 'Debuffed. No card chips or effects.' },
  blocked: { label: '0 pts', description: 'The Lock blocks this hand.' },
  held: { label: 'Held', description: 'Triggers an effect while staying in hand.' },
};

export function HandOutlook({ run, plan }: { run: RunState; plan: SelectionPreview }) {
  const result = verdict(run, plan);
  const percent = (value: number) => `${Math.min(100, (100 * value) / run.target)}%`;
  return (
    <div className="blind-progress">
      <div className="round-comparison">
        <div>
          <span className="eyebrow">ROUND SCORE</span>
          <strong data-testid="round-score">
            {points(run.roundScore)} <small>/ {points(run.target)}</small>
          </strong>
        </div>
        <div
          className="hand-outlook"
          aria-live="polite"
          aria-atomic="true"
          id="blind-outlook"
          data-result={plan?.score?.blocked ? 'blocked' : plan?.kind}
        >
          {result && (
            <>
              {plan?.score && (
                <span className="visually-hidden">
                  {HANDS[plan.score.poker.type].name}, {points(plan.score.total)} points.{' '}
                </span>
              )}
              <span>{result[0]}</span> <b>{result[1]}</b>
            </>
          )}
        </div>
      </div>
      <div className="progress" aria-hidden="true">
        {plan?.score && <span className="forecast" style={{ width: percent(plan.total) }} />}
        <span style={{ width: percent(run.roundScore) }} />
      </div>
    </div>
  );
}
