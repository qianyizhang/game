import { currentBoss, targetFor } from '../content/blinds';
import { STARTING_DECKS, isStartingDeck } from '../content/startingDecks';
import { blindResources, interestOnClear } from '../domain/game';
import { DIFFICULTIES, type Command, type RunState } from '../domain/types';
import { BossArt, PokerArt } from './Artwork';
import { SkipBlind } from './ShopExtras';

export function BlindIntro({
  run,
  dispatch,
  bossText,
}: {
  run: RunState;
  bossText: string;
  dispatch: (command: Command) => boolean;
}) {
  const { handsLeft, discardsLeft } = blindResources(run);
  const chooseDeck = run.version >= 6 && !run.setupLocked;
  return (
    <section className="blind-intro blind-setup">
      <div className="setup-heading">
        <div className="setup-title">
          <h1>
            Every hand <em>has potential.</em>
          </h1>
          <p>Build poker hands and collect Jokers to beat each blind.</p>
        </div>
        <div className="setup-cards" aria-hidden="true">
          <PokerArt rank={12} suit="clubs" />
          <PokerArt rank={13} suit="hearts" />
          <PokerArt rank={14} suit="spades" />
        </div>
      </div>
      <div className="setup-settings">
        {chooseDeck && <h2 id="starting-deck">Starting deck</h2>}
        {run.version >= 5 && !run.setupLocked && (
          <label>
            Difficulty{' '}
            <select
              aria-label="Blindside difficulty"
              value={run.difficulty ?? 'standard'}
              onChange={(event) =>
                dispatch({
                  type: 'configure',
                  difficulty: event.target.value as (typeof DIFFICULTIES)[number],
                })
              }
            >
              {DIFFICULTIES.map((difficulty) => (
                <option key={difficulty} value={difficulty}>
                  {
                    {
                      relaxed: 'Relaxed · 75% targets',
                      standard: 'Standard · original targets',
                      severe: 'Severe · 135% targets',
                    }[difficulty]
                  }
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {chooseDeck && (
        <fieldset className="deck-picker" aria-labelledby="starting-deck">
          <div>
            {Object.entries(STARTING_DECKS).map(([id, deck]) => (
              <label key={id}>
                <input
                  type="radio"
                  name="starting-deck"
                  value={id}
                  checked={run.startingDeck === id}
                  onChange={() => {
                    if (isStartingDeck(id)) dispatch({ type: 'selectDeck', deck: id });
                  }}
                />
                <span>
                  <strong>{deck.name} deck</strong>
                  <small>
                    ${deck.cash} · ${interestOnClear({ cash: deck.cash, vouchers: [] })} interest if
                    held
                  </small>
                  <small>{deck.discards} discards per blind</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="blind-options">
        <div className="play-offer">
          <div className="blindside-emblem">
            <BossArt id={run.blind === 2 ? currentBoss(run).id : 'small'} />
          </div>
          <strong>
            Score {targetFor(run).toLocaleString('en-US')} points to clear this blind.
          </strong>
          <p>
            {handsLeft} hands · {discardsLeft} {discardsLeft === 1 ? 'discard' : 'discards'}
          </p>
          {run.blind === 2 && <p className="boss-warning">{bossText}</p>}
          <button className="primary" onClick={() => dispatch({ type: 'startBlind' })}>
            Play {run.blind === 2 ? 'Boss' : ['Small', 'Big'][run.blind]} Blind <span>↗</span>
          </button>
          <small>
            {run.ante === 8 && run.blind === 2
              ? 'Defeat The Crown to win the run.'
              : 'Earn a payout and visit the shop.'}
          </small>
        </div>
        <SkipBlind run={run} dispatch={dispatch} />
      </div>
    </section>
  );
}
