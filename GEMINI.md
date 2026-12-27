# Quartis — Workspace Agent Rules (`GEMINI.md`)

Before generating or modifying **any** in-game content, maps, dungeons, puzzles, hazards, enemies, items, Matter Printer recipes, NPC dialogue, UI copy, or visual palettes:

1. **Always read and obey [WORLD_INVARIANTS.md](./WORLD_INVARIANTS.md)** (derived from canonical lore in [STORYPLAY.md](./STORYPLAY.md)).
2. **Always align technical changes with [SPEC.md](./SPEC.md)** (2.5D elevation contract `z = 0, 1, 2`, 60 Hz fixed timestep, invisible touch controls, responsive mobile micro-HUD, and zero-softlock `DungeonLocalState`).
3. **Automatic Documentation Sync (Mandatory Every Change):**
   Whenever you add, modify, or remove gameplay mechanics, engine systems, UI, maps, items, weapons, enemies/bosses, readables, or lore, **proactively update the corresponding specification and lore documents in the same turn** before finishing—the user should never have to ask for a separate documentation pass:
   - **[SPEC.md](./SPEC.md) (Game Engine Spec):** Update whenever engine behavior, runtime loop, physics/elevation, doors/gates, combat/weapons, spawning/AI, input/HUD/pause UI, localization, data schemas, or map/world structure changes.
   - **[STORYPLAY.md](./STORYPLAY.md) (Canonical Lore Bible):** Update whenever canonical narrative elements change—new or expanded factions, regions, villages, named characters/mini-bosses/bosses, story beats, Matter Printer recipes, readable archive lore, or diegetic hardware/weapons.
   - **[WORLD_INVARIANTS.md](./WORLD_INVARIANTS.md) (Distilled Agent Constraints):** Keep in sync whenever `STORYPLAY.md` or core world rules change (new invariants, Failure-Mode mechanics, staging-village tables, lore archive catalog, dungeon artifacts, or diegetic tech definitions).
   - Skip a doc only if the change has zero impact on its scope (e.g., a pure bugfix or internal refactor that leaves engine contracts and lore unchanged).
4. **Non-Negotiable Core Guardrails:**
   - **No Magic (`INV-PHYS-01`, `INV-PHYS-02`):** The *only* unexplained physical law is how antimatter generates negative energy. Everything else is diegetic hard sci-fi (nanotech, EM containment, thermal budgets, chemistry, optics, sub-light physics). Never introduce spells, mana, enchantments, wormhole ship travel, or natural Imperial Stock deposits on Terresla.
   - **Failure-Mode Puzzle Grammar (`INV-FAIL-01..05`):** Ground dungeon puzzles, traps, and boss mechanics in the Five Failure Modes (*Eddy-Hotspot Quench*, *Flux Slip / Asymmetry*, *Spallation & Dusting*, *Hysteresis Creep*, *Dielectric / Liner Arcing*) and their Matter Printer counters.
   - **Terresla Palette & Geology (`INV-ENV-01..03`):** Calm K-type orange dwarf amber daylight, olive/russet/bronze flora, tectonically dead crust with localized mantle plumes (ancient intact basalt tubes & deep karst).
   - **Localization & Archive Contract (`INV-LORE-01..03`):** Keep all player-facing text localizable (`src/i18n/locales/*.ts`); collectible physical readables (`diary`, `book`, `note`, `log`) archive permanently in `PlayerState.readLoreIds`, while informational NPCs never archive into inventory and must be visited in person.
   - **Zero-Softlock Contract:** Dungeon keys live exclusively in `DungeonLocalState[dungeonId].keysHeld`; permanent progression gear lives in `PlayerState.keyTools`.
5. **Version Number Reporting (Mandatory After Any Changes):**
   - `APP_VERSION` in [src/config/game.ts](./src/config/game.ts) (displayed in the Settings screen) tracks the current game version. After making any code or content changes, always print out the current version number (e.g., `Version: v0.9`) in your response.
