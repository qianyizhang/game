import { CARD_BY_ID } from '../content/cards';
import { LATE_EVENTS } from '../content/events';
import { addPermanentCard, heal, log } from './state';
import type { Card, SpireCommand, SpireState } from './types';

const { echoPress, ashKiln } = LATE_EVENTS;
type EventState = Pick<SpireState, 'version' | 'event' | 'deck' | 'hp' | 'maxHp' | 'gold'>;

function eligibleCard(card: Card) {
  const definition = CARD_BY_ID[card.definitionId];
  return !definition.token && definition.kind !== 'curse' && definition.kind !== 'status';
}

/** Public choices, including the reason a particular exchange is unavailable. */
export function lateOffers(run: EventState) {
  if (run.version < 4) return [];
  const cards = run.deck.filter(eligibleCard);
  if (run.event === 'echoPress') {
    return [
      {
        choice: 'copy' as const,
        gold: run.gold - echoPress.copyCost,
        cards,
        blocked: !cards.length
          ? 'No cards can be copied.'
          : run.gold < echoPress.copyCost
            ? `Need ${echoPress.copyCost - run.gold} more gold.`
            : null,
      },
      {
        choice: 'sellPlate' as const,
        gold: run.gold + echoPress.saleGold,
        cards: [],
        blocked: null,
      },
    ];
  }
  if (run.event !== 'ashKiln') return [];
  const plain = cards.filter((c) => !c.upgraded);
  const upgraded = cards.filter((c) => c.upgraded);
  return [
    {
      choice: 'temper' as const,
      hp: run.hp - ashKiln.temperCost,
      cards: plain,
      blocked: !plain.length
        ? 'No cards left to upgrade.'
        : run.hp <= ashKiln.temperCost
          ? `You need more than ${ashKiln.temperCost} HP to survive.`
          : null,
    },
    {
      choice: 'burn' as const,
      hp: Math.min(run.maxHp, run.hp + ashKiln.burnHealing),
      cards: upgraded,
      blocked: !upgraded.length
        ? 'Requires an upgraded card.'
        : cards.length <= 1
          ? 'Keep at least one playable card.'
          : null,
    },
  ];
}

export function* lateEventCommands(run: EventState): Generator<SpireCommand> {
  for (const offer of lateOffers(run)) {
    if (offer.blocked) continue;
    if (offer.choice === 'sellPlate') yield { type: 'event', choice: offer.choice };
    else
      for (const card of offer.cards) yield { type: 'event', choice: offer.choice, card: card.id };
  }
}

export function resolveLateEvent(run: SpireState, choice: string, id?: string): string | undefined {
  const offer = lateOffers(run).find((entry) => entry.choice === choice);
  if (!offer) return 'Choose a listed event option.';
  if (offer.blocked) return offer.blocked;
  if (offer.choice === 'sellPlate') {
    if (id !== undefined) return 'The sale does not take a card.';
    run.gold = offer.gold;
    log(run, `Sold the copper plate for ${echoPress.saleGold} gold.`);
  } else {
    const card = offer.cards.find((c) => c.id === id);
    if (!card) return 'Choose an eligible card from your deck.';
    const name = CARD_BY_ID[card.definitionId].name + (card.upgraded ? '+' : '');
    if (offer.choice === 'copy') {
      run.gold = offer.gold;
      addPermanentCard(run, card.definitionId).upgraded = card.upgraded;
      log(run, `Copied ${name} for ${echoPress.copyCost} gold.`);
    } else if (offer.choice === 'temper') {
      const matching = offer.cards.filter((other) => other.definitionId === card.definitionId);
      run.hp = offer.hp;
      for (const target of matching) target.upgraded = true;
      log(run, `Upgraded ${matching.length} × ${name} for ${ashKiln.temperCost} HP.`);
    } else {
      const hp = run.hp;
      run.deck = run.deck.filter((c) => c !== card);
      heal(run, offer.hp - hp);
      log(run, `Burned ${name}. Restored ${run.hp - hp} HP.`);
    }
  }
  run.phase = 'map';
}
