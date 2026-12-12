import { useState } from 'react';
import { CARD_BY_ID, cardCost } from '../content/cards';
import { LATE_EVENTS, type LateEvent } from '../content/events';
import { lateOffers } from '../domain/lateEvents';
import type { Card, SpireCommand, SpireState } from '../domain/types';
import { AbilityArt } from './AbilityArt';
import { NodeArt } from './SpireSceneArt';
import './late-events.css';

type Offer = ReturnType<typeof lateOffers>[number];
type Dispatch = (command: SpireCommand) => void;

function cardGroups(cards: Card[]) {
  const groups = new Map<string, { card: Card; count: number }>();
  for (const card of cards) {
    const key = JSON.stringify([card.definitionId, card.upgraded]);
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { card, count: 1 });
  }
  return [...groups.values()];
}

function Exchange({ offer, run, dispatch }: { offer: Offer; run: SpireState; dispatch: Dispatch }) {
  const [selected, setSelected] = useState('');
  const { choice, blocked } = offer;
  const { echoPress, ashKiln } = LATE_EVENTS;
  const groups = cardGroups(offer.cards);
  const group = groups.find((entry) => entry.card.id === selected) ?? groups[0];
  const card = group?.card;
  const def = card && CARD_BY_ID[card.definitionId];
  const upgraded = !!card?.upgraded || choice === 'temper';
  const energy = def && cardCost(def.id, upgraded);
  const healing = offer.choice === 'burn' ? offer.hp - run.hp : 0;
  const titles = {
    copy: 'Copy one card',
    sellPlate: 'Sell the plate',
    temper: 'Upgrade all copies',
    burn: 'Burn one upgraded card',
  };
  const cost = {
    copy: `Pay ${echoPress.copyCost} gold`,
    sellPlate: `Gain ${echoPress.saleGold} gold`,
    temper: `Lose ${ashKiln.temperCost} HP`,
    burn: healing ? `Remove and heal ${healing} HP` : 'Remove at full HP',
  };
  const title = titles[choice];
  return (
    <article aria-label={title}>
      <h3>{title}</h3>
      {choice === 'sellPlate' ? (
        <div className="sts-exchange-card">
          <NodeArt kind="treasure" />
          <p>The dealer takes the plate. Your deck stays the same.</p>
        </div>
      ) : (
        card &&
        def && (
          <>
            <select
              aria-label={title}
              value={card.id}
              onChange={(event) => setSelected(event.target.value)}
            >
              {groups.map(({ card: entry, count }) => (
                <option key={entry.id} value={entry.id}>
                  {CARD_BY_ID[entry.definitionId].name}
                  {entry.upgraded ? '+' : ''}
                  {count > 1 ? ` × ${count}` : ''}
                </option>
              ))}
            </select>
            <div className="sts-exchange-card">
              <AbilityArt definition={def} upgraded={upgraded} />
              <p>
                <strong>
                  {def.name}
                  {upgraded ? '+' : ''} · {energy === -2 ? 'X' : energy < 0 ? '—' : energy} energy
                </strong>
                {upgraded ? def.upgradeText : def.text}
              </p>
            </div>
          </>
        )
      )}
      <p role="status">
        {blocked ??
          (offer.choice === 'copy'
            ? `Add a matching copy. ${offer.gold} gold left.`
            : offer.choice === 'sellPlate'
              ? `Leave with ${offer.gold} gold.`
              : offer.choice === 'temper'
                ? `Upgrade ${group.count} ${group.count === 1 ? 'card' : 'cards'}. ${offer.hp} HP left.`
                : `Give up this card permanently. Leave with ${offer.hp} HP.`)}
      </p>
      <button
        disabled={!!blocked}
        onClick={() => dispatch({ type: 'event', choice, ...(card ? { card: card.id } : {}) })}
      >
        {cost[choice]}
      </button>
    </article>
  );
}

export function LateEventRoom({
  run,
  event,
  dispatch,
}: {
  run: SpireState;
  event: LateEvent;
  dispatch: Dispatch;
}) {
  const definition = LATE_EVENTS[event];
  return (
    <section className="choice-panel sts-room sts-late-event">
      <header>
        <NodeArt kind="event" />
        <div>
          <h2>{definition.name}</h2>
          <p>{definition.story}</p>
        </div>
      </header>
      <div className="sts-exchanges">
        {lateOffers(run).map((offer) => (
          <Exchange key={offer.choice} run={run} dispatch={dispatch} offer={offer} />
        ))}
      </div>
      <button className="secondary" onClick={() => dispatch({ type: 'event', choice: 'leave' })}>
        Leave without trading →
      </button>
    </section>
  );
}
