# QUARTIS — Canonical Worldbuilding & Narrative Bible (`STORYPLAY.md`)

> **Document Scope:** This file is the canonical narrative bible for Quartis. Distilled agent guardrails and catalogs live in [WORLD_INVARIANTS.md](./WORLD_INVARIANTS.md); technical game-engine contracts live in [SPEC.md](./SPEC.md).

## 1. Core Invariant ("No Magic")
- **Single Black Box:** The only unexplained physical law is how antimatter generates negative energy.
- **Everything Else Obeys Physics:** Containment, thermal limits, nanotech fabrication, starlight chemistry, geology, travel latency, and comms relays must follow realistic boundary conditions.
- **Diegetic Tech:** "Glowing, shiny stuff" that looks like magic is micro-scale nanotech, magnetic field manipulation, and plasma/thermal emission governed by strict power and cooling budgets.

---

## 2. Human Rim Civilization & Economics
- **Travel & Exploration Protocol:** Sub-light transit takes decades. Crews travel in cold sleep (stasis) while one rotating watch officer stays awake under heavy AI supervision. Shifts rotate every few years.
- **The Lattice Interconnect:** Wormholes are strictly micro-apertures for **communications relays**, never ship transit. Systems stay synchronized by exchanging tech blueprints, routing keys, and updated **astrometry** (star-charts, hazard drift, active beacons). Launching a stasis hull without a current Lattice sync is flying blind.
- **Goldsmith Economy:** Because physical transit takes decades, remote credit is settled locally via verifiable notes redeemed against a ledger (modeled on 1700s goldsmith banking).
- **Relay Freight Chain:** Most goods are locally sourced. Unevenly distributed critical inputs—most notably **diamagnetic ballast**—move on a continuous, staggered sub-light freight schedule. Bootstrapping was slow, but as long as every system adds its leg, distance doesn't break the lifeline.

---

## 3. Diamagnetic Ballast & The Five Failure Modes
- **Imperial Stock:** High-density, high-susceptibility material used to push back against negative-energy gradients and hold a containment cavity stable. It solves the *cage*, not the *source*.
- **Quartis (The Substitute):** A pressure-grown/biogenic crystal found deep underground. Through mechanical cleavage, micro-scale phase sorting, high-temp annealing, and laminate passivation, refiners isolate a usable—but brittle and derated—diamagnetic ballast fraction.
- **The Five Failure Modes (Puzzles, Traps & Combat Hazards):**
  1. **Eddy-Hotspot Quench:** Grain-boundary defects cause uneven induced currents and local thermal spikes before global telemetry warns. Forces micro-throttling.
  2. **Flux Slip / Asymmetry:** Paramagnetic impurities (iron/nickel tailings) pull field lines inward, skewing the cavity and dumping the charge.
  3. **Spallation & Dusting:** Thermal shock fractures brittle outer wafers into ionized plasma "snow," blinding optical handshake sensors.
  4. **Hysteresis Creep:** Repeated cycling leaves residual magnetic/strain memory, shrinking the safe margin on every subsequent hop.
  5. **Dielectric / Liner Arcing:** Failed passivation lets high-gradient fields punch straight into structural mounts and decks.

---

## 4. Planetary Environment: Terresla
- **Primary Star:** Calm **K-type orange dwarf** (K2V/K3V). Its 20–50+ billion-year main-sequence lifespan provides the geological runway for mature chemistry, deep karst systems, and Earth-compatible biology without tectonic recycling.
  - Daylight runs warmer and more amber; native flora leans olive, russet, and bronze.
- **Geology:** Geologically active via localized **mantle hotspot plumes** (cooling-Mars model), but **tectonically dead**. Without shifting plates shearing the crust, ancient basaltic lava tubes survive intact for millions of years.
- **The Mystery:** Terresla's crust was stripped completely clean of imperial-grade diamagnetic ballast epochs before humanity arrived.

---

## 5. Society, Factions & The Protagonist
- **Population & Longevity:** ~15,000–40,000 people across five generations. Advanced longevity medicine keeps almost everyone alive; grudges from decades ago remain active.
- **Social Contracts:**
  - Reproduction requires a **Pod/Scrubber Allocation** (birth license tied to life-support and stasis manifest capacity).
  - Marriages are **fixed-term charter agreements** (5–20 years)—functional, enjoyable, and renewed or ended cleanly without pretending to be permanent.
