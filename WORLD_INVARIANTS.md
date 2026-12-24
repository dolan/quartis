# QUARTIS — World Invariants & Content Design Reference (`WORLD_INVARIANTS.md`)

> **Document Scope — What Goes Where:**
> * **`WORLD_INVARIANTS.md` (this file):** Canonical hard-sci-fi laws ("No Magic"), the Five Failure Modes, Terresla planetary/biome palettes, society & faction rules, canonical hubs/villages/NPCs/Matter Printer recipes, story beats, and the **Lore Archive vs. In-Person NPC content taxonomy**.
> * **[SPEC.md](./SPEC.md):** Technical engine contract, 2.5D tile/physics rules, input & HUD systems, modal/realtime state machines, fog-of-war map rendering, localization (`i18n`) architecture, and data schemas.
> * **[STORYPLAY.md](./STORYPLAY.md):** Full source narrative bible.
>
> **Mandatory Consultation Rule:** Consult this document before designing or generating any new map, dungeon room, puzzle, trap, enemy, readable document, item, Matter Printer recipe, NPC dialogue, UI copy, or art palette.

---

## 1. Hard Physics & Anti-Magic Invariants

| ID | Invariant | Design Constraint / Failure Check |
| :--- | :--- | :--- |
| **INV-PHYS-01** | **Single Black Box ("No Magic")** | The *only* unexplained physical law is how antimatter generates negative energy. Every other phenomenon (containment, heat, nanotech, optics, geology, biology, comms, travel) must obey realistic boundary conditions. |
| **INV-PHYS-02** | **Diegetic Tech Only** | Anything glowing, energetic, or "shiny" must be micro-scale nanotech, magnetic field manipulation, or plasma/thermal emission governed by explicit **power, feedstock, or cooling limits**. No spells, mana, enchantments, runes, curses, or psychic powers. |
| **INV-PHYS-03** | **Sub-Light Transit Only** | Ships **never** travel through wormholes. Interstellar travel takes decades in cold sleep (stasis) with one rotating watch officer under heavy AI supervision. |
| **INV-PHYS-04** | **Lattice = Comms Micro-Apertures** | Wormholes are strictly microscopic communications relays (**The Lattice Interconnect**) exchanging blueprints, routing keys, and **astrometry** (star-charts, hazard drift, beacons). Launching a stasis hull without a fresh Lattice sync is flying blind. |
| **INV-ECON-01** | **Goldsmith Economy & Freight Chain** | No instantaneous galactic banking. Local value clears via verifiable notes redeemed against a ledger (1700s goldsmith banking). Unevenly distributed inputs—chiefly **diamagnetic ballast**—move on staggered, continuous sub-light freight schedules. |

