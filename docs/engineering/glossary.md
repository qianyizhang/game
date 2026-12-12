# Card Workshop vocabulary

Canonical meanings for the workshop and its games. Read the relevant context when naming a feature, interface or test; the same word can have a different role in another game.

For reader-facing explanations, diagrams and searchable abbreviations, use the [visual glossary](../guide/glossary.md). This document remains the canonical vocabulary for development.

## Workshop play and replay

**Run**: One seeded playthrough under one game's rules, from its starting position to an ending. A Last Hearth run contains a lobby.

**Replay**: The starting identity and accepted decisions needed to reconstruct a run. A replay can describe an unfinished run as well as a completed one.
_Avoid_: Recording, when referring to reproducible game decisions rather than video.

**Accepted command**: A requested game action that the rules permit and apply. A rejected request is not part of the replay.

**Practice scenario**: A chosen starting situation for exploring decisions separately from normal progression.
_Avoid_: Normal run, when referring to a custom starting situation.

**Challenge**: A fixed, versioned puzzle with a starting situation, permitted actions and an explicit objective.

**Challenge attempt**: One playthrough of a challenge, including accepted decisions and any explicit early ending. A completed attempt can fail its objective; completion and success are different meanings.

**Practice branch**: An alternative continuation from a reconstructed decision point in a practice run or challenge attempt.
_Avoid_: Rewind, when suggesting that a committed normal run can be undone.

**Content pack**: A named collection of game definitions and effects that changes the available content. Its identity is part of determining whether a replay can be reconstructed.

## Policy play

**Policy**: A player's decision rule, choosing action proposals from permitted observations and its own remembered history.
_Avoid_: Engine, when referring to player decision making rather than authoritative game transitions.

**Player environment**: The boundary through which a policy observes the game and submits actions under declared information and control constraints.

**Policy observation**: The information a policy is allowed to receive at a decision point. It differs from the evaluator's complete game information.
_Avoid_: Full state, when referring to a policy's permitted view.

**Evaluator**: The owner of episode setup, execution budgets, exact outcomes and evidence, including information withheld from the policy.

**Policy episode**: One bounded attempt by a policy under fixed game, difficulty, information and control conditions. It can end in a game outcome, a budget stop or an execution error.

**Policy rollout**: A policy episode's recorded observations, decisions and consequences, linked to its accepted-command replay and result.
_Avoid_: Replay, when referring to the full policy evidence rather than game reconstruction alone.

**Decision trace**: The ordered record linking policy inputs and proposals to accepted or rejected actions, with available decision diagnostics.

**Information boundary**: The declared separation between information available to a policy and information retained by the evaluator. An information-boundary violation occurs when a policy receives or uses withheld information.

**Gameplay difficulty**: A declared configuration of game pressure, resources or opponents, held fixed for an episode and distinct from the player's strategy or control budget.

## Blindside

**Starting deck**: A choice of opening bankroll and base discards per blind. All choices start with the same cards.

**Blind**: One scoring encounter with a target and any applicable restrictions.

**Selected cards**: The cards submitted together for a poker play. The scoring cards can be a subset of them.

**Scoring cards**: The cards that contribute to the recognized poker hand and its per-card scoring stage.
_Avoid_: Selected cards, when referring only to scoring membership.

**Held cards**: Cards remaining in hand during a play's resolution; their held effects are distinct from played-card effects.

## Slay the Spire

**Permanent deck**: The cards carried between encounters, including their lasting upgrades.

**Combat card**: An encounter-local card instance occupying a combat zone. Its temporary properties do not redefine the permanent deck.

**Card choice**: A pending selection that must be resolved before the interrupted card effect can continue.

## Last Hearth

**Lobby**: The eight seats sharing recruitment supply and competing for final placement.

**Recruitment board**: A seat's warband between battles, including lasting recruitment changes.
_Avoid_: Combat board, when referring to the persistent warband.

**Combat copy**: A unit's battle-local representation. Wounds, consumed shields and summoned combat units do not become recruitment changes.

**Shared supply**: The finite recruit copies distributed among the pool, offers, hands, boards and pending choices.

**Arena journal**: A Last Hearth arena replay containing accepted actions for every seat, including rivals.

## Art and evidence

**Artwork revision**: One preserved version of an illustration, linked to its
source attempt and any known parent artwork. A revision can remain a source study
without being suitable for a game slot.

**Art attempt**: One generation request or deliberate authoring pass, including its
settings and outcome. A packed attempt can yield several artwork revisions; a
failed attempt may yield none.

**Game art selection**: The artwork revision chosen as a game slot's default.
Selecting an older revision is a rollback, not a new generation or a rewrite of
its historical acceptance.

**Asset recipe**: Maintained procedural instructions and named parameters for constructing
an editable asset candidate. A recipe is part of the asset's authored source material.

**Delivery master**: The accepted, saved artist source from which a particular asset
revision is exported. Rebuilding a recipe produces a candidate for comparison with this master.

**Detail stage**: An authoring pass for form, anatomy, structural detail, or fine surface
finish. Detail stages describe refinement rather than runtime mesh simplification.
_Avoid_: LOD, when referring to successive authoring passes.