- **The Protagonist:** Child of the disgraced captain who made "the mistake." Quietly resented under everyone's breath, yet charismatic, sharp, strong, and relentless about good deeds—forcing locals into a split between blaming the father's name and trusting the kid who keeps saving their rigs.
- **The Warlord & Syndicate:** Controls choke points, co-opts local apex fauna via pheromones and electromagnetic leakage, poisons secondary refineries with **paramagnetic tailings**, and deliberately weaponizes containment failure modes to keep the relay dark and rule an un-audited kingdom forever. Syndicate vanguard soldiers—such as **Vanguard Lancer Voss**, who holds the forward bulkhead inside Stratoa's entry tube—carry confiscated industrial **Particle Lances** (collimated micro-particle carbines powered directly by pressurized nanite canisters, strictly bounded by feedstock reserves).

---

## 6. World Regions & Underworld Architecture

### Overworld Hubs (Terresla — "Grind-City")
- **Charterdown (`[D2]`):** Main settlement, stasis-hull drydock, legal records, longevity clinic, and primary nanite vats.
- **Breadbasket (`[E1]`):** Bio-compatible agricultural belt; wildlife grinding, Orb Factory, and ship-stores production.
- **Tollgate (`[E3]`):** Rough bandit-contested freight interchange and black-market bazaar; rumors and convoy contracts.
- **The Flank (`[A1]`–`[A3]`):** Terraced mining ridge on Terresla's massive inactive shield volcano (home to *The Blind* summit shack at `[A2]`).
- **Sumpwell (`[C4]`–`[D5]`):** Water catchment, curving river ferry crossings (`[D4]`, `[E4]`), and industrial coolant depot feeding Weir's Edge & Aquatis.
- **Dead Drop (`[A7]`):** Silent primary relay dish array built for the Lattice ping (endgame site).
- **Outliers:** Unchartered hermit cottages (*The Blind* `[A2]`, *Zero-Sum* `[F0]`) offering secret upgrades and lore.

### Staging Villages & Underworld Entrances
Each village stocks three standard utility stations:
1. **Nanite Fuel Vendor:** Pressurized nanite canisters ("magic fuel" for field exploits, repairs, traversal bursts, magnetic shims).
2. **Field Kitchen / Food Stall:** Terresla flora and livestock dishes (timed HP recovery, stamina, elemental resistance).
3. **Nanite Factory / Matter Printer:** Combines rare drops (Meteors, Astral Orbs, boss cores) with salvage to print supplies and progression unlocks.

| Staging Village | Underworld | Key NPCs | Physical Rule / Hazard Focus |
| :--- | :--- | :--- | :--- |
| **Locksmouth** | **Stratoa** (Ancient Lava Tubes) | Foreman Halloway, Pippa (Fuel), Old Gus (Printer); *Vanguard Lancer Voss* (Syndicate Mini-Boss) | Enclosed basalt tunnels; spallation snow, flux slip, quench traps; forward tube bulkhead gated by Voss (drops the Level 3 *Syndicate Particle Lance* & *Vanguard Emitter Core*, while leaving the south tube mouth open for retreat) |
| **Weir's Edge** | **Aquatis** (Flooded Basin) | Maren (Dockmaster), Splicer Jin (Food), "Two-Tone" Reyes (Printer) | Cold-sink water seas; dielectric arcing, sea beasts, pirate blockades |
| **Cinderstep** | **Magmasa** (Hotspot Plume) | Kiln-Boss Tarek, Nadia (Fuel/Cooling), *The Forge* (Printer) | High ambient heat; bulk annealing kilns, eddy-hotspots, hysteresis creep |
| **Karstwatch** | **Quartis** (Deep Crystal Karst) | Chief Refiner Okafor, Quartermaster Bell, *The Last Fab* (Printer) | Deep sealed crystal chambers; high-purity extraction & endgame holdouts |

---

## 7. Matter Printer Recipes & Unlocks

