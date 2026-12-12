# Dungeon Cartographer

Choose **Dungeon Cartographer** in the game picker, or open `/?game=cartographer`.
A single Lantern Keeper explores the Sunken Archive by drafting rooms onto a square board.
Content includes ten draftable chamber templates, four ordinary enemy types, six relics,
and the Unwritten King. An expedition contains nine rooms including the entrance and king.

## Play

Choose **Relaxed**, **Standard** or **Severe**, then **New expedition** to apply it.
Current rules v3 start with **48**, **36** or **28** maximum life respectively and vary enemy pressure, Brace, healing and the King's guards. The [difficulty contract](../engineering/cartographer-policy.md#tiers-priorities-and-score) owns the exact ladder. The current expedition's tier and effective resources appear beside Lantern Keeper, independently of the new-run selector.

- Move with arrow keys, WASD, the direction buttons, or an adjacent tile. Reach a gold
  doorway in a cleared room, then use **Explore** or **E** to draft a chamber.
- Choose one of three seeded offers. The Surveyor lens adds a fourth offer.
  Rotate to compare routes before placing. Arrows lead to unexplored rooms, numbers
  lead to charted rooms and × marks a blocked door. With no arrows, backtrack after
  the fight to explore from another room. The king's chamber ends the expedition.
- Each offer shows how many enemies you will face and the new threat level.
  Crossing 8 threat adds one damage to each enemy hit starting in that room.
  Enemy positions appear after you place the room. Only placement saves the rotation.
- Select an enemy on the board or in **Enemy intentions**. Selection costs no turn.
  Compare the life shown on **Strike**, **Shove**, **Flare**, **Brace** and the movement
  arrows. Each number includes the red attacks that would still land after you act.
  **Fatal** means you would lose the expedition. Blocked actions explain what prevents them.
- Shoving interrupts the target's attack. Killing it prevents its action. Clearing a
  healing room includes the life you recover, up to your maximum.
- Strike starts at 3 damage. Shove deals 2, plus 2 against an obstacle or 4 into water.
  Flare deals 4 in a clear straight line up to five tiles and costs one focus.
  Brace / Space waits and reduces each incoming hit by the displayed Brace value.
- Rooms seal during combat. Clearing a room restores three focus. Shrines, gardens and
  archives restore the tier-dependent life shown in their description; armories and vaults grant +1 strike damage but add an extra enemy.
- Choose one relic after clearing rooms 3, 5 and 7 (the entrance counts). Effects last
  for this expedition.
- Room 9 is the king's chamber. Defeat him to win. At zero life the expedition ends.
  New expeditions reset all upgrades. There is no permanent progression.

The pacing target is a short 15–20 minute expedition; human completion time and difficulty
are not yet calibrated. The automated policy and browser journey demonstrate completion,
not player enjoyment or balance.

## Save and reproduce

Current v3 expeditions save under `card-workshop.cartographer.v3`. Export/import carries seed, fixed difficulty, rules version, generator version and accepted commands. Historical v1 and v2 expeditions retain their original rules and separate storage slots; v2 preserves its HP-only ladder. **Restore previous expedition** and **Export previous expedition** recover older saves without overwriting another version. Import reconstructs accepted commands rather than trusting a mutable state snapshot; unsupported versions are rejected.

A corrupt save remains stored while an unsaved preview runs, until the player explicitly starts an expedition or imports a valid replay. Storage failure leaves play and export usable.

Room offers, enemy placement and relic offers use independent seeded labels. Combat outcomes
are deterministic. Rotation, selected chambers and relics are recorded decisions.

## Emberwake side dungeon

At Emberwake hero selection, check **Add The Charted Vault** before beginning a journey.
The world seed builds a nine-chamber dungeon with caches and elite patrols. Its entrance is
beside the first cache in Lantern Approach. Interact with the portal to enter and use the
entrance portal to return. It is optional and does not replace campaign wards or bosses.
The developer atlas also lists it for sandbox inspection.

Generated geometry is expanded into the content pack stored in the replay. Loading that
pack or resuming that journey preserves the exact geometry. The checkbox is available for
packs containing the original Briarfen entrance and no existing Charted Vault; imported
expanded packs already include their dungeon. Existing campaigns are unchanged unless a
new journey is explicitly started with the option enabled.

See [map generation](../engineering/map-generation.md) for shared ownership and verification.
