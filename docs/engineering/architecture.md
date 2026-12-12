# Architecture and game ownership

The [glossary](glossary.md) defines domain terms. [Independent game rules](decisions/0001-independent-game-rules.md) and [accepted-command reconstruction](decisions/0002-reconstruct-from-accepted-commands.md) record foundational design choices. See [testing policy](testing.md) for verification boundaries.

## Repository organization

The card studies below share a shell. [Emberwake](../../packages/diablo2/README.md), [Dungeon Cartographer](../guide/cartographer.md) and [Night Passage](night-passage.md) retain their own rules and runtime contracts.

`src/games/` owns the three card studies, Dungeon Cartographer and Night Passage. Each keeps its content, domain rules, application adapters and UI together. Game styles live under their owning `ui/` directories; Blindside separates table controls, playing cards and shop styles. `src/styles.css` owns global tokens, element defaults and utility classes; `src/app/layout.css` owns shared shell, panels and collection layouts. Hub styles also live under `src/app/`. The entry point loads shared and card-game sheets; the other games load their sheets with their lazy UI entry points. Responsive rules stay with their owning selectors.

`packages/diablo2/` owns the independently checked Emberwake engine and UI, integrated into the same hub. Its package boundary reflects its own runtime and contracts, rather than requiring every game to become a package. `packages/dcc-workbench` and `packages/workshop-tools` own native authoring and game tooling. The external [Repo Workbench plugin](repo-workbench.md) owns architecture-canvas and development-session review tooling.

