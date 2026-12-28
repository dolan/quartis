# Quartis — Engine Specification (`SPEC.md`)

> **Document Scope — What Goes Where:**
> * **`SPEC.md` (this file):** Technical engine architecture, runtime loop, 2.5D physics & tile contract, input systems, HUD & modal UI mechanics, readable/NPC interaction rules, fog-of-war map rendering, localization (`i18n`) system, data schemas, and world connectivity structure.
> * **[WORLD_INVARIANTS.md](./WORLD_INVARIANTS.md):** Hard-sci-fi physical laws ("No Magic"), the Five Failure Modes, Terresla planetary/biome palettes, society/factions, canonical NPCs, Matter Printer recipes, story beats, and the Lore Archive content catalog.
> * **[STORYPLAY.md](./STORYPLAY.md):** Source narrative worldbuilding bible.

---

## 1. Overview & Goal
**Quartis** is a single-player, 3/4 top-down 2.5D action-adventure RPG fusing Zelda-like real-time timing combat, exploration, and puzzles with classic ARPG XP leveling, rare loot drops, Matter Printer progression, and rebirth.

**Current Status:** Playable multi-region world (`72` interconnected maps) rendered with lore-authentic `32×32` 3/4 top-down PixelLab pixel-art sprites and biome/underworld terrain tiles (`public/assets/`, preloaded via `src/render/SpriteAssets.ts` and rendered in `src/render/Sprites.ts` and `src/render/Renderer.ts`, with automatic headless/loading vector fallbacks):
* **Characters & Walk Cycles (`public/assets/sprites/chars/`):** 4-directional cardinal sprites (`south`, `north`, `east`, `west`) for Male & Female Protagonists (including 4-frame directional walk animations), Terresla Colonist Engineers, Syndicate Raiders, 5 distinct Mini-Bosses (*Vanguard Lancer Voss*, *Corsair-Quartermaster Vane*, *Kiln-Warden Korv*, *Warden-Subcommandant Sael*, *Relay Praetorian Halvek*, `40×40`), Final Boss *Syndicate Warlord* (`44×44`), *Russet Shard Stalkers*, *Basalt Mites*, *Basin Leviathans*, *Kiln Drones*, and *Karst Sentinels* (`36×36`), with offscreen cached pure-white hit-flash silhouettes.
* **Utility Stations, Props, Pickups & Readables (`public/assets/sprites/props/`):** 27 transparent pixel-art props including Nanite Matter Printers, Nanite Fuel Dispensers, Field Kitchens, Lattice Relay Consoles, armed *Quench-Cascade Scuttle Charge* canisters (`prop_scuttle_charge`), closed/open Supply Footlockers, unified `96×96` split-layer multi-tile Olive/Russet/Bronze Terresla Trees (bottom `96×32` trunk/roots on `z = 0` + upper `96×64` overhanging canopy on `z = 1` with proximity walk-under translucency), Olive/Russet/Bronze Terresla scrub flora, Cyan/Amber/Violet Quartis Crystal spires, Goldsmith Scrip, Meteors, Astral Orbs, Access Keycards, Salvage Canisters, Syndicate Particle Lances, Roadside Signs, Captain's Watch Diary, Technical Manuals, Data-Slate Field Logs, and Engineering Notes.
* **Biome, Architectural & Underworld Terrain Tiles (`public/assets/tiles/`, `src/render/TerrainAutotile.ts`):** 27 seamless `32×32` pixel-art terrain & structural textures (*Amber Grass*, *Forest Moss*, *Wetland Marsh*, *Badlands Dirt*, *Mountain Basalt*, *Volcanic Ash*, *Karst Slate*, *Village Cobble*, *Interior Deck*, *Basalt Floor*, *Aquatis Metal*, *Relay Deck*, *Road Stone*, *Deep Water*, *Molten Lava*, *Stone & Metal Bulkhead Walls*, *Plateau Cliff Rock*, 4 *Colonial Roof* variants, *Building Facade Windows*, *Timber-Iron Bridge Planks*, *Stone Stairs*, *Underworld Shaft Hatch*, and *Locked Bulkhead Doors*) plus transparent architectural/interior sprites (*Support Pillars*, *Building Doorways*, *Settlement Gate Archways*, *Busbar Breaker Switches* ON/OFF, and *Cot / Workbench / Locker* furniture). `TerrainAutotile.ts` eliminates checkerboard tile repetition via deterministic per-tile spatial hashing (`tileHash`), randomized flip/rotation on organic ground, sparse biome micro-details (pebbles, tufts, slab wear, basalt micro-cracks), and 8-way neighbor-aware organic multi-tile edge notching & corner rounding for **Water pools** (wet banks, turquoise shallow shelf, broken shoreline foam, inner-corner coves, and pixel-art wave crests), **Lava pools** (jagged cooled basalt rims, glowing ember lips, and swelling magma bubbles/slag flecks), and **Roads / Village Plazas** (notched borders blending cleanly into surrounding terrain).

---