**Rig family**: A group of characters with compatible anatomy and motion conventions,
allowing defined animation reuse and retargeting.

**Character**: An individually authored creature with its own appearance, proportions,
and fitted rig. Multiple characters can belong to the same rig family.

**Motion clip**: An authored movement with a defined source rig, duration, loop behavior,
and contact intent. Reusing a clip preserves its source identity.

**Scene trajectory**: The movement and heading of a character through its surroundings,
separate from the character's local body performance.

**Contact phase**: An interval during a motion in which named parts support the body,
either through a planted contact or a changing rolling contact.

**Motion marker**: A named instant in an authored performance, such as contact or recovery.
A marker describes presentation timing; it does not decide a game's outcome.

**Motion evaluation**: Evidence-based assessment of a performance against explicit timing,
mechanical and perceptual criteria. Measured findings and reviewer judgments remain distinct.
_Avoid_: Motion critic, when naming the assessment rather than a reviewer.

**Motion plausibility**: The perceived coherence of anatomy, weight, support and coordination
within the intended style. Plausibility alone does not establish fidelity to real behavior.

**Reference fidelity**: Agreement with an identified external behavior or visual reference,
under stated comparison conditions.
_Avoid_: Authenticity, when no specific reference or intended meaning has been identified.

**Retarget profile**: The correspondence and corrections used to transfer a source
motion clip onto a particular character's fitted rig.

**Study**: One named artwork explored in the gallery, with its own physical interpretation and intended gesture.

**Asset delegation protocol**: The agreed roles, handoffs, review authority and resource limits governing collaborative native-asset authoring.
_Avoid_: Strategy, when referring specifically to these operating rules.

**Asset delivery pipeline**: The technical sequence that turns an artist source into a verified candidate and a published asset release.
_Avoid_: Delegation protocol, when referring to export and publication machinery.

**Native asset trial**: One bounded execution of the asset delegation protocol for a single study, from baseline preparation through a recorded accepted or unfinished outcome.
_Avoid_: Batch, when referring to one subject's trial.

**Asset work package**: A bounded authoring assignment within a native asset trial, with an identified scope, attachment or motion interfaces and acceptance criteria. A trial may contain more than one package.
_Avoid_: Trial, when referring only to one assignment within it.

**Artist source**: The editable artwork from which a delivered model is produced.
_Avoid_: Delivered model, when referring to the editable authoring source.

**Asset candidate**: An isolated proposed revision with its source, delivered model and review evidence, awaiting a promotion decision.
_Avoid_: Release, when the revision has not been promoted.

**Asset release**: An immutable delivered-model revision and its provenance, identified independently of whichever release is currently selected for consumers.

**Asset lifetime**: The period during which a consumer owns loaded presentation resources and is responsible for releasing them. A displayed instance can borrow resources whose lifetime belongs to a shared asset.

**Asset instance**: One displayed copy of an asset, with its own pose and presentation state. Instances can share resources while remaining independently controllable.

**Delivery receipt**: The provenance record linking a delivered model to the source and checks that produced it.

**Technical verification**: Evidence that rules, interaction or delivery contracts hold under stated checks. It does not establish visual quality or user acceptance.

**Visual review**: Inspection of the artwork's gesture, structure, materials and presentation in actual views.

**Trial orchestrator**: The agent coordinating ownership, scheduling, handoffs and resource limits for a native asset trial. Coordination alone does not grant visual acceptance authority.

**Art director**: The agent accountable for a study's visual scope, representation, construction direction and final visual acceptance. This role may be separate from the trial orchestrator.

**Construction prototype**: A bounded editable native example proving a difficult anatomical transition within the whole creature and its motion before broader authoring proceeds.

**Art-direction acceptance**: The art director's explicit decision that an identified candidate's exact source, delivery and evidence meet the visual and delivery gates for integration. It is distinct from technical verification, independent reviewer clearance and user approval.

**Parent acceptance**: Art-direction acceptance when the parent also serves as art director. It is a visual judgment, distinct from coordination authority.

**User approval**: The user's explicit acceptance of a result or direction. An author's favorable review is not user approval.

## Session review

**Delegation parent**: The session that assigned work to another session. Delegation alone does not establish that prior conversation or usage was copied.

**Fork origin**: The session from which a new session branched with inherited history. It can differ from the delegation parent.

**History base**: The session whose recorded history a continuation explicitly inherits. It identifies history ancestry, not who assigned the work.

## Meaning authorities

Definitions consolidate existing behavior from [architecture](architecture.md), [challenges](../guide/challenges.md), [arena contracts](../guide/hearth-arena.md), the [art rulebook](../art/art-direction.md), [native asset migration](../art/migration.md) and the [asset delegation protocol](../art/delegation.md). Detailed mechanics and implementation remain in those documents and the owning game. Sharpen definitions as actual ambiguities arise; keep implementation procedures out of this glossary.

## Trace analysis

**Recorded evidence**: Observable messages, operations, outputs and references retained from a source history. It does not include an inferred explanation of private reasoning.

