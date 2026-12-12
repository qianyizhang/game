import { BlindIntro } from './BlindIntro';
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { STARTING_DECKS } from '../content/startingDecks';
import { ShopExtras, PackChoice, OwnedVouchers, SpendButton } from './ShopExtras';
import { activeBoss, currentBoss } from '../content/blinds';
import { CONSUMABLE_BY_ID } from '../content/consumables';
import { JOKER_BY_ID } from '../content/jokers';
import {
  CONSUMABLE_LIMIT,
  drawCount,
  interestCap,
  interestOnClear,
  JOKER_LIMIT,
  rerollPrice,
  sellPrice,
} from '../domain/game';
import { HANDS } from '../domain/poker';
import { isDebuffed } from '../domain/scoring';
import type { Command, RunState } from '../domain/types';
import type { SelectionPreview } from '../domain/selection';
import { cardRoles, HandOutlook } from './HandOutlook';
import { PlayingCard } from './Card';
import { BossArt, ConsumableArt, JokerArt } from './Artwork';

const number = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
interface Props {
  run: RunState;
  selected: string[];
  toggle: (id: string) => void;
  clearSelection: () => void;
  dispatch: (c: Command) => boolean;
  preview: SelectionPreview;
  newRun: () => void;
}

export function Table({
  run,
  selected,
  toggle,
  clearSelection,
  dispatch,
  preview: plan,
  newRun,
}: Props) {
  const playmat = useRef<HTMLDivElement>(null);
  const previousPhase = useRef(run.phase);
  useLayoutEffect(() => {
    if (previousPhase.current === 'ready' && run.phase === 'playing')
      playmat.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    previousPhase.current = run.phase;
  }, [run.phase]);
  const preview = plan?.score;
  const draws = selected.length && run.discardsLeft ? drawCount(run, selected.length) : null;
  const discardNote =
    draws === null || draws === selected.length
      ? undefined
      : plan?.noNextHand
        ? 'Ends run'
        : `Draws ${draws}`;
  const boss = currentBoss(run);
  const bossText =
    boss.id === 'pinch' ? 'Start with one discard before bonuses.' : boss.description;
  const isFinished = run.phase === 'won' || run.phase === 'lost';
  return (
    <div className="table-area">
      <div className="round-strip">
        <div>
          <span className="eyebrow">
            ANTE {run.ante} / 8 · {run.difficulty ?? 'standard'} ·{' '}
            {STARTING_DECKS[run.startingDeck ?? 'classic'].name} deck
          </span>
          <h2>{run.blind === 2 ? boss.name : ['Small Blind', 'Big Blind'][run.blind]}</h2>
        </div>
        <div className="blind-track">
          {['SMALL', 'BIG', 'BOSS'].map((label, i) => (
            <div
              key={label}
              className={`${i === run.blind ? 'current' : ''} ${i < run.blind ? 'complete' : ''}`}
            >
              <span>{i < run.blind ? '✓' : i + 1}</span>
              <small>{label}</small>
            </div>
          ))}
        </div>
        {run.phase !== 'shop' && (
          <div className="wallet">
            <span className="eyebrow">BANKROLL</span>
            <strong>${run.cash}</strong>
          </div>
        )}
      </div>
      <div className="inventory-header">
        <span className="eyebrow">YOUR ENGINE</span>
        <span>
          {run.jokers.length}/{JOKER_LIMIT} Jokers · resolve left to right →
        </span>
      </div>
      {run.jokers.length > 0 && (
        <div className="joker-rack">
          {run.jokers.map((owned, index) => {
            const definition = JOKER_BY_ID[owned.definitionId];
            return (
              <article className={`owned-joker ${definition.rarity}`} key={owned.id}>
                <JokerArt id={definition.id} />
                <div className="joker-name">{definition.name}</div>
                <p>{definition.description}</p>
                {!!owned.growth && (
                  <span className="growth">
                    Growth +{owned.growth}
                    {owned.definitionId === 'tidal' ? ' tenths' : ''}
                  </span>
                )}
                <div className="joker-actions">
                  <button
                    aria-label={`Move ${definition.name} left`}
                    disabled={index === 0 || isFinished}
                    onClick={() => dispatch({ type: 'moveJoker', id: owned.id, direction: -1 })}
                  >
                    ←
                  </button>
                  <button
                    disabled={isFinished}
                    onClick={() => dispatch({ type: 'sellJoker', id: owned.id })}
                  >
                    Sell ${sellPrice(owned.paid)}
                  </button>
                  <button
                    aria-label={`Move ${definition.name} right`}
                    disabled={index === run.jokers.length - 1 || isFinished}
                    onClick={() => dispatch({ type: 'moveJoker', id: owned.id, direction: 1 })}
                  >
                    →
                  </button>
                </div>
              </article>
            );
          })}
          {Array.from({ length: JOKER_LIMIT - run.jokers.length }, (_, index) => (
            <div className="empty-joker" key={index}>
              <span>✧</span>
              <small>JOKER SLOT {run.jokers.length + index + 1}</small>
            </div>
          ))}
        </div>
      )}
      <OwnedVouchers run={run} />
      <div ref={playmat} className={run.phase === 'shop' ? 'playmat shop-mat' : 'playmat'}>
        {run.phase === 'pack' && <PackChoice run={run} dispatch={dispatch} />}
        {run.phase === 'ready' && <BlindIntro run={run} dispatch={dispatch} bossText={bossText} />}
        {run.phase === 'playing' && (
          <>
            <div className="scoreboard">
              <HandOutlook run={run} plan={plan} />
              <div className="resources">
                <div>
                  <strong>{run.handsLeft}</strong>
                  <span>{run.handsLeft === 1 ? 'hand' : 'hands'}</span>
                </div>
                <div>
                  <strong>{run.discardsLeft}</strong>
                  <span>{run.discardsLeft === 1 ? 'discard' : 'discards'}</span>
                </div>
              </div>
            </div>
            {activeBoss(run) && (
              <div className="boss-banner">
                <strong>
                  <BossArt id={boss.id} /> {boss.name}
                </strong>
                <span>{bossText}</span>
              </div>
            )}
            <div className="hand-preview">
              <div>
                <span className="eyebrow">
                  {preview ? `LEVEL ${run.levels[preview.poker.type]}` : 'YOUR NEXT MOVE'}
                </span>
                <h3>
                  {preview
                    ? HANDS[preview.poker.type].name
                    : plan?.kind === 'incomplete'
                      ? 'Choose five'
                      : 'Find your hand'}
                </h3>
              </div>
              <div className="score-equation">
                <span className="chips">{preview ? number(preview.chips) : '—'}</span>
                <b>×</b>
                <span className="mult">{preview ? number(preview.mult) : '—'}</span>
                <b>=</b>
                <strong>{preview ? number(preview.total) : '—'}</strong>
              </div>
            </div>
            <div className="hand-sort">
              <span>SCORING ORDER →</span>
              <div>
                Sort{' '}
                <button onClick={() => dispatch({ type: 'sortHand', by: 'rank' })}>Rank</button>
                <button onClick={() => dispatch({ type: 'sortHand', by: 'suit' })}>Suit</button>
              </div>
            </div>
            <div className="hand-cards">
              {run.hand.map((id, index) => {
                const card = run.deck.find((item) => item.id === id)!;
                const role = plan?.roles?.get(id);
                return (
                  <div
                    className="card-column"
                    key={id}
                    style={{ '--deal-order': index } as CSSProperties}
                  >
                    <PlayingCard
                      card={card}
                      selected={selected.includes(id)}
                      description={role && cardRoles[role].description}
                      debuffed={isDebuffed(card, run)}
                      onClick={() => toggle(id)}
                      disabled={!selected.includes(id) && selected.length >= 5}
                    />
                    <div className="card-order">
                      {role && (
                        <span
                          aria-hidden="true"
                          className="card-role"
                          data-role={role}
                          title={cardRoles[role].description}
                        >
                          {cardRoles[role].label}
                        </span>
                      )}
                      <button
                        disabled={index === 0}
                        aria-label={`Move card ${index + 1} left`}
                        onClick={() => dispatch({ type: 'moveCard', id, direction: -1 })}
                      >
                        ‹
                      </button>
                      <button
                        disabled={index === run.hand.length - 1}
                        aria-label={`Move card ${index + 1} right`}
                        onClick={() => dispatch({ type: 'moveCard', id, direction: 1 })}
                      >
                        ›
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="hand-actions">
              <button
                className="primary"
                aria-describedby="blind-outlook"
                disabled={!preview}
                onClick={() => dispatch({ type: 'play', cards: selected })}
              >
                Play hand <span>↗</span>
              </button>
              <button
                className="secondary"
                aria-label="Discard"
                aria-description={discardNote}
                disabled={!selected.length || !run.discardsLeft}
                onClick={() => dispatch({ type: 'discard', cards: selected })}
              >
                Discard{discardNote && <small>{discardNote}</small>}
              </button>
              <button
                type="button"
                className="selection-count"
                disabled={!selected.length}
                aria-label={`Clear selection · ${selected.length} of 5 selected`}
                onClick={clearSelection}
              >
                Clear · {selected.length}/5
              </button>
              <span className="deck-counter">▤ {run.draw.length} in draw pile</span>
            </div>
          </>
        )}
        {run.phase === 'shop' && (
          <div className="shop">
            <div className="shop-title">
              <p className="eyebrow">BLIND CLEARED · THE TRADING POST</p>
              <h2>Find your next unfair advantage.</h2>
            </div>
            <div className="shop-heading">
              <div className="wallet">
                <span className="eyebrow">Bankroll</span>
                <strong>${run.cash}</strong>
              </div>
              <div className="shop-footer">
                <SpendButton
                  run={run}
                  dispatch={dispatch}
                  command={{ type: 'reroll' }}
                  label="↻ Reroll"
                  price={rerollPrice(run)}
                />
                <span className="muted small" role="status">
                  <strong>${interestOnClear(run)} interest if held to next clear.</strong> $1 per $5
                  held · caps at ${interestCap(run)}
                </span>
              </div>
              <button className="primary" onClick={() => dispatch({ type: 'leaveShop' })}>
                Next blind →
              </button>
            </div>
            <p className="payout">{run.notice}</p>
            <div className="shop-grid">
              {run.shop.map((offer) => {
                const definition =
                  offer.kind === 'joker'
                    ? JOKER_BY_ID[offer.definitionId]
                    : CONSUMABLE_BY_ID[offer.definitionId];
                const full =
                  offer.kind === 'joker'
                    ? run.jokers.length >= JOKER_LIMIT
                    : run.consumables.length >= CONSUMABLE_LIMIT;
                return (
                  <article
                    key={offer.id}
                    className={`shop-card ${offer.kind === 'joker' ? 'joker-art' : 'consumable-art'}`}
                  >
                    {offer.kind === 'joker' ? (
                      <JokerArt id={definition.id} />
                    ) : (
                      <ConsumableArt id={definition.id} />
                    )}
                    <span className="eyebrow">
                      {'family' in definition ? `Joker · ${definition.family}` : 'Consumable'}
                    </span>
                    <h3>{definition.name}</h3>
                    <p>{definition.description}</p>
                    <SpendButton
                      run={run}
                      dispatch={dispatch}
                      command={{ type: 'buy', offerId: offer.id }}
                      label="Buy"
                      price={offer.price}
                      full={full ? offer.kind : undefined}
                    />
                  </article>
                );
              })}
            </div>
            <ShopExtras run={run} dispatch={dispatch} />
          </div>
        )}
        {isFinished && (
          <div className="blind-intro end-screen">
            <div className="blindside-emblem">
              {run.phase === 'won' ? <BossArt id="crown" /> : <JokerArt id="reserve" />}
            </div>
            <p className="eyebrow">
              {run.phase === 'won'
                ? 'EIGHT ANTES. ONE BEAUTIFUL ENGINE.'
                : 'EVERY RUN TEACHES SOMETHING.'}
            </p>
            <h1>
              {run.phase === 'won' ? (
                <>
                  You broke
                  <br />
                  <em>the blind.</em>
                </>
              ) : (
                <>
                  Another hand.
                  <br />
                  <em>Another idea.</em>
                </>
              )}
            </h1>
            <p>
              {run.phase === 'won'
                ? `The Crown is defeated. Your final hand scored ${number(run.lastScore?.total ?? 0)}.`
                : run.notice}
            </p>
            <button className="primary large" onClick={newRun}>
              Start a new run ↗
            </button>
            <small className="muted">Your final score breakdown is in the inspector.</small>
          </div>
        )}
      </div>
      <div className="consumable-bar">
        <div>
          <span className="eyebrow">POCKET TOOLS</span>
          <small>
            {run.consumables.length}/{CONSUMABLE_LIMIT} consumables
          </small>
        </div>
        {run.consumables.map((owned) => {
          const definition = CONSUMABLE_BY_ID[owned.definitionId];
          const usable =
            !isFinished &&
            run.phase !== 'pack' &&
            (definition.effect.type !== 'destroy' || run.deck.length - selected.length >= 5) &&
            (!definition.targets ||
              (run.phase === 'playing' &&
                selected.length > 0 &&
                selected.length <= definition.targets));
          return (
            <div className="pocket" key={owned.id}>
              <ConsumableArt id={definition.id} />
              <div>
                <strong>{definition.name}</strong>
                <p>{definition.description}</p>
              </div>
              <button
                disabled={!usable}
                onClick={() =>
                  dispatch({
                    type: 'useConsumable',
                    id: owned.id,
                    cards: definition.targets ? selected : [],
                  })
                }
              >
                Use
              </button>
              <button
                className="text-button"
                disabled={isFinished}
                onClick={() => dispatch({ type: 'sellConsumable', id: owned.id })}
              >
                Sell ${sellPrice(owned.paid)}
              </button>
            </div>
          );
        })}
        {!run.consumables.length && (
          <p className="muted small">Find planets and deck-changing cards in the shop.</p>
        )}
      </div>
      <div className="upcoming">
        <span className="blindside-upcoming-art">
          <BossArt id={boss.id} />
        </span>
        <div>
          <span className="eyebrow">THIS ANTE’S BOSS · {boss.name}</span>
          <p>{bossText}</p>
        </div>
        <span className="seed-label">SEED {run.seed}</span>
      </div>
    </div>
  );
}