| Village Printer | Crafted Item / Unlock | Ingredients | Function |
| :--- | :--- | :--- | :--- |
| **Locksmouth** | Sacrificial Shim Pack | 2x Meteor + Raw Basalt Slag | Absorbs spallation/dusting in Stratoa repeaters |
| **Locksmouth** | Spallation-Rated Visor *(Unlock)* | 1x Astral Orb + Tinted Silica | Prevents blindness in sealed tunnel quench cascades |
| **Weir's Edge** | Passivation Cladding Kit *(Unlock)* | 2x Astral Orb + Basin Ceramic | Stops dielectric arcing on wet high-gradient busbars |
| **Weir's Edge** | Amphibious Thruster Cell | 1x Meteor + Sunken Relay Core | Extends underwater traversal around the hostage rig |
| **Cinderstep** | Hysteresis-Reset Frame *(Permanent Key Tool)* | 2x Meteor + 2x Astral Orb + 1x Magmasa Vent Core | Slows hysteresis creep for Magmasa pylon sprints; unlocks Quartis Depths deep bulkhead |
| **Cinderstep** | Annealed Heat-Sink Liner *(Permanent Key Tool)* | 1x Meteor + 1x Magmasa Vent Core | Dual-purpose thermal liner raising eddy-hotspot ceiling and unlocking Quartis Annex bulkhead |
| **Cinderstep** | Railgun Capacitor Cell *(Consumable)* | 1x Meteor + 1x Magmasa Vent Core | Recharges Magnetic Railgun high-voltage capacitor cell to 100% (4 shots) |
| **Karstwatch** | Aperture-Grade Housing *(Endgame Key Tool)* | 3x Meteor + 3x Astral Orb + 1x High-Purity Quartis | Final containment liner required at Dead Drop |
| **Karstwatch** | Overclocked Nanite Pack *(Consumable)* | 1x Astral Orb + 1x Refined Feedstock | High-density fuel burst for final relay defense |
| **Karstwatch** | Karst Capacitor Cell *(Consumable)* | 1x Meteor + 1x Refined Feedstock | Recharges Magnetic Railgun high-voltage capacitor cell to 100% (4 shots) |

---

## 8. Key Story Beats (Inset Arcs)
1. **The Captain's Mistake (Backstory):** Approaching Terresla with hysteresis-degraded relay liners, the captain pushed one final blind pinhole sync beyond thermal limits. Eddy-hotspot quench and flux slip cascaded, arc-welding the primary busbar, blinding the optical receiver with spallation snow, and killing the ship's last clean ballast wafer before the routing checksum finished.
2. **The Storage-Cache Quench Trap (Stratoa):** After losing a firefight inside a warlord vault, the protagonist is locked inside while the villain triggers a deliberate quench cascade using seeded paramagnetic tailings. The protagonist survives by taking cover behind one cool, evenly annealed pallet and intentionally grounding a secondary busbar away from the exit to crawl out through an ungrounded coolant duct.
3. **The Hostage Crisis (Aquatis):** A stranded passenger cadre is held on an offshore rig surrounded by pirates and sea beasts drawn to leaking EM noise. Extraction uses dry-mounted busbars (avoiding dielectric arcing), cold-basin water cooling diversions, and a tethered flux-slipping ballast wafer decoy to lure beasts into the pirate perimeter.
4. **The Final Act (The Pinhole & The Bed):**
   - Haul refined Quartis ballast to **Dead Drop**.
   - Hold the micro-wormhole relay open through live spallation snow, flux slip, and eddy-hotspot spikes long enough to transmit Terresla's beacon and download current galactic routing tables and astrometry.
   - Seal the colony into stasis pods (**putting everyone to bed**).
   - Blast off on a slow, heavy sub-light burn toward confirmed coordinates, leaving the stripped rock and warlord remnants behind.

---

