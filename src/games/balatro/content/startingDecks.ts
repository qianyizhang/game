export const STARTING_DECKS = {
  classic: { name: 'Classic', cash: 6, discards: 3 },
  deepPockets: { name: 'Deep Pockets', cash: 10, discards: 2 },
  secondWind: { name: 'Second Wind', cash: 2, discards: 4 },
} as const;
export type StartingDeck = keyof typeof STARTING_DECKS;
export const isStartingDeck = (id: unknown): id is StartingDeck =>
  typeof id === 'string' && Object.hasOwn(STARTING_DECKS, id);
