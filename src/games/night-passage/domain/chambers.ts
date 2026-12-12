import { CHAMBERS_PER_REGION, REGIONS } from './content';
import { chamberLayout } from './chamber-content';
import { DIFFICULTY } from './contracts';
import type { Room, Reward, LayoutId, StateView } from './types';

type Location = Pick<StateView, 'region' | 'chamber'>;
export const ENTRY_POINT = { x: 480, y: 470 } as const;

export function nextChamber({ region, chamber }: Location): Location {
  return chamber === CHAMBERS_PER_REGION - 1
    ? { region: region + 1, chamber: 0 }
    : { region, chamber: chamber + 1 };
}

/** Terrain and wave count are public. Positioning each wave still requires a live encounter. */
export function planChamber(state: Location, reward: Reward, layoutId: LayoutId = 'court'): Room {
  const boss = state.chamber === CHAMBERS_PER_REGION - 1;
  const safe = !boss && (reward === 'shop' || reward === 'fountain');
  const layout = boss || safe ? null : chamberLayout(layoutId);
  const hazardSites = boss
    ? [
        { x: 260, y: 390, offset: 0 },
        { x: 700, y: 230, offset: 145 },
      ]
    : (layout?.hazards ?? []);
  return {
    name: boss
      ? REGIONS[state.region].boss
      : `${REGIONS[state.region].name} · ${layout?.name ?? (reward === 'shop' ? 'Market' : 'Quiet spring')}`,
    ...(layout ? { layout: layout.id } : {}),
    reward,
    boss,
    wave: 1,
    waves: boss
      ? 1
      : (state.chamber === 0 && state.region === 0 ? 1 : 2 + Number(state.region > 1)) +
        Number(reward === 'trial'),
    pillars: layout?.pillars.map((pillar) => ({ ...pillar })) ?? [],
    hazards:
      state.region === 0 && state.chamber === 0
        ? []
        : hazardSites.map((site) => ({
            ...site,
            radius: state.region === 2 ? 60 : 46,
            kind: REGIONS[state.region].hazardKind,
          })),
  };
}
export function waveSize(region: number, room: Pick<Room, 'boss' | 'reward'>): number {
  if (room.boss) return 1;
  if (room.reward === 'fountain' || room.reward === 'shop') return 0;
  return Math.min(5, 2 + region + (room.reward === 'trial' ? 1 : 0));
}

export function springHealing(difficulty: StateView['difficulty'], boss: boolean): number {
  return Math.round((boss ? 25 : 35) * DIFFICULTY[difficulty].healing);
}

export function entryHealth(
  state: Pick<StateView, 'difficulty' | 'player'>,
  room: Pick<Room, 'boss' | 'reward'>,
) {
  const { hp, maxHp } = state.player;
  if (!room.boss && room.reward !== 'fountain') return hp;
  return Math.min(maxHp, hp + springHealing(state.difficulty, room.boss));
}