## 9. Colonial Records, Field Logs & Oral Knowledge
- **Physical Records (Permanent Archive):** Terresla's five generations preserve critical history and engineering discipline on durable slate logs, refiner notebooks, charter primers, and personal journals—most notably the **Father's Guilt-Stricken Watch Diary** kept in the protagonist's quarters at Charterdown, along with geological surveys at *The Blind*, *Zero-Sum*'s Syndicate dossier, and engineering logs across Stratoa, Weir's Edge, Cinderstep, and Karstwatch. Once discovered, physical documents stay with the protagonist as a permanent personal archive.
- **Living Testimony (In-Person Only):** Colonists, dockmasters, kiln-bosses, and utility operators share operational warnings, rumors, and grievances face-to-face; their spoken advice is never transcribed into the protagonist's archive and must be sought out in person.
- **Field Armaments, Counter-Weapon Chain & Colonial Provisioning:** Standard cleaved basalt/Quartis utility blades include a compact inductive edge capacitor: holding the trigger charges the blade's cutting rim for a 360° **Inductive Spin Cleave** that clears surrounding hostiles before entering a brief thermal dissipation cooldown. Across the five Terresla underworlds, each Syndicate regional lieutenant relies on specialized failure-mode armor that bounces ordinary strikes and can only be cracked by a level-gated counter-weapon hidden in a dedicated annex past the preceding dungeon's mini-boss:
  1. **Stratoa → Ordnance Annex:** Past *Vanguard Lancer Voss*, a spallation-blinded optical bulkhead (requiring a synthesized *Spallation-Rated Visor*) seals the Level 3 **Syndicate Particle Lance** (`8%` nanite fuel/shot)—the only weapon whose collimated beam thermally punches through the Passivated Ceramic-Laminate Boarding Rig worn by Aquatis pirate *Corsair-Quartermaster Vane*.
  2. **Aquatis → Sunken Cold-Sink Vault:** Past *Corsair-Quartermaster Vane*, a 5-switch busbar combination lock (whose waterlogged slip was lost under Aquatis's west catwalk bridge by Weir's Edge tech *Dara*) guards the Level 5 **Basin-Quench Cleaver**, whose cryo-coolant channel triggers instant thermal-shock spallation in the superheated basalt-slag plating of Magmasa's *Kiln-Warden Korv*.
  3. **Magmasa → Slag-Forge Annex:** Past *Kiln-Warden Korv*, five Gen-2 thermal bleed valves—whose wiped sequence is remembered only by the hidden hermit at *The Blind* atop The Flank Summit—unlock the Level 7 **Kiln-Forged Magnetic Railgun**, a hypersonic electromagnetic slug launcher powered by a separate, expensive high-voltage capacitor cell (4 shots per charge, costly to recharge in Scrip or via printed Capacitor Cells) capable of shattering the laminated raw Quartis armor of *Warden-Subcommandant Sael*.
  4. **Quartis Depths → Crystal Seam Vault:** Past *Warden-Subcommandant Sael*, an annealed heat-sink bulkhead and resonance damper guard the Level 9 **Annealed Quartis Edge**, tuned to slice cleanly through the portable Flux-Slip Deflector Rig of Dead Drop's *Relay Praetorian Halvek*.
  5. **Dead Drop → Scuttle-Charge Sub-Array:** Before confronting the Syndicate Warlord in the Lattice Focal Core, the protagonist must heed forecourt warnings not to breach the rigged Focal Core threshold (which detonates an instant-kill Quench-Cascade Scuttle Charge), descend into the West Sub-Array, defeat *Praetorian Halvek* with the Annealed Quartis Edge, and disarm the scuttle interlock.
  Under the colony's goldsmith-scrip economy, nothing on the frontier is free: settlement Field Kitchens sell carryable Terresla rations (*Amber Root Jerky*, *Spiced Grain Broth*, *Basin Kelp & Skewer*, *Kiln-Roasted Terresla Stew*) for eating on the move during combat, while Refuel & Bunk Stations charge hazard-scaled scrip rates—cheap in safe Charterdown, steep in monster-haunted Cinderstep and Karstwatch—to rest, top off pressurized nanite canisters, and (at a steep ordnance surcharge) recharge high-voltage Railgun capacitor cells. Across Terresla's wider frontier, **Astral Orbs** are tightly rationed: only two **Orb Factories** (Breadbasket in the west and Weir's Edge in the east) can compress 5 metallic **Meteors** (richly concentrated in the impact craters of **The Bolide Scar** `[A0]`) into a single Orb to prime Matter Printer vats, patch the curving river's **Ferry Skiff & Docks** (`[D4]`–`[E5]`), and weld the 3 broken segments of the **Locksmouth-to-Cinderstep Colonial Railroad** (`[B1]`–`[A5]`). Exploring off-highway bush thickets, Breadbasket's **Amber-Back Grazer Farm**, Badlands **Sniper Nests** patrolled by flying *Magneto-Skimmers* and *Basalt Amber-Wings*, and 6 rusted **Colonial Survey Towers** (revealing 3×3 overworld sectors on the map) gives the protagonist the Orbs, Scrip, and experience needed to break the Syndicate's hardened regional bosses.