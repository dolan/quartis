# Quartis

**[▶ Play Quartis Live on GitHub Pages](https://dolan.github.io/quartis/)** — <https://dolan.github.io/quartis/>

[![Quartis Gameplay Screenshot](./media/screenshot.png)](https://dolan.github.io/quartis/)

**Quartis** is a single-player, 3/4 top-down **2.5D hard-sci-fi action-adventure RPG** built with TypeScript and HTML5 Canvas (zero heavy game-engine dependencies). It fuses Zelda-like real-time timing combat, vertical exploration (`z = 0, 1, 2`), and physical containment puzzles with classic ARPG leveling, rare feedstock drops, Matter Printer fabrication, and permanent lore archives.

---

## Setting — Terresla & The Broken Handshake

Five generations ago, an incoming stasis hull carrying thirty thousand colonists pushed one final blind **Lattice** micro-wormhole sync past thermal margins while approaching **Terresla**—an ancient, tectonically dead world orbiting a calm K-type orange dwarf star. The resulting **eddy-hotspot quench**, **flux slip**, and **spallation snow** destroyed the ship's last clean diamagnetic ballast wafer and left the colony cut off from galactic astrometry.

Terresla's crust was stripped clean of Imperial-grade ballast epochs before humanity arrived. Only **Quartis**—a brittle, deep-karst substitute crystal—remains. As the child of the disgraced captain behind *the mistake*, you must roam Terresla's olive-amber grasslands, walk-under russet canopy forests, coolant wetlands, volcanic ashlands, and deep karst sinkholes, descend into four multi-chamber underworlds, print industrial containment rigging, and haul refined Quartis up to **Dead Drop** to hold the micro-aperture relay open long enough to bring the colony's star-charts home.

---

## Key Features

- **67 Interconnected Maps:**
  - **48 Overworld Sectors (`8 × 6`, `53,760` tiles):** Seamless scrolling frontiers spanning *Amber Grasslands*, walk-under *Russet Canopy Forests*, *Sumpwell Wetlands*, *Red Dust Badlands*, *The Flank* Shield Volcano, *Volcanic Ashlands*, *Deep Crystal Karst*, and *Relay Highlands*.
  - **Settlements & Interiors:** 4 safe colonial villages (*Charterdown*, *Breadbasket*, *Locksmouth*, *Weir's Edge*), 3 hostile frontier outposts (*Tollgate*, *Cinderstep*, *Karstwatch*), and 9 enterable building interiors & outlier cottages (*The Blind*, *Zero-Sum*).
  - **5 Multi-Tier 2.5D Dungeons:** *Stratoa* (ancient basalt lava tubes), *Aquatis* (flooded cold-sink basin), *Magmasa* (active mantle hotspot kilns), *Quartis Depths* (sealed crystal karst), and *Dead Drop* (primary Lattice relay).
- **True 2.5D Elevation (`z = 0, 1, 2`):** Overpass bridges (walk over or underneath), bidirectional stairs, parabolic one-way cliff drop ledges, and translucent overhanging tree canopies.
- **Hard-Sci-Fi "Five Failure Modes" Puzzle & Hazard Grammar:** Dungeons and traps are grounded in real containment failure physics—*Eddy-Hotspot Quench*, *Flux Slip*, *Spallation & Dusting*, *Hysteresis Creep*, and *Dielectric / Liner Arcing*—countered via busbar grounding switches and Matter Printer upgrades.
- **Real-Time Combat & Active Weapon Switching:** Cleaved utility blades with a **360° Charged Spin Cleave** (hold Attack to charge, release to spin), drop-scooping boomerang, and nanite-fed collimated ranged weapons (such as the Level 3 *Syndicate Particle Lance* dropped by Stratoa Mini-Boss *Vanguard Lancer Voss*).
- **Zelda-Style Pause Screen (`I` / `L` / `M`):**
  - **Status & Inventory (`I` / `Tab`):** Character stats, active weapon switcher, permanent Matter Printer rigging, salvage, context-sensitive local dungeon keycards/breakers/artifacts, and a **3-slot local Save / Load Colony Ledger** (restoring at your current dungeon's entrance or back home in *Your Quarters* in Charterdown).
  - **Permanent Lore Archive (`L`):** Multi-page reader storing physical diaries, monographs, and field logs discovered in the world (while living colonists must be visited in person).
  - **Fog-of-War Terrain Map (`M`):** Pixel-crisp miniature terrain view revealing only explored tiles across both the `8 × 6` continent and local dungeons.
- **Desktop, Gamepad & Invisible Mobile Touch:** Full keyboard/controller support plus an invisible mobile Dynamic D-Pad (left half) and Thumb Rocker (right half) paired with an edge-pinned `28px` micro-HUD.

---

## Controls

| Action | Keyboard | Gamepad | Mobile Touch (Invisible) |
| :--- | :--- | :--- | :--- |
| **Move** | `WASD` or Arrow Keys | Left Stick / D-Pad | Drag anywhere on **left half** of screen |
| **Primary Attack** (Blade / Particle Beam) | `J` or `Space` | `A` (Bottom Face) | Tap **right half** of screen |
| **Charged Spin Cleave** (360° Melee) | Hold `J` or `Space`, then release | Hold `A`, then release | Hold **right half** of screen, then release |
| **Secondary Item** (Boomerang) | `K` or `Shift` | `B` (Right Face) | Tap & slide thumb right (`≥ 20px`) on **right half** |
| **Interact / Read / Shop / Breaker** | `E` | `X` (Left Face) | Auto-triggers on approach (or tap modal) |
| **Quick-Eat Carried Food Ration** | `H` | `Y` (Top Face) | Top-right green `EAT (N)` pill (or Inventory `EAT`) |
| **Status, Inventory & Save/Load** | `I` or `Tab` | `Start` (`LB`/`RB` tabs) | Top-right `INV` pill |
| **Permanent Lore Archive** | `L` | `LB` / `RB` in Pause | `ARCHIVE [L]` tab inside Pause Screen |
| **World / Dungeon Map** | `M` | `Back` / `View` | Top-right `MAP` pill |
| **Close Modal / Resume** | `Escape` | `B` (Right Face) | `✕ RESUME` button |

---

## Local Development

```bash
# Install dependencies
npm install

# Start Vite dev server (http://localhost:5173/)
npm run dev

# Run Vitest unit & world-connectivity test suite
npm test

# Type-check & build production static bundle into ./docs (for GitHub Pages)
npm run build

# Regenerate annotated 8x6 overworld debug atlas PNG (media/overworld-debug-map.png)
npm run map:debug
```

---

## Documentation

- **[SPEC.md](./SPEC.md):** Technical game-engine architecture, 2.5D elevation & collision contracts, combat/UI state machines, localization, and data schemas.
- **[STORYPLAY.md](./STORYPLAY.md):** Canonical worldbuilding & narrative bible.
- **[WORLD_INVARIANTS.md](./WORLD_INVARIANTS.md):** Distilled hard-sci-fi design constraints (`INV-*`), Five Failure Modes table, Matter Printer recipes, and lore catalog.
- **[media/overworld-debug-map.png](./media/overworld-debug-map.png):** Annotated high-resolution `8 × 6` Terresla debug atlas with biomes, landmarks, dungeon entrances, and calibrated target mob levels.