**Curation**: Authored selection and interpretation of recorded evidence, including episodes, artifact associations, assessments and lessons. A session can be reviewed without curation.

**Episode**: A curated request, work and assessment cycle supported by exact evidence references. It may span multiple recorded turns or sessions.

**Trace action**:
An observable operation shown together with its linked inputs, native executions and outputs. Its source records keep their separate identities; matching text alone does not establish an execution link.
_Avoid_: Record, tool wrapper

**Session**: One recorded Codex conversation with a stable identity and its own ordered history. A child session is a separate conversation linked to its parent.
_Avoid_: Actor, when counting conversations; turn, when referring to a whole conversation.

**Turn**: One recorded unit of work within a session, containing the messages and actions associated with that unit.

**Source position**: A record's position in its own source, such as a physical JSONL line. Positions from different sessions do not form one shared sequence.

**Goal continuation**: A runtime-provided request to continue an existing objective, distinct from a newly authored user request.

**Auto-review**: Approval-review activity identified by its recorded review-session metadata or approval-assessment envelope. Its presence in a log does not establish which context a different model received.

## Emberwake

**Act**: One chapter of the lantern story, owning a connected set of regions, shared ward objectives and one final boss.

**Region**: A named explorable area with its own persistent enemies, loot, exploration and objectives. It owns one map and belongs to one act.

**Map**: A region’s terrain layout: variable-size tile grid, rooms, paths, terrain patches and landmarks. Use region for the place, map for its geometry.

**Dungeon**: A named group of regions arranged as connected numbered floors within an act.

**Level / floor**: A numbered vertical layer of a dungeon. Character level remains the separate experience progression term; use floor in travel labels.

**Region portal**: A named connection to another region, with an explicit arrival portal. Stairs are region portals; ward and boss requirements can seal a connection. A town portal instead preserves the hero’s exact return position.

**Ward**: A region objective belonging to an act. All act wards must activate before its final boss becomes vulnerable and its deepest stair opens.

**Refuge**: The safe town where a hero heals, purchases supplies, stores loot and travels to unlocked acts.

**Attuned waypoint**: A discovered travel point that remains available from the refuge during the journey.

**Ember rune**: Loot consumed to improve an equipped item's available socket.

**Grave**: The field location holding recoverable gold after a hero's death. It does not hold the hero's equipment in this baseline.

## Dungeon Cartographer

**Chamber**: A room design offered during an expedition, including its terrain, doorways and reward.

**Frontier**: An unexplored doorway leading to an empty place on the expedition board.

**Room draft**: The offered chambers from which the player chooses one to rotate and attach at a frontier.

**Intent**: An enemy's announced action for the next turn, including the exact tiles threatened by an attack.

**Threat**: The expedition's accumulated danger from attached chambers. At eight threat, enemies deal one additional damage per hit.

**Relic**: A lasting ability chosen during an expedition, lost when that expedition ends.

## Night Passage

**Passage**: One attempt to cross four regions, ending in escape, death, or a voluntary return to the quay.

**Region**: A stretch of the passage containing eight chambers and a guardian in its final chamber.

**Chamber**: One encounter or safe stop. Its reward and combat layout are announced before entry.

**Layout**: A chamber's arrangement of cover, hazard sites and reinforcement positions. It stays fixed across the chamber's waves.

**Patron**: A god who offers blessings during a passage.

**Boon**: A patron's temporary blessing. Attack, special, dash, cast, and call each hold one boon; a different boon in the same slot replaces it.

**Duo**: An additional blessing sustained by two different patrons' equipped boons.

**Rune**: A persistent unlock selected at the quay to shape the next passage's starting loadout. A loadout binds up to two runes.
_Avoid_: Boon, when referring to a starting rune.

**Cast**: A rechargeable spell with three stored uses.

**Call**: A god's charged ultimate, available only after accepting its boon.

**Ash**: Progression currency earned during a passage and banked on returning to the quay.

**Chronicle**: The remembered sequence of passages and quay decisions, including an unfinished passage.

**Passage score**: Points earned for cleared combat chambers and escape, with a finishing-time bonus in current chronicles. Original rules-4 chronicles retain their original score; returning to the quay closes the passage score.

**Control preset**: A player's observation, decision-work and control-change limits, independent of the passage's gameplay difficulty.

**Work unit**: One metered tactical entity visit, candidate evaluation or geometry check performed by a supplied policy. It measures declared decision work rather than elapsed CPU time.

**Difficulty**: The passage's declared encounter-pressure and healing tier: Standard, Veteran or Ordeal. A tier stays fixed throughout its passage.

**Speed bonus**: Additional escape points determined by executed combat time, including delayed controls and excluding pauses and safe decision screens.

## Repo Canvas

**Architecture map**: A shared description of a repository's responsibilities and relationships, organized into nested modules. It can describe observed code or a proposed design; those claims remain distinct.

**Scope**: The module whose immediate internals are currently visible on the canvas.

**Source reference**: A repository-relative file associated with a module as supporting evidence or an inspection entry point.

**Annotation**: A human or agent note attached to a stable module identity, independent of its canvas position.

**Map proposal**: An agent's candidate architecture map awaiting human review before it becomes a draft.
