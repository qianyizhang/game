import { lazy, Suspense, useState } from 'react';
import { usePlaybackClock } from '../../../shared/usePlaybackClock';
import { MINION_BY_ID } from '../content/minions';
import type { CombatResult } from '../domain/types';
import { MinionCard } from './MinionCard';
import { shieldLosses } from './shieldFeedback';
import './combat.css';
const CanidAttackStage = lazy(() => import('./CanidAttackStage'));

export function CombatPlayer({
  result,
  opponent,
}: {
  result: CombatResult;
  opponent: string | null;
}) {
  const rival = opponent ?? 'Ghost warband';
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [speed, setSpeed] = useState(600);
  const hasCanid = result.frames[0]?.boards.flat().some((unit) => unit.definitionId === 'stray');
  const { index, last, playing, finished, seek, toggle, progress, inspect } = usePlaybackClock(
    result,
    result.frames.length,
    speed,
    hasCanid,
  );
  const frame = result.frames[Math.min(index, result.frames.length - 1)];
  if (!frame) return null;
  const selected = frame.boards.flat().find((unit) => unit.id === selectedId);
  const previous = result.frames[index - 1];
  const brokenShields = shieldLosses(previous, frame);
  const verdict =
    finished && result.winner !== null
      ? result.winner === 0
        ? opponent
          ? `You win. ${rival} takes ${result.damage[1]} hero damage.`
          : 'You defeat the ghost warband.'
        : `${rival} wins. You take ${result.damage[0]} hero damage.`
      : null;

  const warband = (side: 0 | 1) => (
    <div
      className="combat-warband"
      aria-label={side ? rival : 'Your warband'}
      role="group"
      data-side={side}
    >
      {frame.boards[side].map((unit) => {
        const before = previous?.boards[side].find((other) => other.id === unit.id);
        // Show the actual Health transition. Poison and overkill make attack values unreliable here.
        const health =
          before && before.health !== unit.health
            ? `${Math.max(0, before.health)} → ${Math.max(0, unit.health)} HP`
            : '';
        const role =
          unit.id === frame.attacker ? 'Attacker' : unit.id === frame.target ? 'Target' : '';
        const cue = [role, health].filter(Boolean).join(' · ');
        return (
          <div key={unit.id} className="combat-slot" data-role={role || undefined}>
            <MinionCard
              unit={unit}
              compact
              onClick={() => setSelectedId(selectedId === unit.id ? null : unit.id)}
              selected={unit.id === selectedId}
              shieldBroken={brokenShields.some((loss) => loss.unit === unit)}
              footnote={cue || undefined}
            />
          </div>
        );
      })}
      {!frame.boards[side].length && <p className="empty">Warband defeated</p>}
    </div>
  );
  return (
    <section className="combat-replay">
      <div className="replay-heading">
        <div>
          <p className="eyebrow">COMBAT REPLAY · {result.attacks} ATTACKS</p>
          <h2>You vs {rival}</h2>
        </div>
        <span className="replay-status">
          Event {index + 1}/{result.frames.length} · Select a minion to inspect it.
        </span>
        <div className="combat-outcome">
          <span className="combat-verdict">
            {result.winner === 0 ? 'Victory' : result.winner === 1 ? 'Defeat' : 'Tie'}
          </span>
          <span>
            Hero damage · You {result.damage[0]}
            {opponent && ` · ${rival} ${result.damage[1]}`}
          </span>
        </div>
      </div>
      <div className="combat-timeline">
        {' '}
        <div className="playback-controls">
          <button aria-label="First combat event" disabled={index === 0} onClick={() => seek(0)}>
            ↤
          </button>
          <button
            aria-label="Previous combat event"
            disabled={index === 0}
            onClick={() => seek(index - 1)}
          >
            ←
          </button>
          <button onClick={toggle}>
            {playing && !finished ? 'Pause playback' : 'Play replay'}
          </button>
          <button
            aria-label="Next combat event"
            disabled={finished}
            onClick={() => seek(index + 1)}
          >
            →
          </button>
          <button aria-label="Last combat event" disabled={finished} onClick={() => seek(last)}>
            ↦
          </button>
          <label>
            Speed{' '}
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
            >
              <option value={1000}>Slow</option>
              <option value={600}>Normal</option>
              <option value={200}>Fast</option>
            </select>
          </label>
        </div>
        <input
          className="combat-slider"
          type="range"
          aria-label="Combat event"
          min={0}
          max={last}
          value={index}
          onChange={(e) => seek(Number(e.target.value))}
        />
      </div>
      {hasCanid && (
        <Suspense fallback={<p className="small muted">Loading attack presentation…</p>}>
          <CanidAttackStage result={result} index={index} progress={progress} inspect={inspect} />
        </Suspense>
      )}
      <span className="eyebrow">{rival.toUpperCase()}</span>
      {warband(1)}
      <div className="combat-caption" aria-live="polite">
        {verdict ?? frame.text}
        {brokenShields.length > 0 && (
          <span className="hearth-shield-summary">
            Shield broken ·{' '}
            {brokenShields
              .map(
                ({ side, position, unit }) =>
                  `${side === 0 ? 'Your' : 'Rival'} ${MINION_BY_ID[unit.definitionId].name} (slot ${position + 1})`,
              )
              .join(' · ')}
          </span>
        )}
      </div>
      <span className="eyebrow">YOUR WARBAND</span>
      {warband(0)}
      {selected && (
        <div className="selected-minion-detail">
          <strong>
            {MINION_BY_ID[selected.definitionId].name}
            {selected.golden ? ' · Golden' : ''}
          </strong>
          <span>
            {MINION_BY_ID[selected.definitionId].text}
            {selected.golden ? ' Double stats and bonuses; summons golden tokens.' : ''}
          </span>
        </div>
      )}
    </section>
  );
}
