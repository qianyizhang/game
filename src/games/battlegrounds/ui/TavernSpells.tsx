import { SPELL_BY_ID } from '../content/spells';
import { handSize, recruitPrice } from '../domain/spells';
import type { BGCommand, Player, Unit } from '../domain/types';
import { SpellCard } from './SpellCard';
import { MINION_BY_ID } from '../content/minions';
export function TavernSpells({
  player,
  target,
  pending,
  dispatch,
}: {
  player: Player;
  target?: Unit;
  pending: boolean;
  dispatch: (command: BGCommand) => unknown;
}) {
  if (!player.tavern) return null;
  const { offer, hand, nextGold, discount } = player.tavern;
  const wait = pending ? 'Choose a Discover reward first' : undefined;
  const price = offer ? SPELL_BY_ID[offer.definitionId].cost : 0;
  return (
    <section className="tavern-spells" aria-label="Tavern spells">
      <div className="inventory-header">
        <h3>Tavern spells</h3>
        <span>Hand: {handSize(player)}/10</span>
      </div>
      <p className="muted small">Freeze keeps this offer. Spells and minions share hand slots.</p>
      <div className="spell-status" aria-live="polite">
        {nextGold > 0 && <span>Next recruitment: +{nextGold} gold</span>}
        {discount > 0 && <span>Next minion: {recruitPrice(player)} gold · expires this round</span>}
      </div>
      <div className="spell-zones">
        <div>
          <h4 className="visually-hidden">On offer</h4>
          {offer ? (
            <SpellCard
              spell={offer}
              mode="buy"
              disabledReason={
                wait ??
                (handSize(player) >= 10
                  ? 'Hand full'
                  : player.gold < price
                    ? `Needs ${price} gold`
                    : undefined)
              }
              onClick={() => dispatch({ type: 'buySpell', id: offer.id })}
            />
          ) : (
            <p className="small muted">
              Purchased. Refresh or return next round for another offer.
            </p>
          )}
        </div>
        <div>
          <h4>Spell hand · {hand.length}</h4>
          <div className="spell-hand">
            {hand.map((spell) => {
              const effect = SPELL_BY_ID[spell.definitionId].effect;
              let reason = wait;
              if (!reason && effect.type === 'buff') {
                if (effect.zone === 'friendly' && !target) reason = 'Select a friendly minion';
                if (effect.zone === 'board' && !player.board.length) reason = 'Warband empty';
                if (effect.zone === 'shop' && !player.shop.length) reason = 'Tavern empty';
              }
              if (!reason && effect.type === 'discount' && discount > 0)
                reason = 'Use the current coupon first';
              return (
                <SpellCard
                  key={spell.id}
                  spell={spell}
                  mode="cast"
                  disabledReason={reason}
                  onClick={() =>
                    dispatch({
                      type: 'castSpell',
                      id: spell.id,
                      ...(effect.type === 'buff' && effect.zone === 'friendly'
                        ? { target: target?.id }
                        : {}),
                    })
                  }
                />
              );
            })}
            {!hand.length && <p className="small muted">Cast for free or hold for later.</p>}
          </div>
        </div>
      </div>
      {target && (
        <p className="small muted">
          Friendly spell target: <strong>{MINION_BY_ID[target.definitionId].name}</strong>
        </p>
      )}
    </section>
  );
}