### Diegetic Terminology Mapping (ARPG Mechanics → Quartis Lore)
Use Quartis-native terminology for all player-facing copy, items, and UI from Milestone 2 onward:
- **Gold** → Ledger Scrip / Goldsmith Notes (shorthand `G` in compact HUD is acceptable).
- **Magic / Mana / Energy** → Pressurized Nanite Fuel / Capacitor Charge / Thermal Budget.
- **Potions / Buffs** → Field Kitchen Dishes (purchased with Ledger Scrip at settlement kitchens—*Amber Root Jerky*, *Spiced Grain Broth*, *Basin Kelp & Skewer*, *Kiln-Roasted Terresla Stew*—carried in `PlayerState.foodInventory` and eaten in battle to recover HP) or Coolant/Shim Packs.
- **Inn / Rest & Refuel** → Paid Refuel & Bunk Stations (`fuel_vendor`) charging Ledger Scrip scaled to the danger level of surrounding local mobs (`12 G` in Charterdown up to `108 G` in Karstwatch) to restore full HP and 100% pressurized nanite fuel, plus the player's own bed (`home_bed` in *Your Quarters*, `int_player_quarters`) which acts as a free rest restoring HP to 100% without refilling nanite canisters or Railgun capacitor charge.
- **Crafting / Blacksmith** → Matter Printer / Nanite Fab (combines rare drops + salvage).
- **Key Tools / Dungeon Upgrades** → Industrial Containment & Traversal Rigging (Visor, Cladding Kit, Thruster Cell, Hysteresis-Reset Frame).
- **Relic Weapons / Armor** → Cleaved/annealed Quartis blades (capable of an **Inductive Spin Cleave**—holding to charge the blade's edge capacitor before discharging a 360° whirlwind cleave followed by a brief thermal dissipation cooldown), ceramic-laminate cladding, passivated housings, and nanite-fed collimated particle lances (strictly bounded by pressurized nanite fuel draw).

---

## 2. Materials & The Five Failure Modes (Puzzle, Trap & Combat Grammar)

### Material Invariant
- **INV-MAT-01 (Imperial Stock vs. Quartis):** **Imperial Stock** is high-density, high-susceptibility diamagnetic ballast that stabilizes a negative-energy containment cavity (it solves the *cage*, not the *source*). **Quartis** is a pressure-grown/biogenic deep-karst substitute crystal refined via mechanical cleavage, micro-scale phase sorting, high-temp annealing, and laminate passivation—functional, but **brittle and derated**.
- **INV-MAT-02 (Stripped Crust):** Terresla's crust was stripped completely clean of imperial-grade diamagnetic ballast epochs before humanity arrived. **Never** place natural Imperial Stock deposits on Terresla.

### The Five Failure Modes (Build Puzzles & Hazards Directly From These)
Every dungeon puzzle, environmental trap, and boss mechanic should instantiate one or more of these five physical failure modes and their real physical counters:

| ID | Failure Mode | Physical Cause | Gameplay / Puzzle Manifestation | Counter / Unlock |
| :--- | :--- | :--- | :--- | :--- |
| **INV-FAIL-01** | **Eddy-Hotspot Quench** | Grain-boundary defects cause uneven induced currents and local thermal spikes *before* global telemetry warns. | Localized delayed-warning floor/conduit thermal bursts; micro-throttling timing puzzles; taking cover behind cool, evenly annealed pallets. | **Annealed Heat-Sink Liner** (Cinderstep); micro-throttling; passive thermal cover. |
| **INV-FAIL-02** | **Flux Slip / Asymmetry** | Paramagnetic impurities (iron/nickel tailings) pull field lines inward, skewing the cavity and dumping charge. | Asymmetrical push/pull magnetic zones; contaminated refinery sabotage; tethered flux-slip ballast wafers used as EM decoys for apex fauna. | Purge paramagnetic tailings; rebalance field geometry; exploit as decoy. |
| **INV-FAIL-03** | **Spallation & Dusting** | Thermal shock fractures brittle outer wafers into ionized plasma "snow," blinding optical handshake sensors. | Bursting white/amber plasma snow that obscures vision and breaks optical relay beam-alignment puzzles in enclosed tunnels. | **Sacrificial Shim Pack** (absorbs dusting in repeaters); **Spallation-Rated Visor** (prevents player/sensor blindness). |
| **INV-FAIL-04** | **Hysteresis Creep** | Repeated cycling leaves residual magnetic/strain memory, shrinking safe margins on every subsequent hop/cycle. | Timing windows, safe tiles, or pylon charge tolerances that tighten with each consecutive activation until reset. | **Hysteresis-Reset Frame** (Cinderstep) slows creep for pylon sprints. |
| **INV-FAIL-05** | **Dielectric / Liner Arcing** | Failed passivation lets high-gradient fields punch straight into structural mounts and decks (amplified by water). | Wet-deck electrical arcs; conductive vs. dry-mounted busbar routing; intentionally grounding a secondary busbar to render a coolant duct safe. | **Passivation Cladding Kit** (Weir's Edge); dry-mounted busbars; intentional grounding. |

---

## 3. Planetary & Visual Invariants (Terresla)

| ID | Invariant | Concrete Visual & Level-Design Rules |
| :--- | :--- | :--- |
| **INV-ENV-01** | **K-Type Orange Dwarf (K2V/K3V)** | 20–50+ Gyr calm main-sequence star. Daylight is **warm amber**; native flora leans **olive, russet, and bronze** (avoid harsh blue-white daylight or neon-green Earth grass). |
| **INV-ENV-02** | **Tectonically Dead + Mantle Plumes** | Cooling-Mars geology: localized mantle hotspot plumes (inactive shield volcano at *The Flank*, active plume in *Magmasa*), **zero plate tectonics**. Ancient basaltic lava tubes (*Stratoa*) and deep crystal karst (*Quartis*) survive intact for millions of years—ideal for deep 2.5D multi-elevation (`z = 0, 1, 2`) verticality. |
| **INV-ENV-03** | **Industrial Frontier Tone ("Grind-City")** | Architecture is utilitarian, patched, lived-in colonial industry (drydocks, catchment basins, kilns, busbars, coolant ducts, basalt shoring)—never sleek utopian sci-fi or medieval fantasy stone castles. |

---

## 4. Society, Factions & Narrative Invariants

| ID | Invariant | Dialogue, Quest & Encounter Rules |
| :--- | :--- | :--- |
| **INV-SOC-01** | **Small, Long-Lived Colony** | ~15,000–40,000 people across 5 generations. Longevity medicine keeps almost everyone alive, so **decades-old grudges remain live and personal**. |
| **INV-SOC-02** | **Pragmatic Social Contracts** | Births require a **Pod/Scrubber Allocation** (tied to life-support/stasis manifest). Marriages are **fixed-term charter agreements (5–20 years)**—functional, warm, cleanly renewed or dissolved without stigma. |
| **INV-CHAR-01** | **The Protagonist** | Child of the disgraced captain behind "the mistake." Locals resent the father's name under their breath yet increasingly trust the protagonist's grit, sharpness, charisma, and relentless good deeds. Keep avatar stats identical (`male` / `female`). |
| **INV-CHAR-02** | **Warlord & Syndicate** | Controls choke points, co-opts apex fauna strictly via **pheromones and electromagnetic leakage** (never mind-control), poisons secondary refineries with **paramagnetic tailings**, and weaponizes containment failure modes to keep the Lattice relay dark and rule an un-audited kingdom. |

---

## 5. Canonical World Map, Staging Villages & Progression Graph

### Overworld Hubs (Terresla)
- **Charterdown (`[D2]`):** Main settlement, stasis-hull drydock, legal records, longevity clinic, primary nanite vats.
- **Breadbasket (`[E1]`):** Bio-compatible agricultural belt; wildlife grinding, West Orb Factory, and ship-stores production.
- **Tollgate (`[E3]`):** Rough frontier freight interchange, black-market bazaar, rumors, convoy contracts.
- **The Flank (`[A1]`–`[A3]`):** Terraced mining ridge on Terresla's massive inactive shield volcano (summit hermit shack *The Blind* at `[A2]`).
- **Sumpwell (`[C4]`–`[D5]`):** Water catchment, curving river ferry corridor (`[D4]`, `[E4]`), and industrial coolant depot feeding Weir's Edge (`[C6]`) & Aquatis.
- **Cinderstep (`[A5]`):** Rough kiln settlement on the active hotspot margin (staging hub for Magmasa & east railroad terminus).
- **Karstwatch (`[F6]`):** Rough crystal-fault camp (staging hub for Quartis Depths).
- **Dead Drop (`[A7]`):** Silent primary relay dish array built for the Lattice ping (**endgame site**).
- **Outliers:** Unchartered hermit cottages (**The Blind** `[A2]`, **Zero-Sum** `[F0]`) for secret upgrades and lore.

### Staging Villages → Underworlds
Every staging village must include three standard utility stations: **(1) Nanite Fuel Vendor**, **(2) Field Kitchen / Food Stall**, and **(3) Nanite Factory / Matter Printer**.

| Order | Staging Village | Underworld | Canonical NPCs | Primary Physical Hazards | Key Unlocks / Items Printed |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | **Locksmouth** | **Stratoa** (Ancient Basalt Lava Tubes) | Foreman Halloway, Pippa (Fuel), Old Gus (Printer) | Spallation snow, flux slip, quench traps | *Sacrificial Shim Pack* (`2x Meteor + Raw Basalt Slag`); **Spallation-Rated Visor** (`1x Astral Orb + Tinted Silica`) |
| 2 | **Weir's Edge** | **Aquatis** (Flooded Cold-Sink Basin) | Maren (Dockmaster), Splicer Jin (Food), "Two-Tone" Reyes (Printer) | Dielectric arcing, wet busbars, EM-drawn sea beasts, pirate blockades | **Passivation Cladding Kit** (`2x Astral Orb + Basin Ceramic`); *Amphibious Thruster Cell* (`1x Meteor + Sunken Relay Core`) |
| 3 | **Cinderstep** (`[A5]`) | **Magmasa** (Active Hotspot Plume) | Kiln-Boss Tarek, Nadia (Fuel/Cooling), *The Forge* (Printer) | High ambient heat, bulk annealing kilns, eddy-hotspots, hysteresis creep | **Hysteresis-Reset Frame** (`2x Meteor + 2x Astral Orb + 1x Magmasa Vent Core`); **Annealed Heat-Sink Liner** (`1x Meteor + 1x Magmasa Vent Core`, dual-purpose thermal liner & Quartis Annex `keyTool`); *Railgun Capacitor Cell* (`1x Meteor + 1x Magmasa Vent Core`) |
| 4 | **Karstwatch** (`[F6]`) | **Quartis** (Deep Sealed Crystal Karst) | Chief Refiner Okafor, Quartermaster Bell, *The Last Fab* (Printer) | Sealed crystal chambers, high-purity extraction, syndicate holdouts | **Aperture-Grade Housing** (`3x Meteor + 3x Astral Orb + 1x High-Purity Quartis`); *Overclocked Nanite Pack* (`1x Astral Orb + 1x Refined Feedstock`); *Karst Capacitor Cell* (`1x Meteor + 1x Refined Feedstock`) |

### Progression & Anti-Softlock Alignment
- **Key Tools (`PlayerState.keyTools`)** store permanent Matter Printer unlocks (`Spallation-Rated Visor`, `Passivation Cladding Kit`, `Amphibious Thruster Cell`, `Hysteresis-Reset Frame`, `Annealed Heat-Sink Liner`, `Aperture-Grade Housing`)—non-droppable, non-sellable.
- **Rare Drops (`Meteor`, `Astral Orb`) & Frontier Maintenance Economy:** World-wide Meteor drops are scarce (`3%`) and random Astral Orb drops are near-zero (`0.2%`). Players acquire Astral Orbs from rare chests, NPC kill-bounty contracts, Colonial Survey Towers, or synthesizing **`5× Meteors + 15% Nanites → 1× Astral Orb`** at Terresla's **only 2 Orb Factories** (Breadbasket in the West, Weir's Edge in the East). High-risk Meteor farming lives in **The Bolide Scar (`[A0]`)** (`42%` drop rate from tough Apex mobs & flying *Basalt Amber-Wings*). Matter Printer catalytic vats require `1× Astral Orb` to prime; repairing the **River Ferry Skiff & Paired Docks** (`[D4]`, `[E4]`) and the **Locksmouth ↔ Cinderstep Colonial Railroad** (`[B1]..[A5]`) consumes nanites and Orbs/Meteors for permanent world traversal.
- **Dungeon Keys (`DungeonLocalState[dungeonId].keysHeld`)** stay strictly scoped to their home dungeon (`Zero-Softlock Rule`).

---

## 6. Canonical Story Beats (Must Remain Consistent)
1. **The Captain's Mistake (Backstory):** Approaching Terresla with hysteresis-degraded relay liners, the captain pushed one final blind pinhole sync past thermal limits → eddy-hotspot quench + flux slip arc-welded the primary busbar, blinded the optical receiver with spallation snow, and killed the ship's last clean ballast wafer before the routing checksum finished.
2. **The Storage-Cache Quench Trap (Stratoa):** After losing a firefight in a warlord vault, the protagonist is locked inside during a seeded paramagnetic-tailings quench cascade. Escape solution: take cover behind one cool, evenly annealed pallet, then intentionally ground a secondary busbar away from the exit to crawl out through an ungrounded coolant duct.
3. **The Hostage Crisis (Aquatis):** Stranded passenger cadre held on an offshore rig ringed by pirates and EM-attracted sea beasts. Extraction solution: dry-mounted busbars (prevent dielectric arcing), cold-basin water cooling diversions, and a tethered flux-slipping ballast wafer decoy luring beasts into the pirate perimeter.
4. **The Final Act — The Pinhole & The Bed (Dead Drop):** Haul refined Quartis + Aperture-Grade Housing to Dead Drop → hold the micro-wormhole open through simultaneous spallation snow, flux slip, and eddy-hotspot spikes until Terresla's beacon transmits and current galactic astrometry/routing tables finish downloading → seal the colony into stasis pods ("putting everyone to bed") → depart on a slow, heavy sub-light burn.

---

## 7. Readable Lore Archive vs. In-Person NPC Invariants (`INV-LORE`)

| ID | Invariant | Authoring & Placement Rule |
| :--- | :--- | :--- |
| **INV-LORE-01** | **All Player-Facing Text Is Localizable** | Every readable diary, book, note, field log, road sign, and UI string must be keyed in `src/i18n/locales/*.ts` (starting with `en.ts`) rather than hardcoded in map or UI files. |
| **INV-LORE-02** | **Collectible Readables Archive Permanently** | Physical documents (`diary`, `book`, `note`, `log`) with `storesInInventory: true` are permanently recorded in `PlayerState.readLoreIds` upon reading and can be paged through later in the Inventory Archive (`L`). |
| **INV-LORE-03** | **Informational NPCs & Signs Stay In-World** | **Informational NPCs NEVER archive their dialogue into player inventory**—players must visit them in person (`modal` for story/printers/shops, `realtime` marquee for ambient chatter). Roadside signs (`kind: 'sign'`, `storesInInventory: false`) remain fixed in the world. |
| **INV-LORE-04** | **Cryptic In-Game Delivery (Show, Don't Lecture)** | Keep the complete hard-sci-fi technical explanations in `STORYPLAY.md` and `WORLD_INVARIANTS.md`, but write **in-game NPC dialogue and readable scraps** in earthy, fragmented, cryptic frontier voice—half-remembered rumors, local slang, and partial clues spread across moving townsfolk and hidden notes so players piece the mystery together through exploration. |

### Canonical Collectible Lore Catalog (Localized in `src/i18n/locales/en.ts`)
| Lore ID | Kind | Location | Core Lore Delivered |
| :--- | :--- | :--- | :--- |
| `lore_fathers_diary` | `diary` (4 pages) | Your Quarters (`int_player_quarters`) | Father's guilt-stricken final watch log detailing the Captain's Mistake (hysteresis creep, blind sync override, eddy-hotspot quench, flux slip, spallation snow) and apology to the protagonist. |
| `lore_terresla_geology` | `book` (3 pages) | Outlier "The Blind" (`int_the_blind_cottage`) | K2V orange dwarf biosphere, cooling-Mars hotspot geology, intact ancient tubes/karst, and the stripped-Imperial-Stock mystery. |
| `lore_goldsmith_primer` | `book` (2 pages) | Varen's Drydock Office (`int_vance_office`) | Micro-aperture Lattice comms vs. decades-long sub-light transit, Goldsmith banking notes, and the Relay Freight Chain. |
| `lore_charter_compact` | `book` (2 pages) | Longevity Clinic (`int_longevity_clinic`) | 5-generation longevity society, Pod/Scrubber birth allocations, and 5–20 year fixed-term Marriage Charters. |
| `lore_stratoa_quench` | `note` (3 pages) | Stratoa Entry Tube (`stratoa`) | Paramagnetic tailings sabotage, Eddy-Hotspot Quench survival via cool annealed pallets, and grounding secondary busbars. |
| `lore_aquatis_rig_log` | `log` (2 pages) | Jin's & Reyes's (`int_weirs_tavern`) | Wet high-gradient dielectric arcing, dry-mounted catwalks, and tethered flux-slip decoys luring EM-sensitive basin beasts. |
| `lore_magmasa_kilns` | `book` (3 pages) | Tarek's Annealing House (`int_cinderstep_forge`) | Cleaving, phase-sorting, annealing, and passivating Quartis crystal; managing Hysteresis Creep across pylon cycles. |
| `lore_zero_sum_manifesto` | `note` (2 pages) | Outlier "Zero-Sum" (`int_zero_sum_cottage`) | Syndicate Warlord's strategy: weaponizing the Five Failure Modes to keep Dead Drop dark and rule an un-audited kingdom. |
| `lore_dead_drop_checklist` | `log` (2 pages) | Okafor's Refining Lab (`int_karstwatch_lab`) | Final Act protocol ("The Pinhole & The Bed"): Aperture-Grade Housing, live relay hold, astrometry sync, stasis pods, and sub-light burn. |
| `lore_stratoa_annex_log` | `note` (2 pages) | Stratoa Ordnance Annex (`stratoa_annex`) | Spallation-Rated Visor optical bulkhead sealing the Lv 3 Particle Lance; hints at Corsair Vane's ceramic-laminate rig in Aquatis. |
| `lore_aquatis_switch_slip` | `note` (2 pages) | Aquatis Under-Bridge Back Corner (`aquatis`) | Line-Tech Dara's lost 5-switch ON/OFF busbar combination slip (`1:ON, 2:OFF, 3:ON, 4:ON, 5:OFF`) for the Cold-Sink Vault. |
| `lore_aquatis_annex_log` | `log` (2 pages) | Aquatis Cold-Sink Vault (`aquatis_annex`) | Basin-Quench Cleaver cryo-edge manifest; hints at cracking Kiln-Warden Korv's superheated slag plating in Magmasa. |
| `lore_magmasa_annex_log` | `note` (2 pages) | Magmasa Slag-Forge Annex (`magmasa_annex`) | Kiln-Forged Magnetic Railgun fracture ledger; expensive capacitor power unit; counters Warden Sael's laminated Quartis armor. |
| `lore_quartis_annex_log` | `log` (2 pages) | Quartis Crystal Seam Vault (`quartis_annex`) | Annealed Quartis Edge resonance report; counters Praetorian Halvek's Flux-Slip Deflector Rig in Dead Drop. |
| `lore_dead_drop_forecourt_warn` | `note` (2 pages) | Dead Drop Forecourt (`dead_drop`) | Urgent warning that the Focal Core threshold is rigged with a lethal Quench-Cascade Scuttle Charge; directs player to West Sub-Array. |
| `lore_dead_drop_scuttle_warn` | `note` (2 pages) | Dead Drop Sub-Array (`dead_drop_annex`) | Scuttle-Charge wiring schematic detailing Praetorian Halvek's gate and the upper disarm interlock. |

### Canonical Dungeon Boss Prizes / Area Artifacts & Mini-Boss Counter-Weapon Chain
Each underworld features a Mini-Boss gating a connected Annex sub-screen with a physical/exploration puzzle guarding the level-gated counter-weapon for the next area (encouraging overworld exploration via the logarithmic level curve):
* **UW1 Stratoa — Mini-Boss *Vanguard Lancer Voss* (Artifact: *Vanguard Emitter Core*):** Vulnerable to starter weapons. Behind Voss's gate lies **Stratoa: Ordnance Annex** (`stratoa_annex`), where synthesizing the **Spallation-Rated Visor** unlocks the **Lv 3 Syndicate Particle Lance** (`+8 ATK`, `particle_beam`, `8%` nanites/shot). **Main Boss:** *Annealed Busbar Core*.
* **UW2 Aquatis — Mini-Boss *Corsair-Quartermaster Vane* (Syndicate Pirate; Artifact: *Corsair Ceramic Buckler*):** Wears a Passivated Ceramic-Laminate Boarding Rig **only vulnerable to the Lv 3 Syndicate Particle Lance**. Behind Vane lies **Aquatis: Sunken Cold-Sink Vault** (`aquatis_annex`), gated by a **5-switch ON/OFF busbar combination** whose paper (`lore_aquatis_switch_slip`) is hidden **under the west `z=1` bridge in a back corner (`z=0`)** (hinted by roaming NPC *Line-Tech Dara* in Weir's Edge). Reward: **Lv 5 Basin-Quench Cleaver** (`+12 ATK`, `melee`). **Main Boss:** *Hostage Rig Transponder*.
* **UW3 Magmasa — Mini-Boss *Kiln-Warden Korv* (Artifact: *Quenched Slag Manifold*):** Clad in Superheated Basalt-Slag Plating **only vulnerable to thermal-shock quenching from the Lv 5 Basin-Quench Cleaver**. Behind Korv lies **Magmasa: Slag-Forge Annex** (`magmasa_annex`), gated by a **5-valve Gen-2 kiln bleed console** whose sequence (`1:OFF, 2:ON, 3:ON, 4:OFF, 5:ON`) is known only by visiting the **hidden hermit at The Blind (`[A2]`)** in person. Reward: **Lv 7 Kiln-Forged Magnetic Railgun** (`+18 ATK`, `railgun`, `25%` expensive capacitor cell/shot). **Main Boss:** *Plume Annealing Stabilizer*.
* **UW4 Quartis Depths — Mini-Boss *Warden-Subcommandant Sael* (Artifact: *Cleaved Quartis Crest*):** Encased in Laminated Raw Quartis **only vulnerable to hypersonic slugs from the Lv 7 Kiln-Forged Magnetic Railgun**. Behind Sael lies **Quartis: Crystal Seam Vault** (`quartis_annex`), requiring the **Annealed Heat-Sink Liner** + seam resonance damper to claim the **Lv 9 Annealed Quartis Edge** (`+22 ATK`, `melee`). **Main Boss:** *High-Purity Quartis Prism*.
* **END Dead Drop — Mini-Boss *Relay Praetorian Halvek* (Artifact: *Praetorian Flux Coil*) & Scuttle-Charge Defusal:** Entering the Focal Core before disarming the Warlord's **Quench-Cascade Scuttle Charge** triggers instant lethal detonation. Players must enter **Dead Drop: Scuttle-Charge Sub-Array** (`dead_drop_annex`), defeat Halvek (whose Flux-Slip Deflector Rig is **only vulnerable to the Lv 9 Annealed Quartis Edge**), and flip the disarm interlock before confronting the **Syndicate Warlord** (*Lattice Astrometry Key*).

---

## 8. Pre-Generation Checklist (Consult Before Creating Content or Puzzles)
Before adding any new puzzle, room, enemy, item, or quest:
1. **No-Magic Check:** Can every visual effect, hazard, and item ability be explained by physics, nanotech, EM fields, thermal budgets, or chemistry (`INV-PHYS-01`, `INV-PHYS-02`)?
2. **Failure-Mode Hook:** Does the room/puzzle leverage at least one of the Five Failure Modes (`INV-FAIL-01..05`) or an authentic 2.5D elevation (`z = 0, 1, 2`) spatial relationship?
3. **Region Fit:** Do the palette (amber K-dwarf light; olive/russet/bronze flora; basalt/basin/kiln/karst stone), NPCs, and hazards match the assigned Terresla region (`INV-ENV-01..03`, §5)?
4. **Anti-Softlock & Progression Fit:** Do doors use dungeon-local keys only, do permanent unlocks map to `PlayerState.keyTools` / Matter Printer recipes, and does nothing contradict the 4 canonical story beats (§6)?
