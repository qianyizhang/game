import type { Command, StateView } from './types';
type Item = Extract<Command, { type: 'buy' }>['item'];

export const MARKET_ITEMS = ['heal', 'heart', 'boon'] as const;
export const MARKET_PRICE: Record<Item, number> = { heal: 35, heart: 60, boon: 80 };

/** At a fork the player will enter a fresh market, regardless of previous purchases. */
export function purchaseBlocker(
  state: Pick<StateView, 'phase' | 'gold' | 'purchases' | 'player'>,
  item: Item,
): string | null {
  if (state.phase === 'shop' && state.purchases.includes(item))
    return 'Already purchased in this market.';
  if (state.gold < MARKET_PRICE[item]) return 'Not enough gold.';
  if (item === 'heal' && state.player.hp === state.player.maxHp)
    return 'Your health is already full.';
  return null;
}
