export const LATE_EVENTS = {
  echoPress: {
    name: 'The Echo Press',
    story:
      'The last copper plate is still warm. It can take one more impression, or you can sell it to the scrap dealer outside.',
    copyCost: 60,
    saleGold: 45,
  },
  ashKiln: {
    name: 'The Ash Kiln',
    story:
      'The kiln remembers every pattern fed to it. Stoke it with a little of your life, or burn an upgraded card to take some warmth back.',
    temperCost: 7,
    burnHealing: 15,
  },
} as const;

export type LateEvent = keyof typeof LATE_EVENTS;
export const isLateEvent = (id: string): id is LateEvent => Object.hasOwn(LATE_EVENTS, id);
export function lateEventIds(act: number): LateEvent[] {
  return act === 2 ? ['echoPress'] : act === 3 ? ['echoPress', 'ashKiln'] : [];
}
