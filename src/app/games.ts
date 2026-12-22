/** Navigation identity only. Replay formats and save keys remain game-owned. */
export const GAME_METADATA = {
  balatro: { name: 'Blindside', workshopTools: true },
  spire: { name: 'Slay the Spire', workshopTools: true },
  battlegrounds: { name: 'Last Hearth', workshopTools: true },
  cartographer: { name: 'Dungeon Cartographer', workshopTools: false },
  diablo2: { name: 'Emberwake', workshopTools: false },
  'night-passage': {
    name: 'Night Passage',
    workshopTools: false,
  },
} as const;

export type GameId = keyof typeof GAME_METADATA;

export function canonicalGameId(value: string | null): GameId | null {
  switch (value) {
    case 'blindside':
      return 'balatro';
    case 'hearth':
      return 'battlegrounds';
    case 'emberwake':
      return 'diablo2';
    default:
      return value && Object.hasOwn(GAME_METADATA, value) ? (value as GameId) : null;
  }
}