## 2. Tech Stack & Runtime
* **Language, Build & Tests:** TypeScript + Vite + Vitest (zero heavy game-engine dependencies). Configured with relative `base: './'` and `build.outDir: 'docs'` (`vite.config.ts`), `import.meta.env.BASE_URL` static asset resolution (`src/render/SpriteAssets.ts`), and `public/.nojekyll` so GitHub Pages publishes directly from the repository's `docs/` folder.
* **Renderer:** DPR-aware HTML5 2D Canvas (`imageSmoothingEnabled = false`) with integer logical zoom scaling (`scale = clamp(1..3, floor(min(vw, vh) / 280))`).
* **Game Loop (`src/engine/GameEngine.ts`):** Fixed-timestep simulation (`60 Hz`, `dt = 1 / 60`, clamped `MAX_FRAME_DT = 0.1 s`) decoupled from `requestAnimationFrame` rendering. Simulation freezes completely while a Modal Dialog, Multi-Page Readable, or Zelda Pause Screen (Inventory / Archive / Map) is open.
* **Camera (`src/render/Camera.ts`):** Centered on the player, clamped to map bounds, and snapped to integer logical pixels.
* **Title Screen & Main Menu (`src/ui/TitleScreen.ts`, `public/assets/title-bg.jpg`):** Full-screen atmospheric title sequence rendered over Terresla key art (Charterdown drydock, Dead Drop relay dish, The Flank shield volcano under K-type orange dwarf twilight) with `quartis-theme-song.mp3`. Provides **New Game**, **Load / Save** (3-slot Colony Ledger), **Sound Settings** (independent Music & SFX On/Muted toggles, 0–100% Volume sliders persisted in `localStorage`, and live `APP_VERSION` badge), and live **Character Gender Toggle** (`Male` / `Female` sprite preview, identical stats). Players can return to the Title Menu anytime via the toolbar `Title Menu` button to resume or save.
* **SNES-Style Opening Intro & Victory Cutscenes (`src/ui/IntroSequence.ts`, `src/ui/VictorySequence.ts`, `public/assets/intro/`, `public/assets/ending/`):** Retro 1990s cel-shaded anime freeze-frame montages over `quartis-theme-song.mp3` navigable via D-Pad, Keyboard, Mouse, or Touch (and launchable anytime from the dev-mode scene selector):
  * **Opening Prologue (`IntroSequence`):** Plays on **New Game** (with `Skip ⏭` support) across 4 stills (*The Last Clean Wafer*, *The Captain's Mistake*, *Stranded on Terresla*, *The Watch Passes to You*).
  * **Victory Sequence (`VictorySequence`):** Plays when activating Dead Drop's Primary Lattice Relay Console (`role: 'relay_console'`) with `aperture_grade_housing` installed, across 4 stills (*The Pinhole Opens*, *The Star-Charts Return*, *Putting Everyone to Bed*, *The Long Burn Home*) plus a final *FIN • Colony Debrief* stats card.
* **Region Music (`src/audio/MusicManager.ts`):** Loops MP3 themes from `public/assets/music/` (`quartis-theme-song.mp3` on the Title Screen, 4 contiguous Terresla Overworld macro-region themes: `terrelsa.mp3` for central Amber Grasslands & Canopy Forests, `coastal.mp3` for eastern Sumpwell Wetlands & Coastline, `mountains.mp3` for the northern Volcanic/Mountain/Highland rim, and `rocky-plains.mp3` for Badlands & Karst rocky plains; `safe-town.mp3` for safe villages & building interiors, `boss-fight.mp3` when engaged with any Mini-Boss or Main Area Boss, `stratoa.mp3`, `aquatis.mp3`, `magmasa.mp3`, and `quartis.mp3` for Quartis Depths / Dead Drop). Keeps the same track playing seamlessly across same-region transitions, crossfades (`650 ms`) on region/boss/title transitions, unlocks automatically on the first user gesture, and persists mute (`quartis.music.muted`) and volume (`quartis.music.volume`).
* **Sound Effects (`src/audio/SfxManager.ts`, `public/assets/sfx/`):** Zero-dependency Web Audio API SFX engine (`35` MP3 cues) with decoded `AudioBuffer` caching for zero-latency polyphony, subtle pitch jitter, spam throttling, and safe headless Node no-op fallback. Covers melee blade swings, 360° Charged Spin Cleave charge-ready & release, collimated particle beam fire & low-nanite misfire, Magnetic Grapple-Reel launch/reel, enemy hits/defeats, archetype-classified player damage (`beam`, `bite`, `touch`), surface-aware seamless walking footstep loops (`step-aquatis.mp3` echoing concrete room footsteps in Aquatis, `step-dungeon-stone.mp3` for stone/basalt dungeons & settlements, `step-overworld.mp3` for Terresla dirt/grass), 2.5D ledge hops & pit falls, non-border portal transitions, Five Failure Mode hazard shocks/bursts, busbar breakers, bulkhead unlock/denied feedback, chest opens, common/rare loot & artifact chimes, healing, level-up fanfare, Matter Printer fabrication, shop/refuel chimes, weapon switching, lore page turns, Colony Ledger save/load sync, Dead Drop Lattice relay ping, and player defeat power-down. Persists mute (`quartis.sfx.muted`) and volume (`quartis.sfx.volume`).

---

## 3. World, Grid & 2.5D Elevation Contract
* **Tile Size:** `32×32` logical pixels.
* **Movement (`src/systems/Physics.ts`):** Free-pixel 8-directional normalized velocity, 4-way cardinal facing lock, axis-separated sliding collision with gentle corner-nudge assist.
* **Elevation Layers (`z = 0, 1, 2`):** Every dynamic entity (player, enemy, NPC, readable, projectile, drop, chest) stores its current `z`. Entities on different `z` layers do **not** collide, aggro, damage, or collect pickups across layers.
* **Tile & Transition Rules (`src/world/TileMap.ts`):**
  * **Walls, Cliffs, Pillars, Water, Lava, Flora, Crystals, Buildings, Furniture:** Block movement on their own `z` layer.
  * **Walk-Under Tree Canopies (`tree_trunk` on `z = 0`, `canopy` on `z = 1`):** Entities at `z = 0` collide with trunks and walk freely *underneath* translucent overhanging `z = 1` canopies.
  * **Stairs (`stairs`):** Bidirectional `lowZ <-> highZ` transitions at tile midpoint (`progress >= 0.5`) with stair-aware neighbor checks.
  * **One-Way Ledges (`ledge`):** Block from below; stepping off in `dropDir` triggers a `0.28 s` parabolic hop arc (`20 px` peak) rendered on `fromZ` until landing at `z - 1`.
  * **Unrailed Pit / Shaft Drops (`pit`):** Open vertical shafts or broken-railing drops visually distinguished from safe railed bridges by hazard stripes and deep drop shadows. Stepping or getting knocked into a `pit` triggers a `0.36 s` fall animation:
    - *Player Fall:* Deducts `20%` of `maxHp` (minimum `4` HP; non-lethal unless HP reaches `0`) and respawns the player at the room's last safe grounded anchor with brief recovery i-frames (`900 ms`).
    - *Two-Way Knockback:* Heavy player knockback (Charged Spin Cleave, Magnetic Railgun, Grapple-Reel yank) can shove non-flying enemies into open `pit` shafts for instant platform-clear defeats (awarding full XP & drops at the player's safe ledge), while enemy knockback can threaten the player near open edges.
  * **Overpass Bridges (`bridge`, `pillar`):** Walk under at `z = 0` (occluded, colliding with pillars) or over at `z = 1` (colliding with `4 px` railings).
  * **Doors & Bulkheads (`door`):** Four strictly separated gate mechanisms:
    1. *Dungeon-Local Key Door:* Consumes `dungeonLocalState[dungeonId].keysHeld` (**Zero-Softlock Rule**).
    2. *Switch-Gated Blast Bulkhead (`requiredSwitchId`):* Opens when `dungeonLocalState[dungeonId].triggeredSwitches` contains `switchId`.
    3. *Phase-Key Containment Bulkhead (`requiredKeyTool`):* Opens when permanent `playerState.keyTools` contains `requiredKeyTool` (never consumed; prevents sequence-breaking final bosses while allowing early explorers to enter outer forecourts and encounter lethal warning mobs).
    4. *Mini-Boss Forward Gate (`requiresMiniBossDefeated`):* Blocks forward dungeon progression until `dungeonLocalState[dungeonId].miniBossDefeated` is `true`, while the dungeon entrance/retreat path behind the player remains unsealed so players can always flee if they reach the exit.
  * **Industrial Breaker Switches (`switch`):** Tripped via `E`, stepping on the switch pad, or striking remotely with the **Magnetic Grapple-Reel**, **Particle Lance**, or **Magnetic Railgun**; records in `triggeredSwitches`, unseals linked bulkheads, and grounds/deactivates linked Failure Mode hazards (`deactivatedBySwitchId`).
  * **Seamless Portals (`portal`):** Support multi-lane overworld road border crossings (`isBorder`, `preserveAxis: 'x' | 'y'`), Dragon-Warrior-style village gates, enterable building doorways, and underworld shafts.

---

## 4. Input System (Keyboard, Gamepad & Invisible Touch)
All input sources normalize in `src/input/InputManager.ts` into `InputState` (`moveX`, `moveY`, `attackPressed`, `attackHeld`, `itemPressed`, `interactPressed`).

* **Hardware Inputs (`src/input/InputManager.ts`, `src/input/GamepadAdapter.ts`):**
  * Keyboard: `WASD` / Arrows; Primary Attack (`J` / `Space`, hold for Charged Spin Cleave); Secondary Item (`K` / `Shift`); Interact (`E`); Quick-Eat (`H`); Inventory (`I` / `Tab`); Lore Archive (`L`); Map (`M`); Close/Resume (`Escape`); Debug overlays (`F2`, `F3`).
  * **Xbox USB / PowerA GIP & XInput WebUSB + Gamepad API Support (`src/input/WebUsbXbox360.ts`, `src/input/GamepadAdapter.ts`):** Supports standard/raw browser Gamepad API AND a direct **Chrome WebUSB driver** for both **PowerA / Xbox One / Series GIP** controllers (`0x20d6` including Model `1505660-01`, `0x045e`, `0x0e6f`, `0x0f0d`: GIP `0x05 0x20` power-on + `0x20` 18-byte report parser) and legacy **Xbox 360 XInput** (`0x00 0x14` 20-byte report parser), with automatic silent reconnect on reload via the **Connect Xbox USB** button on the Title Screen or toolbar. Controls: Left Stick / D-Pad (Move & Menu Nav), `A` (Attack / Hold for Spin Cleave / Confirm), `B` (Magnetic Grapple-Reel / Cancel & Close), `X` (Interact / Talk / Shop), `Y` (Quick-Eat Ration), `Start` (Inventory / Resume), `Back` (Map), `LB` / `RB` (Switch Pause Tabs & Turn Readable Pages).
* **Invisible Mobile Touch (`src/input/TouchController.ts`) & Native App-Shell Lock:**
  * Zero virtual controls on screen during normal play (`debugOverlay: false`).
  * Left half: Dynamic D-Pad with axial deadzone and anchor leashing (`dpadDeadzonePx: 12`, `dpadMaxRadiusPx: 48`).
  * Right half: Thumb Rocker (`rockerThresholdPx: 20`, `rockerGraceMs: 0`) firing Primary Attack on touch-down, holding (`attackHeld`) to charge the 360° Spin Cleave, and triggering Secondary Action once per right slide. Independent multi-touch tracking via `pointerId`.
  * **Viewport & Browser-Gesture Lock (`index.html`, `public/manifest.webmanifest`, `src/style.css`, `src/input/InputManager.ts`, `src/main.ts`):** Locks `html, body, #app` to `position: fixed; inset: 0; height: 100dvh; overscroll-behavior: none; touch-action: none; -webkit-touch-callout: none;` alongside non-passive (`{ passive: false }`) `touchstart`/`touchmove`/`gesturestart`/`gesturechange`/`contextmenu`/`wheel` (horizontal trackpad) cancellation on `#game-canvas`, document-level bezel edge-touch cancellation (`32 px` margin), a `history.pushState` / `popstate` back-navigation sentinel, and standalone PWA meta/manifest tags so edge-swipes never trigger browser back/forward navigation, pull-to-refresh, pinch-zoom, or rubber-band scroll. Modal pause panels preserve isolated vertical scroll (`touch-action: pan-y; overscroll-behavior: contain;`).

---

## 5. Responsive HUD, NPC Interactions & Readable Multi-Page System
* **Responsive HUD (`src/render/Hud.ts`):**
  * *Desktop (`width >= 640px`, `height >= 500px`, fine pointer):* Top-left `236×118` status card (HP bar, yellow **Nanite Fuel** bar, XP bar, ATK/DEF, active weapon, and scrip/rare/foe counters; local dungeon keycards live in the Inventory Dungeon Status panel rather than cluttering the HUD, and the `Z = N` elevation badge is dev-mode only), top-right quick `INV`/`MAP` buttons + debug toolbar, and `22px` bottom controls/FPS bar.
  * *Mobile / Compact (`width < 640px`, `height < 500px`, or `(pointer: coarse)`):* Ultra-slim `28px` edge-pinned top-left micro-HUD (`LV`, HP bar + yellow `4px` Nanite Fuel bar + `2.5px` XP hairline, `G`, transient `M`/`O`, safe-area inset aware; dungeon key count hidden from HUD), top-right `INV`/`MAP`/`⚙` pills (collapsing debug tools & stats into a drawer), a context-sensitive tappable bottom activation pill (`#btn-interact-prompt`, `TAP • ...`) that appears only when standing beside an interactable NPC, ferry dock, chest, switch, readable, or locked door (and triggers `Interact` without leaking touches to the canvas), and no bottom footer.
  * *Floating Dungeon Entry Title (`drawDungeonTitleBanner`):* Entering any dungeon (`DUNGEON_MAP_IDS`) displays a non-blocking, region-accented branded title banner in the upper viewport band (localized sector eyebrow, bold uppercase dungeon name, and subtitle over a feathered horizontal backdrop instead of a bottom toast): fades in over `500 ms`, holds at full opacity for `1000 ms`, and fades out while gently floating leftward over `2000 ms` (pausing cleanly whenever a modal or pause screen is open).
* **NPC Interaction Categories (`interactionMode: 'modal' | 'realtime'`) & Wandering Locals:**
  * **Moving Townsfolk (`patrolRadiusPx`, `speed`):** Non-station NPCs may wander within a local patrol radius around their home spot (`moveEntityWithCollision`), pausing and turning to face the player whenever approached within `48 px` so stopping to chat feels natural.
  * **Same-Touch Latch & Cooldown:** Auto-talk on touch latches (`16 px` trigger, `26 px` release hysteresis) with an `8 s` per-NPC cooldown so dialogs never repeat on the same touch; pressing Interact (`E` / Gamepad X) talks immediately on command.
  * **`modal` (Default for lore NPCs, Matter Printers, Relay Console, Field Kitchens, Refuel Stations):** Freezes all world action & enemy movement behind a dimmed scrim and displays either a large word-wrapped dialog or the interactive **Shop / Refuel Modal** (`src/ui/ShopModal.ts`).
  * **Field Kitchen Shop & Carryable Rations (`src/config/shops.ts`):** Food is never free—Field Kitchens sell tiered Terresla dishes (*Amber Root Jerky* `15 G / +18 HP`, *Spiced Grain Broth* `30 G / +36 HP`, *Basin Kelp & Skewer* `52 G / +60 HP`, *Kiln-Roasted Terresla Stew* `85 G / +95 HP`) stored in `PlayerState.foodInventory`. Players can eat rations from Inventory (`I`) or instantly mid-battle via hotkey `H` or the compact green `EAT (N)` quick-pill.
  * **Area-Scaled Refuel & Bunk Stations (`getRefuelStayCost`):** Staying at a `fuel_vendor` station costs Ledger Scrip (`areaMobLevel × 12 G`, scaling from `12 G` in Charterdown/Breadbasket up to `108 G` in Karstwatch based on surrounding mob difficulty tier and live local enemy strength) to restore HP to `100%` and pressurized Nanite Fuel to `100%`.
  * **`realtime` (Available for ambient non-blocking chatter):** Keeps gameplay running live while displaying a large (`14–16 px`) scrolling marquee strip at the bottom edge.
  * **Strict Non-Archiving Rule:** Informational NPCs **never** store their dialogue in `PlayerState` inventory and must be met in person.
* **Readable World Items (`src/types/world.ts`, `ReadableSpawn`):**
  * Supports `diary`, `book`, `note`, `log`, and `sign` objects placed in the world and rendered with distinct vector icons (`Sprites.ts`).
  * Opens the **Multi-Page Modal Reader** (`PAGE X / N`, `←`/`→` or left/right tap pagination, `Esc` to close).
  * Collectible readables (`storesInInventory: true` — diaries, books, notes, field logs) are **permanently archived in `PlayerState.readLoreIds`** for later re-reading across multiple pages inside the Inventory Archive. Environmental road signs (`storesInInventory: false`) remain fixed in the world.

---

## 6. Zelda-Style Modal Pause Screen (Inventory, Lore Archive & Fog-of-War Map)
Implemented in `src/ui/PauseScreen.ts`, `src/render/MiniMapRenderer.ts`, and `src/systems/Exploration.ts`. Uses a standardized fixed modal size (`min(820px, 100%) × min(640px, 100%)`) so switching tabs never resizes the popup. Opening freezes all simulation ticks cleanly. Supports unified navigation across all control surfaces: **Left / Right** (`D-Pad L/R`, Left Stick L/R, `A`/`D`, `←`/`→`, or `LB`/`RB`) switches tabs (`STATUS & INV` ↔ `ARCHIVE` ↔ `MAP`), **Up / Down** (`D-Pad U/D`, Left Stick U/D, `W`/`S`, `↑`/`↓`) moves focus smoothly across active panel actions with auto-scroll, and **Confirm** (`A` / `Enter` / `Space` / `E`) activates the highlighted control.

* **Secondary Modals from Pause Header (`💾 SAVE` & `🔊 AUDIO`):** Clicking **Save** or **Audio** in the pause header temporarily hides the Pause Screen (`suspendForSecondaryDialog()`) and opens the **exact same Colony Ledger (Save/Load) or Sound Settings dialog** used on the Title Screen (`TitleScreen.openSecondaryDialog()`), keeping the game paused and the current area's music playing live. Closing the secondary dialog (`← Back`, backdrop click, `Esc`, or Gamepad `B`) pops immediately back to the Pause Screen on the exact tab where the player left off; loading a saved slot resumes gameplay cleanly.

1. **STATUS & INV Tab (`I` / `Tab`):**
   * **Segmented Icon-Grid Inventory + Live Selection Inspector (`src/ui/ItemIcons.ts`, `src/ui/PauseScreen.ts`):** Every acquirable item (6 weapons, armor, 6 permanent Matter Printer key tools, 4 Field Kitchen rations, and 7 underworld salvage feedstocks) has a distinct, unmistakable inline SVG icon arranged into 4 visual segments (**Weapons**, **Rations**, **Rigging & Armor**, **Salvage**). Players can 2D-arrow / D-Pad / tap through icon tiles; only the currently highlighted item's full name, stats, description, and action button (`EQUIP` / `EAT`) appear in the pinned Inspector bar (double-tapping a tile or pressing `Enter`/`Space`/`E`/Gamepad `A` equips or eats immediately).
   * Advanced character status (HP/XP bars, base + gear ATK/DEF, Nanite Fuel, Goldsmith Scrip, Meteors, Astral Orbs, Railgun Cell %, and frontier infrastructure progress).
   * **Context-Sensitive Dungeon Panel:** Automatically displayed inside dungeons showing **local access keycards (`keysHeld`)**, opened doors/bulkheads, tripped **Busbar Breakers**, area explored `%`, mini-boss / main boss defeated status, and claimed **Dungeon Artifacts / Boss Prizes** (`DungeonProgress.artifacts`).
2. **ARCHIVE Tab (`L`):**
   * Lists every permanently collected readable item (`PlayerState.readLoreIds`) with an inline multi-page reader (`← Prev Page` / `Next Page →`). Explicitly excludes Informational NPCs.
3. **MAP Tab (`M`):**
   * **Fog-of-War Tile Tracking (`ExplorationTracker`):** Reveals a `9`-tile radius on Overworld sectors and a `7`-tile radius inside Dungeons/Villages/Interiors.
   * **Actual Mini-Terrain Rendering:** Renders ONLY visited portions as a pixel-crisp miniature terrain map (elevation tiers, olive grasslands, russet/bronze canopies, roads, water, lava, crystals, bridges, stairs, switches, crimson phase seals, keys, chests, and pulsing player locator) across both the `8 × 6` Overworld Continent Atlas and individual `60 × 44` Dungeons.
4. **Save / Load Colony Ledger (`src/systems/SaveSystem.ts`):** 3 fixed `localStorage` save slots (`quartis.save.slot.1..3`) accessible from both the Title Screen and the Pause Screen's `💾 SAVE` secondary modal, supporting **Save / Overwrite**, **Load**, and **Clear**. Persists full `PlayerState`, `DungeonLocalState`, opened chests, collected keys/salvage, and bit-packed hex fog-of-war exploration maps (`ExplorationTracker.serialize()` / `deserialize()`). **Respawn Point Contract on Load:** restoring a save made inside a dungeon spawns the player at that **dungeon's entrance** (`mapDef.playerSpawn`); restoring a save made anywhere outside a dungeon (Terresla Overworld, Safe Villages, or Building Interiors) spawns the player **at home in Terresla** (*Your Quarters*, `int_player_quarters`).

---

## 7. Localization Architecture (`src/i18n/`)
* **Zero-Dependency i18n Engine (`src/i18n/i18n.ts`):** Provides `t(key, params?)`, `getLocalizedLore(loreId)`, `setLocale(code)`, and `getLocale()`.
* **Locale Dictionaries (`src/i18n/locales/en.ts`):** All UI chrome strings, modal/archive labels, multi-page readable books/diaries/notes/logs, and roadside signs are stored as keyed localized entries (with `{token}` interpolation) so additional languages can be added without modifying engine code.

---

## 8. Combat, Weapons, Mini-Boss Encounters, Hazards & Progression Schema (`src/types/state.ts`)
~~~ts
export type WeaponKind = 'melee' | 'particle_beam' | 'railgun';

export interface EquipmentItem {
  id: string;
  name: string;
  slot: 'weapon' | 'armor';
  weaponKind?: WeaponKind;
  naniteCost?: number; // Pressurized nanite fuel consumed per shot (e.g. Particle Beam)
  railgunChargeCost?: number; // High-voltage capacitor charge consumed per shot (e.g. 25%)
  minLevel: number; // Level-gated; no gear-leveling/upgrading
  attackBonus: number;
  defenseBonus: number;
  description?: string;
}

export interface PlayerState {
  avatar: 'male' | 'female';
  level: number;
  xp: number;
  xpToNext: number;
  rebirthCount: number;
  stats: { maxHp: number; hp: number; attack: number; defense: number; speed: number };
  gold: number; // Goldsmith Ledger Scrip
  rareDrops: { meteors: number; astralOrbs: number };
  equipment: { weapon: EquipmentItem | null; armor: EquipmentItem | null };
  ownedWeapons: EquipmentItem[]; // Permanently carried weapons selectable in Inventory
  ownedArmor: EquipmentItem[];
  keyTools: string[]; // Permanent Matter Printer unlocks / phase access keys
  readLoreIds: string[]; // Permanently archived collectible readables (never NPC dialogue)
  sunStoneFragments: number; // 0..7
  salvage: Record<string, number>;
  foodInventory: Record<string, number>;
  naniteFuel: number; // 0..100
  railgunCharge: number; // 0..100 separate expensive high-voltage capacitor cell
}

export interface DungeonProgress {
  keysHeld: number; // Scoped strictly to dungeonId (Zero-Softlock Rule)
  openedDoors: string[];
  triggeredSwitches: string[];
  artifacts?: string[]; // Area boss prizes / dungeon artifacts
  miniBossDefeated: boolean;
  mainBossDefeated: boolean;
}
~~~
* **Combat & Weapon Switching (`src/config/game.ts`, `src/systems/Combat.ts`):**
  * **Melee Weapons (`weaponKind: 'melee'`):** Quick slash arc (`45/125/110 ms`, `30 px` reach, zero nanite draw; starter: *Colonial Utility Blade*).
  * **Charged Spin Attack — Inductive Spin Cleave (`weaponKind: 'melee'`):** Holding Primary Attack (`attackHeld` on keyboard `J`/`Space`, gamepad `A`, or mobile right-half hold) charges the blade's inductive edge capacitor over `650 ms` (at `0.65×` braced move speed with a radial charge ring + ready spark). Releasing at full charge unleashes a 360° whirlwind cleave (`50 px` radius, `260 ms` active + `140 ms` recovery, `2.0×` damage, `1.45×` knockback, same-`z` collision, clockwise 4-direction sprite spin) followed by a `1800 ms` thermal dissipation cooldown before charging again (quick melee slashes remain available during cooldown). Early release, hit-stun, ledge hops, or switching to a particle beam cleanly cancels charge.
  * **Powered Ranged Weapons (`weaponKind: 'particle_beam'`):** Primary Attack fires a collimated particle beam bolt (`420 px/s`, `224 px` max range, `240 ms` cooldown, same-`z` collision with enemies and walls) that deducts `weapon.naniteCost` (default `8%`) from `playerState.naniteFuel` per shot. Insufficient nanites trigger a diegetic low-fuel alert instead of firing. Example: Level 3 *Syndicate Particle Lance* (`+8 ATK`, `minLevel: 3`, `8%` nanites/shot).
  * **Magnetic Slug Railguns (`weaponKind: 'railgun'`):** Primary Attack fires a hypersonic piercing ferromagnetic slug (`640 px/s`, `320 px` max range, `420 ms` cooldown, `1.25×` ATK, `1.35×` knockback) drawing `25%` per shot (4 shots/cell) from a separate expensive high-voltage capacitor power unit (`playerState.railgunCharge`), recharged via steep Ledger Scrip fees (`170 + 10 * areaMobLevel` G) at Refuel Stations or by printing a *Capacitor Charge Cell* at Cinderstep/Karstwatch Matter Printers. Example: Level 7 *Kiln-Forged Magnetic Railgun* (`+18 ATK`, `minLevel: 7`).
  * **Logarithmic Level Curve (`xpForLevel`):** Level scales logarithmically with total XP (`Math.round(60 * Math.pow(1.75, L - 2))` for `L <= 4`, doubling at Level 4 → 5 to `Math.round(120 * Math.pow(1.75, L - 2))` for `L >= 5`), requiring ~24,125 cumulative XP to reach Level 10 so indirect level requirements on counter-weapons (Lv 3 → Lv 5 → Lv 7 → Lv 9) meaningfully reward overworld exploration.
  * **Specialized Mini-Boss Weapon Vulnerabilities & Deflection:** Mini-bosses may declare `vulnerableWeaponIds` and `immunityHint`. Attacks from other weapons or boomerangs deal `0` damage, trigger `"DEFLECTED!"` + a diegetic armor hint, and require obtaining and leveling into the prior dungeon annex's counter-weapon.
  * **Toggleable 5-Switch Combination Locks & Lethal Portals:** Switches with `toggleable: true` flip ON/OFF via `toggleDungeonSwitch`; doors with `requiredSwitchCombo` unseal only when all 5 switches match `targetPattern`. Portals with `lethalUnlessSwitchId` trigger instant lethal detonation if breached before disarming the named switch (used for Dead Drop's armed Scuttle Charge on the Focal Core threshold).
  * **Secondary Tool — Magnetic Grapple-Reel (`K` / `Shift` / Gamepad `B`):** Single-active tethered magnetic grapple hook (`340 px/s`, `168 px` max reach, `200 ms` cooldown, `0.65×` damage) operating on the player's current `z` layer. Scoops Scrip/Meteors/Orbs/Salvage drops across gaps (including over `pit` tiles), trips distant mechanical breaker switches (`switch`) on contact, lightly yanks non-boss enemies toward the player on hit, and latches onto solid anchor walls/pillars across open `pit` gaps to reel the player safely across to the opposite lip.
  * **Hit Response, AI & Industrial Enemy Ordnance (`src/systems/Combat.ts`):** `600 ms` blinking i-frames, telegraphed lunging enemies across 6 archetypes (`stalker`, `pirate`, `basalt_mite`, `basin_leviathan`, `kiln_drone`, `karst_sentinel`), plus telegraphed industrial ordnance with visible overheat/reload windows: `kiln_drone` **Thermal Lances** (directional plasma-cutter cones), `pirate`/`magneto_skimmer` **Repulsor Mines** (high-knockback magnetic pucks with pit-edge synergy), and `karst_sentinel` **Concussion Thumpers** (expanding seismic rings).
* **Ambient Spawning & Mini-Boss Encounter Contract (`src/engine/GameEngine.ts`):**
  * Maps may define `ambientSpawns` (`intervalMs`, `maxActive`, spawn `points`, `template`) to periodically reinforce dungeon rooms.
  * When the player engages a Mini-Boss (`enemy.isMiniBoss === true` enters combat / aggro / takes damage on the same `z`), **new ambient enemy spawning pauses immediately** while any existing enemies already present during the approach remain alive and active.
  * Mini-Bosses gate forward dungeon progression (`requiresMiniBossDefeated: true`) without locking the dungeon entrance behind the player—players can retreat and leave if they reach the exit.
  * Defeating a Mini-Boss marks `DungeonProgress.miniBossDefeated = true`, unseals its forward gate, records any area artifact, and drops its guaranteed `weaponDrop` (added to `ownedWeapons` on pickup, auto-equipped if the player meets `minLevel`).
* **Five Failure Mode Hazards (`src/systems/Hazards.ts`) & Diegetic Sightlines (`src/render/Renderer.ts`):** Live engine implementations of `eddy_hotspot`, `flux_slip`, `spallation_vent` (with screen snow veil unless wearing `spallation_rated_visor`), `hysteresis_pylon`, and `dielectric_arc` tuned to snappy micro-scale cycles (`2.2–2.6 s`) with relay-switch shutoffs. Unopened chests, unread collectible readables, and rare/salvage drops emit subtle diegetic colonial transponder pulses so optional caches are discoverable by sightline.

---

## 9. World Architecture (`72` Interconnected Maps)
* **Overworld (`src/world/overworld/OverworldAtlas.ts`, `sectorBuilder.ts`):** `8 × 6 = 48` scrolling `40×28` sectors (`53,760` tiles) with biome-distinct layouts (paved roads restricted to the main Colonial Freight Spine; bush-hedged Grasslands, dense winding Canopy Forests, **Curving Sumpwell–Aquatis River** across `[A4]..[F4]` with repairable Ferry Skiff, 4 paired docks (`[D4]` West/East & `[E4]` West/East), an interactive **Ferry Route Map Modal** (`src/ui/FerryModal.ts`, `src/config/ferry.ts`), and animated boat/train transit cutscenes (`src/ui/TransitOverlay.ts`), **Locksmouth ↔ Cinderstep Colonial Railroad** across `[B1]..[A5]` with 3 Orb-repaired segments, **The Bolide Scar** `[A0]` high-yield Meteor basin (`42%`), **Breadbasket Amber-Back Grazer Farm** `[E1]` + 5 stray grazers, **6 Colonial Survey Towers** revealing `3×3` overworld fog blocks, **Badlands Sniper Nests** with asymmetric ledges, **Flying Enemies** — *Basalt Amber-Wings* & *Magneto-Skimmer Drones* — gliding over obstacles, **2 Opposite-Side Orb Factories** in Breadbasket & Weir's Edge synthesizing `5× Meteors + 15% Nanites → 1× Astral Orb`, Orb-primed Matter Printer vats, and 4 NPC kill-bounty contracts).
* **Safe Villages (`src/world/maps/villages.ts`):** 4 Dragon-Warrior-style dedicated town maps (`village_charterdown`, `village_breadbasket`, `village_locksmouth`, `village_weirs_edge`).
* **Rough Frontier Outposts:** Built directly inside monster-infested overworld sectors (`[E3]` Tollgate, `[A5]` Cinderstep, `[F6]` Karstwatch).
* **Building Interiors (`src/world/maps/interiors.ts`):** 9 dedicated enterable interior maps (*Your Quarters* — New Game starting location `DEFAULT_START_MAP_ID = 'int_player_quarters'`, *Varen's Office*, *Longevity Clinic*, *Old Gus's Fab*, *Jin's & Reyes's*, *The Blind*, *Zero-Sum*, *Tarek's Annealing House*, *Okafor's Refining Lab*).
* **Death Respawn Contract (`GameEngine.respawnPlayer`):** If HP reaches `0`, the player is restored to full HP and respawned in the center of Charterdown Square (`village_charterdown`, tile `(16, 14)`).
* **Multi-Chamber Dungeons & Connected Annexes (`src/world/maps/annexes.ts`):** 5 primary dungeons (`stratoa`, `aquatis`, `magmasa`, `quartis_depths`, `dead_drop`) plus 5 connected puzzle/mini-boss annex sub-screens (`stratoa_annex`, `aquatis_annex`, `magmasa_annex`, `quartis_annex`, `dead_drop_annex`) and M1 test room `quartis_m1_courtyard`. Early explorers can reach `quartis_depths` and `dead_drop` gates from game start, face lethal high-level forecourt mobs, and encounter airtight Phase-Key Containment Bulkheads keeping the final boss & deep extraction sealed until earlier phases are complete.
* **Debug Atlas Generation (`scripts/generate-overworld-map.ts`):** Run `npm run map:debug` to render a high-resolution annotated PNG reference of the entire `8 × 6` overworld (`media/overworld-debug-map.png`) directly from the live tilemaps, including macro-region boundaries, towns, rough outposts, interiors, portals, chests, hazards, enemy spawns, and calibrated target mob levels.
