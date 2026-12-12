import { useId, useState, type FocusEvent } from 'react';
import { CARD_BY_ID } from '../content/cards';
import { ENEMY_BY_ID } from '../content/world';
import { combatCardCost, intentText } from '../domain/combat';
import { currentIntent } from '../domain/enemies';
import type { SpireCommand, SpireState } from '../domain/types';
import { AbilityCard } from './Card';
import { Portrait } from './Portrait';
import { enemyDescription } from '../domain/difficulty';
import { IntentCue, intentArtKinds } from './IntentCue';
import { statusText, powerText, enemyPowerText } from './statuses';

function revealFocusedCard(event: FocusEvent<HTMLDivElement>) {
  if (event.target.matches('.ability-card:focus-visible'))
    event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

export function Battle({
  run,
  dispatch,
  targetId,
  onTarget,
  readOnly = false,
}: {
  run: SpireState;
  dispatch: (c: SpireCommand) => void;
  targetId?: string;
  onTarget: (id: string) => void;
  readOnly?: boolean;
}) {
  const combat = run.combat!;
  const intentDescriptionId = useId();
  const [pile, setPile] = useState<'draw' | 'discard' | 'exhaust' | 'powersPlayed' | null>(null);
  const selected = combat.enemies.find((e) => e.id === targetId);
  return (
    <section className="sts-battle">
      <div className="combat-top">
        <div className="energy-orb">
          {combat.energy}
          <small>ENERGY</small>
        </div>
        <div>
          <span className="eyebrow">TURN {combat.turn}</span>
          <p>
            {readOnly
              ? 'Recorded combat · inspect cards and piles below.'
              : combat.choice
                ? 'Choose a card below to finish this action.'
                : 'Select an enemy, then play a card.'}
          </p>
        </div>
        <button
          className="primary"
          disabled={readOnly || !!combat.choice}
          onClick={() => dispatch({ type: 'endTurn' })}
        >
          End turn →
        </button>
      </div>
      <div className="sts-battlefield">
        <div className="sts-hero">
          <Portrait id={run.character} />
          <strong>{run.character === 'silent' ? 'Silent' : 'Ironclad'}</strong>
          <span>
            ♥ {run.hp}/{run.maxHp} · ◈ {combat.player.block} Block
          </span>
          <small>{statusText(combat.player.status)}</small>
          <small>{powerText(combat.powers)}</small>
          {combat.noDraw && <small>No Draw this turn</small>}
          {combat.rage > 0 && <small>Rage {combat.rage}</small>}
        </div>
        <div className="enemy-row">
          {combat.enemies
            .filter((e) => e.hp > 0 || e.powers.rebirthing)
            .map((enemy) => (
              <button
                className={`enemy ${targetId === enemy.id ? 'targeted' : ''}`}
                key={enemy.id}
                disabled={readOnly || !!enemy.powers.rebirthing}
                onClick={() => onTarget(enemy.id)}
                aria-label={`Target ${ENEMY_BY_ID[enemy.definitionId].name}`}
                aria-describedby={`${intentDescriptionId}-${enemy.id}`}
                aria-pressed={targetId === enemy.id}
              >
                <IntentCue
                  kinds={intentArtKinds(currentIntent(enemy, combat).effects)}
                  text={intentText(enemy, combat)}
                  descriptionId={`${intentDescriptionId}-${enemy.id}`}
                />
                <Portrait id={enemy.definitionId} />
                <strong>{ENEMY_BY_ID[enemy.definitionId].name}</strong>
                <span className="sts-target-marker" aria-hidden="true">
                  {targetId === enemy.id ? '◆ Targeted' : '\u00a0'}
                </span>
                <span className="enemy-hp">
                  ♥ {enemy.hp}/{enemy.maxHp} {enemy.block > 0 ? `· ◈ ${enemy.block}` : ''}
                </span>
                <meter
                  aria-label={`${ENEMY_BY_ID[enemy.definitionId].name} health`}
                  min="0"
                  max={enemy.maxHp}
                  value={enemy.hp}
                />
                <span className="status-line">{statusText(enemy.status)}</span>
                <small title={enemyDescription(ENEMY_BY_ID[enemy.definitionId], run.ascension)}>
                  {enemyPowerText(enemy)}
                </small>
              </button>
            ))}
        </div>
      </div>
      {combat.choice ? (
        <div className="sts-card-choice" role="region" aria-label="Choose a card">
          <h3>
            Choose a card to{' '}
            {combat.choice.action === 'topdeck'
              ? 'put on top of your draw pile'
              : combat.choice.action}
          </h3>
          <div
            className="battle-hand"
            role="region"
            aria-label="Cards in hand"
            tabIndex={readOnly ? 0 : undefined}
            onFocus={revealFocusedCard}
          >
            {combat.choice.options.map((id) => (
              <AbilityCard
                character={run.character}
                key={id}
                definition={CARD_BY_ID[combat.cards[id].definitionId]}
                upgraded={combat.cards[id].upgraded}
                disabled={readOnly}
                onClick={() => dispatch({ type: 'chooseCard', id })}
                footnote={readOnly ? 'Recorded choice' : 'Select this card'}
              />
            ))}
          </div>
        </div>
      ) : (
        <div
          className="battle-hand"
          role="region"
          aria-label="Cards in hand"
          tabIndex={readOnly ? 0 : undefined}
          onFocus={revealFocusedCard}
        >
          {combat.hand.map((id) => {
            const card = combat.cards[id],
              definition = CARD_BY_ID[card.definitionId],
              cost = combatCardCost(run, id);
            return (
              <AbilityCard
                character={run.character}
                key={id}
                definition={definition}
                upgraded={card.upgraded}
                cost={cost}
                disabled={readOnly || cost === -1 || cost > combat.energy}
                onClick={() =>
                  dispatch({
                    type: 'playCard',
                    id,
                    target: definition.target ? targetId : undefined,
                  })
                }
                footnote={
                  readOnly
                    ? 'Recorded hand'
                    : definition.target
                      ? `Target: ${selected ? ENEMY_BY_ID[selected.definitionId].name : ''}`
                      : 'Click to play'
                }
              />
            );
          })}
        </div>
      )}
      <div className="sts-pile-buttons">
        {(['draw', 'discard', 'exhaust', 'powersPlayed'] as const).map((key) => (
          <button
            key={key}
            aria-pressed={pile === key}
            onClick={() => setPile(pile === key ? null : key)}
          >
            {key === 'powersPlayed' ? 'Powers' : key} · {combat[key].length}
          </button>
        ))}
      </div>
      {pile && (
        <div className="sts-pile">
          <h3>
            {pile === 'draw'
              ? 'Draw pile · alphabetical, order hidden'
              : pile === 'powersPlayed'
                ? 'Active power cards'
                : pile}
          </h3>
          <div className="ability-grid">
            {[...combat[pile]]
              .sort((a, b) =>
                CARD_BY_ID[combat.cards[a].definitionId].name.localeCompare(
                  CARD_BY_ID[combat.cards[b].definitionId].name,
                ),
              )
              .map((id) => (
                <AbilityCard
                  character={run.character}
                  key={id}
                  definition={CARD_BY_ID[combat.cards[id].definitionId]}
                  upgraded={combat.cards[id].upgraded}
                />
              ))}
          </div>
          {!combat[pile].length && <p>This pile is empty.</p>}
        </div>
      )}
    </section>
  );
}