`src/engines/` owns cross-game challenge solving and lifecycle checks. `src/games/battlegrounds/experiments/` owns Hearth experiment logic, receipt-envelope parsing and replay inspection beside its game rules and policies. `packages/workshop-tools/hearth/` owns their filesystem CLI entry points, headless bundle entries, worker pool and offline viewer. See the [tools contract](../../packages/workshop-tools/README.md#frozen-hearth-experiments-and-inspector) for current commands. Frozen reports retain their recorded revision, source paths and hashes; reproduction requires that revision.

## The dependency direction

```text
React table ──command──> browser session hook ──> application session
                                                   │
                                                   ▼
                                            domain transition
                                             │           │
                                             ▼           ▼
                                         scoring       content hooks
                                             │
                                             ▼
                                     score steps + new state
```

The domain imports content definitions to interpret IDs. Content imports domain **types** and pure poker helpers without importing `game.ts` or UI. The application layer coordinates domain calls; UI submits commands and renders queries. Browser persistence resides strictly in the React adapter. Rules execute headlessly in Vitest without browser or DOM dependencies.

## Trace a concrete action

1. `Table.tsx` renders hands and selection IDs (temporary UI state).
2. `BlindsideApp.tsx` calls `previewSelection(run, ids)` for card roles and the projected outcome. The preview checks The Five before scoring, uses triggering card IDs to identify held effects, and leaves the RNG and saved run untouched.
3. The Play button submits `{ type: 'play', cards: ids }` through `dispatch` to the browser session hook.
4. `transition()` validates selections and phases, returning a cloned new state or the original state upon rejection.
5. `evaluateHand()` identifies poker hand category by visible hand order.
6. `resolveHand()` applies card enhancements and per-card hooks, then held effects, then whole-hand Jokers from left to right. A committed v6 play records the original table and triggering instance IDs so playback survives a broken card or a later Joker sale. Selection previews request the IDs without the table snapshot. `scoreHand()` and older committed plays retain label-only steps.
7. `transition()` applies results, Jokers growth, glass breakage, and card-zone movements. Surviving blinds refill hands from draw piles.
8. The session codec's `act()` appends successful commands to replay history. The browser adapter persists replay state.

## State ownership

| State                                                                  | Lifetime          | Owner       |
| ---------------------------------------------------------------------- | ----------------- | ----------- |
| Deck, enhancements, Joker growth, hand levels, money                   | Whole run         | Domain      |
| Hand/draw/discard IDs, target, hands, discards, first played hand type | Current blind     | Domain      |
| Shop offers and reroll count                                           | Current shop      | Domain      |
| Seed + PRNG integer + next instance ID                                 | Whole run         | Domain      |
| Accepted commands and rules version                                    | Save/replay       | Application |
| Selected IDs, active tab, new-run dialog                               | Current interface | UI          |

Cards and Jokers use **instance IDs** distinct from definition IDs. Copying creates a new instance ID. Active blind piles never duplicate instance IDs.

## Determinism and persistence

`shared/random.ts` provides seed hashing, a serializable PRNG, and Fisher–Yates shuffling. Rules never access time, global randomness, or browser APIs.

Saves store only seed, rules version, and accepted commands. Imports validate and reconstruct state through the legal transition engine. Corrupted or incompatible saves are rejected. Bump `RULES_VERSION`, `SPIRE_VERSION`, or `BG_VERSION` whenever a rule change modifies command interpretation.

## Engine boundaries

`Hub.tsx` lazily loads game-owned UI entry points on demand. `useLocalGame.ts` handles normal/practice storage; all three card studies share `GameShell.tsx` for navigation, replay file controls and the new-run dialog. Game UI owns temporary selection and restart/import resets. Each game owns its command syntax predicate in `domain/commands.ts`; application sessions compose it with replay reconstruction.

Last Hearth hydrates each lobby mode on its first selection. Visited modes retain normal and practice sessions, including unsaved moves, while inactive rivals remain paused.

### Slay the Spire turn trace

1. `SpireApp.tsx` submits `playCard` with card instance and optional enemy ID.
2. `transitionSpire` clones state and calls `playCard`.
3. The resolver moves the card from hand, resolving effects in order. Played powers and exhausted cards enter distinct zones.
4. Damage applies via `attackDamage` and `hit` against Block and HP. Lethal damage cancels pending enemy actions.
5. `endTurn` executes end-of-turn effects, enemy intents, and resets energy/hand.
6. Persistent run state owns deck and HP; combat state owns temporary cards, energy, enemies, and status effects.

Module ownership:

- `domain/game.ts`: Run progression and command gateway.
- `domain/combat.ts`: Effect resolution, zones, and turn boundaries.
- `domain/enemies.ts`: Intent selection and enemy reactions.
- `domain/map.ts`: Node routing and encounter pools.
- `domain/rewards.ts`: Card choices, relics, and shops.
- `domain/state.ts`: Cloned transitions and seeded RNG.

### Last Hearth round trace

1. `recruitAction` enforces economic constraints: costs, pool capacity, triples, and Discover.
2. The shared pool owns unallocated copies; boards, hands, and offers own allocated copies.
3. The `endRecruit` command calls `combatRound` for bot turns, then `resolveLobbyCombat` triggers end-of-recruit effects and delivers paired boards to `resolveCombat`.
4. Combat resolver executes simultaneous attacks, damage, and death queues using isolated combat copies.
5. Post-combat applies hero damage, fatigue, and eliminations. Temporary combat modifications never mutate recruitment boards.
6. UI replays immutable animation frames. Advancing frames is local UI state; round progression is an authoritative command.

## State isolation matrix

| State             | Blindside                               | Slay the Spire                                  | Last Hearth                                        |
| ----------------- | --------------------------------------- | ----------------------------------------------- | -------------------------------------------------- |
| Persistent        | Deck, money, Jokers, hand levels        | HP, deck, relics, gold, potions, map            | Hero HP, tier, board, hand, supply ownership       |
| Encounter-local   | Draw/discard, played hands, blind score | Combat card copies/zones, status, Block, energy | Isolated combat copies, attack sweeps, death queue |
| Presentation-only | Card selection, inspector tab           | Target selection, inspector tab                 | Selected unit, playback frame and speed            |

Rules code never imports UI, storage, DOM, clock, or global randomness. Replay state is reconstructed from validated commands.

## Workshop shared layers

### Loaded asset ownership

`shared/three/lifetime.ts` owns exclusive loaded-model adoption and idempotent cleanup.
It retains original materials, stops and uncaches the model's mixer, releases owned
resources, and disposes arrivals after closure. Independent cleanup failures are
reported without skipping remaining releases. DCC viewers and the Night Passage hero
use this module; cameras, playback clocks, motion selection and scene composition
remain with their owning presentation modules.

DCC batches adopt each model when it arrives. Readiness waits for the complete batch;
a failure closes asset ownership immediately, releasing completed models and future
arrivals while the failure message and source downloads remain available. Viewer
teardown has its own lifetime so batch failure does not remove the recovery interface.
Shared disposal includes mesh, line and point resources, including grid and trajectory
helpers. Borrowed viewer materials remain separately owned. A cloned enemy instance
must release only its private resources; whole-model disposal would also release its
template's shared geometry and textures.

Night Passage's `presentation/scene/skeletal.ts` owns the enemy and guardian template
libraries, private asset instances, animation actions and hit-emission restoration.
It shares geometry and textures while isolating skeletons, materials and sampled poses.
Ordinary-enemy timing and archer arrow visibility remain in `enemies.ts`; guardian
enrage inference and regional pooling remain in `guardians.ts`. Pose sampling starts
only after an instance is ready. Hero sockets, armory reparenting and static environment
kits retain their separate ownership; they are not forced into the cloned-instance path.

### Existing shared modules

- `shared/usePlaybackClock.ts`: Presentation clock shared by resolution and combat players, without command dispatch. Timeline identity resets playback; reallocating a frame array does not.
- `shared/Playback.tsx`: Resolution controls and result reveal over immutable domain frames. Last Hearth keeps its own combat view and controls on the shared clock.
- `shared/replay.ts`: Validated replay reconstruction and practice envelopes.
- `mods/*.ts`: Local TypeScript content packs. `shared/contentPack.ts` validates packs and enforces checksums.
- `games/*/application/evidence.ts`: Records transitions into lightweight summaries for analysis.
- `WorkshopTools`: Houses `PracticeLab`, `ModsPanel`, and `EvidencePanel`.
