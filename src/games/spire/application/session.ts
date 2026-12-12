import { isSpireCommand } from '../domain/commands';
export { isSpireCommand } from '../domain/commands';
import { spireEvidence } from './evidence';
import { replayCodec, type Rules } from '../../../shared/replay';
import {
  createSpire,
  SPIRE_VERSION,
  PREVIOUS_SPIRE_VERSION,
  transitionSpire,
} from '../domain/game';
import type { SpireState, SpireCommand } from '../domain/types';
import { LATE_EVENTS } from '../content/events';
import { spireScenario } from './scenario';
import { pins } from '../../../shared/contentPack';
import { spirePacks } from '../../../mods/spire';
import { CARDS } from '../content/cards';
import { ENEMIES, RELICS, POTIONS } from '../content/world';

const rules = (version: number): Rules<SpireState, SpireCommand> => ({
  evidence: spireEvidence,
  game: 'slay-the-spire',
  version,
  content: pins(
    {
      cards: CARDS,
      enemies: ENEMIES,
      relics: RELICS,
      potions: POTIONS,
      ...(version >= 4 ? { lateEvents: LATE_EVENTS } : {}),
    },
    spirePacks,
    version,
  ),
  create: (seed) => createSpire(seed, {}, version),
  createPractice: (seed, setup) => spireScenario(seed, setup, version),
  transition: transitionSpire,
  isCommand: isSpireCommand,
});

export const spireSession = replayCodec({
  ...rules(SPIRE_VERSION),
  compatible: [rules(PREVIOUS_SPIRE_VERSION)],
});
export const spireV3 = replayCodec(spireSession.rulesForVersion(3));
