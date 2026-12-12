# Emberwake: player guide

A Diablo II-inspired action RPG study (`/?game=diablo2`). Choose a hero and seed, resupply at the refuge, and explore connected maps.

## Difficulty

Choose a tier before starting. Current campaigns use rules v7:

| Tier     | Incoming hostile damage | Player per-impact ceiling | Life-potion recovery |
| -------- | ----------------------- | ------------------------- | -------------------- |
| Relaxed  | ×0.75                   | Unlimited                 | None                 |
| Standard | ×7                      | 55% of max HP             | 20 seconds           |
| Severe   | ×12                     | 70% of max HP             | 60 seconds           |

The damage multiplier also scales hostile impacts on summoned allies. Player impacts
scale after mitigation, round once, and apply the per-impact ceiling when capped.
Life potions restore 60% of maximum life, but another drink must wait for recovery;
the belt shows the countdown. Mana potions have no added recovery. These settings
create distinct encounter pressure; their measured difficulty and human feel are
still being evaluated.

## Heroes and skills

| Hero                | Play style                      | Skills                                      |
| ------------------- | ------------------------------- | ------------------------------------------- |
| Rook · Barbarian    | Melee cleave and burst movement | Cleave, Leap strike, War cry                |
| Mira · Sorceress    | Ranged elements, crowd control  | Fire bolt, Frost nova, Teleport             |
| Silas · Necromancer | Minion armies, piercing, curses | Bone spear, Raise skeleton, Withering curse |

Start with one skill learned. Skills 2 and 3 unlock at levels 2 and 3. Each level grants 5 attribute points and 1 skill point, restoring life and mana. Raise skeleton requires an unconsumed, non-boss corpse within 5 paces (cap: 5 minions).

## Act structure and regions

Four acts, each featuring **2 outdoor regions and a 3-floor dungeon** (20 regions total):

| Act               | Outdoor regions                       | Dungeon floors 1 → 2 → 3                                                  | Boss               |
| ----------------- | ------------------------------------- | ------------------------------------------------------------------------- | ------------------ |
| Briarfen          | Lantern Approach, Drowned Grove       | Rootbound Catacombs: Root Cellars → Buried Sanctuary → Heart of the Briar | The Briar Widow    |
| Saltreach         | Caravan Reach, Shattered Oasis        | Sunken Glassworks: Sand Cistern → Glass Galleries → Regent’s Vault        | The Glass Regent   |
| Hollow Bells      | Silent Courtyard, Graveyard of Echoes | Ossuary of Bells: Sepulcher Steps → Bell Foundry → Unburied Choir         | The Bellkeeper     |
| The First Furnace | Ashen March, Cinder Crossing          | First Furnace: Slagworks → Chain Galleries → Lucent’s Crucible            | Lucent, Unlit King |

Locate ward stones in outdoor region 2 and dungeon floor 2 to unlock floor 3 stairs and drop boss invulnerability. Bosses drop guaranteed unique loot and ember runes.

## Controls

| Action      | Control                                                                                |
| ----------- | -------------------------------------------------------------------------------------- |
| Move        | WASD / arrows / click reachable terrain                                                |
| Attack      | Click enemy or press Space for nearest target                                          |
| Cast        | Q / E / R or right-click selected skill                                                |
| Interact    | F or on-screen Interact button beside objects                                          |
| Potions     | 1 for Life, 2 for Mana; restores 60% max pool                                          |
| Run / Walk  | Shift or Walk/Run toggle; running consumes stamina                                     |
| Town Portal | T or Town Portal button (usable when no active foe is visible within 8 paces)          |
| Panels      | I (Inventory), K (Skills), J (Journal), M (Minimap), Esc (Pause/Close), F8 (Dev tools) |

The belt sits beside the field on wide screens and below it on smaller screens. With
the field focused, **Space** attacks the nearest visible foe in range. With a button
focused, **Space** activates that button. Tap and release **Shift** to switch between
walking and running. **Shift+Tab** moves focus back without changing pace.

## Loot, inventory, and death

- **Inventory** uses an 8×4 backpack. Built-in items occupy one to six cells. Select an
  item to compare your current stats with the result of equipping it. Choose **Equip**
  to swap. You need space for the old item. Withdraw stashed gear before equipping it.
- **Sockets and runes** are available at the refuge. Select equipped gear to preview
  one ember rune. Weapon runes boost damage, armor runes add armor and all runes add
  elemental resistance up to the hero's cap. Choose **Socket ember rune** to spend it.
- **Death**: Leaves a grave with 25% of carried gold and deducts 10% of current-level XP threshold without demoting level. Equipment remains equipped. Interact with grave to reclaim lost gold.

## Saves, content packs, and sandbox

- **Persistence**: Autosaves locally every 5 simulation seconds to `card-workshop.emberwake.v7`. Export/import portable JSON replays (`emberwake-replay-v7`).
- **Previous campaigns**: V2 through v6 journeys retain their original rules and separate save slots. Continuing an older campaign resumes under its original rules without overwriting v7.
- **Content packs**: JSON-based modding for heroes, skills, loot, and maps. See [package README](../../packages/diablo2/README.md#make-content-mods).
- **Developer sandbox (F8)**: Level 20 testing environment with God mode, map reveal, teleports, and cooldown resets. Saves independently from the campaign (`card-workshop.emberwake.sandbox.v1`).
