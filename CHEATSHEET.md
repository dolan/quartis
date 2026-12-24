# Quartis — Player Cheat Sheet & Quick Reference

> A spoiler-light "when you're stuck" reference covering every item, weapon, Matter Printer schematic, salvage location, quest, bounty, world repair, and dungeon puzzle in **Quartis** — with exact overworld coordinates (`[A0]`–`[F7]`).

---

## 1. Key Overworld Coordinates (`8 × 6` Grid: Rows `A–F` North→South, Cols `0–7` West→East)

| Location | Coord | Type | What's Here |
| :--- | :---: | :--- | :--- |
| **Charterdown** | `[D2]` | Safe Village | *Your Quarters* (free bed + footlocker), *Varen's Office*, *Longevity Clinic*, Bounty NPC (*Warden-Clerk Nola*), Kitchen, Refuel |
| **Breadbasket** | `[E1]` | Safe Village | **West Orb Factory**, Rancher Mylo's Grazer Farm (outside in `[E1]`), Kitchen, Refuel, Barn Meteor Chest |
| **Locksmouth** | `[B1]` | Safe Village | **UW1 Stratoa** entrance, *Old Gus's Fab* (Matter Printer), Bounty NPC (*Tube-Scout Jaro*), **West Rail Depot** (`[B1]`) |
| **Weir's Edge** | `[C6]` | Safe Village | **UW2 Aquatis** entrance, **East Orb Factory**, *Jin's & Reyes's* (Kitchen + Printer), Bounty NPC (*Harbor Marshal Ren*) |
| **Tollgate** | `[E3]` | Rough Outpost | Bandit-contested crossroads, Kitchen, Refuel (west of the `[E4]` river crossing) |
| **Cinderstep** | `[A5]` | Rough Outpost | **UW3 Magmasa** entrance, *Tarek's Annealing House* (Printer + Bounty NPC *Kiln-Scout Veda*), **East Rail Depot** (`[A5]`) |
| **Karstwatch** | `[F6]` | Rough Outpost | **UW4 Quartis Depths** entrance, *Okafor's Refining Lab* (Printer + Dead Drop Checklist), Kitchen, Refuel |
| **Dead Drop Ridge** | `[A7]` | Endgame Site | **END Dead Drop** entrance (Primary Lattice Relay) |
| **The Flank** | `[A1]`–`[A3]` | Volcano Ridge | Inactive shield volcano range; summit holds *The Blind* (`[A2]`) and Flank Scree Survey Tower (`[A3]`) |
| **Sumpwell** | `[C4]`–`[D5]` | Coolant Basin | Water catchment wetlands, curving river ferry corridor (`[D4]`/`[E4]`), and Sumpwell Weir Survey Tower (`[C5]`) |
| **The Blind** | `[A2]` | Outlier Cottage | Hermit who knows the **Magmasa Annex 5-valve code** (must visit in person) + `2× Meteor` chest + Geology book |
| **Zero-Sum** | `[F0]` | Outlier Cottage | Hidden `1× Astral Orb` chest + Syndicate manifesto |
| **The Bolide Scar** | `[A0]` | Hazard Basin | High-risk Apex farming zone: **`42%` Meteor drop rate** + `3× Meteor` chest |
| **River Ferry Crossings** | `[D4]`, `[E4]` | Fast Travel | 4 paired docks along the curving river (`A4..F4`); opens the **Ferry Route Chart** once repaired |

---

## 2. Weapons & Armor

Weapons are permanently stored in `Owned Weapons` and switched anytime from **Inventory (`I`)** once you meet `Min LV`.

- **Secondary Tool — Magnetic Grapple-Reel (`K` / `Shift` / Gamepad `B` / Mobile Right-Slide):** Fires a tethered magnetic grapple hook on your current `z` layer that scoops drops (Scrip, Meteors, Orbs, Salvage) across gaps, trips distant mechanical breaker switches, interrupts/pulls light enemies, and reels you across short open pit gaps when latching onto solid anchor walls/pillars.

### Weapons

| Weapon | Kind | Stats | Min LV | Fuel / Charge | Where Found | How to Acquire / Primary Role |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| **Colonial Utility Blade** | Melee | `+0 ATK` | 1 | None | Starting gear | Starter blade. Can hold Attack for **360° Inductive Spin Cleave**. |
| **Quartis Cutter** | Melee | `+3 ATK` | 1 | None | *Your Quarters* (`[D2]`, Charterdown) | Open the footlocker chest in your starting room (`tile 13, 5`). Easy day-1 upgrade! |
| **Syndicate Particle Lance** | Particle Beam | `+8 ATK` | 3 | `8%` Nanites / shot | **Stratoa: Ordnance Annex** (`stratoa_annex`, via `[B1]`) | Defeat *Vanguard Lancer Voss*, print **Spallation-Rated Visor** to pass the annex bulkhead, flip the optical switch. **Required to damage Corsair Vane (Aquatis).** |
| **Basin-Quench Cleaver** | Melee | `+12 ATK` | 5 | None | **Aquatis: Cold-Sink Vault** (`aquatis_annex`, via `[C6]`) | Defeat *Corsair-Quartermaster Vane*, solve the 5-switch busbar combo (`1:ON, 2:OFF, 3:ON, 4:ON, 5:OFF`). **Required to damage Kiln-Warden Korv (Magmasa).** |
| **Kiln-Forged Magnetic Railgun** | Railgun | `+18 ATK` | 7 | `25%` Capacitor Cell / shot | **Magmasa: Slag-Forge Annex** (`magmasa_annex`, via `[A5]`) | Defeat *Kiln-Warden Korv*, enter the 5-valve kiln bleed code from *The Blind* (`[A2]`): `1:OFF, 2:ON, 3:ON, 4:OFF, 5:ON`. **Required to damage Warden Sael (Quartis).** |
| **Annealed Quartis Edge** | Melee | `+22 ATK` | 9 | None | **Quartis: Crystal Seam Vault** (`quartis_annex`, via `[F6]`) | Defeat *Warden-Subcommandant Sael*, bring **Annealed Heat-Sink Liner** to pass the bulkhead, flip the resonance damper switch. **Required to damage Praetorian Halvek (Dead Drop).** |

### Armor

| Armor | Stats | Min LV | Where Found | How to Acquire |
| :--- | :---: | :---: | :--- | :--- |
| **Passivated Plate** | `+4 DEF` | 2 | **Magmasa** (`magmasa`, via `[A5]`) | Inside the southeast Vault Furnace chest (`z = 0`, `tile 53, 37`), behind the local key door (`magmasa_kiln_door`). |

---

## 3. Matter Printer Schematics (Permanent Rigging & Consumables)

> **Important:** Each staging village's Matter Printer catalytic vat starts dry and must be **primed once with `1× Astral Orb`** before it can print recipes.

| Item | Printer Location | Type | Cost | What It Does |
| :--- | :--- | :--- | :--- | :--- |
| **Spallation-Rated Visor** | Locksmouth (`[B1]`, *Old Gus's Fab*) | Permanent Key Tool | `1× Orb` + `1× Tinted Silica` | Prevents plasma-snow blindness in Stratoa vents; **unlocks Stratoa Annex bulkhead** (Particle Lance). |
| **Sacrificial Shim Pack** | Locksmouth (`[B1]`, *Old Gus's Fab*) | Consumable | `2× Meteor` + `1× Raw Basalt Slag` | Absorbs spallation/dusting in Stratoa repeaters. |
| **Passivation Cladding Kit** | Weir's Edge (`[C6]`, *Jin's & Reyes's*) | Permanent Key Tool | `2× Orb` + `1× Basin Ceramic` | Stops wet-deck dielectric arcing on high-gradient busbars. |
| **Amphibious Thruster Cell** | Weir's Edge (`[C6]`, *Jin's & Reyes's*) | Permanent Key Tool | `1× Meteor` + `1× Sunken Relay Core` | Extends underwater traversal around the Aquatis hostage rig. |
| **Hysteresis-Reset Frame** | Cinderstep (`[A5]`, *Tarek's Annealing House*) | Permanent Key Tool | `2× Meteor` + `2× Orb` + `1× Magmasa Vent Core` | Slows hysteresis creep on pylon sprints; **unlocks Quartis Depths containment bulkhead**. |
| **Annealed Heat-Sink Liner** | Cinderstep (`[A5]`, *Tarek's Annealing House*) | Permanent Key Tool | `1× Meteor` + `1× Magmasa Vent Core` | Raises thermal ceiling against eddy-hotspot spikes; **unlocks Quartis Annex bulkhead** (Annealed Quartis Edge). |
| **Railgun Capacitor Cell** | Cinderstep (`[A5]`, *Tarek's Annealing House*) | Consumable | `1× Meteor` + `1× Magmasa Vent Core` | Recharges the **Magnetic Railgun** capacitor cell to `100%` (4 shots). |
| **Aperture-Grade Housing** | Karstwatch (`[F6]`, *Okafor's Refining Lab*) | Permanent Key Tool | `3× Meteor` + `3× Orb` + `1× High-Purity Quartis` | **Unlocks Dead Drop's final containment bulkhead** & activates the Primary Lattice Relay Console to win the game. |
| **Overclocked Nanite Pack** | Karstwatch (`[F6]`, *Okafor's Refining Lab*) | Consumable | `1× Orb` + `1× Refined Feedstock` | High-density nanite fuel burst for the final relay defense. |
| **Karst Capacitor Cell** | Karstwatch (`[F6]`, *Okafor's Refining Lab*) | Consumable | `1× Meteor` + `1× Refined Feedstock` | Recharges the **Magnetic Railgun** capacitor cell to `100%` (4 shots). |

---

## 4. Currencies, Rare Drops, Salvage & Provisions

### Currencies & Rare Materials
- **Ledger Scrip (`G`):** Dropped by all enemies and awarded by quests/bounties. Spent at Field Kitchens and Refuel/Railgun Stations.
- **Meteors:** Rare `3%` world mob drop. **Best sources:**
  - **The Bolide Scar (`[A0]`):** `42%` drop rate from Apex mobs + `3× Meteor` chest.
  - **Sniper Nests (`[B3]`, `[E5]`, `[F3]`):** Each elevated nest holds a `2× Meteor` chest.
  - **Viaduct Bridges & Bush Pockets:** Many wetland/coast/karst viaducts (`z = 1`) and grassland bush pockets hold `1× Meteor` chests.
  - **Fixed Chests:** Breadbasket Barn (`[E1]`, `1×`), *The Blind* (`[A2]`, `2×`), `[C2]` Survey Cache (`2×`), `[E6]` Karst Fissure Grapple Cache (`2×`), Stratoa (`2×`), Aquatis (`1×`), Magmasa (`2×`), Quartis (`2×`), Dead Drop (`2×`).
- **Astral Orbs:** Ultra-rare `0.2%` mob drop. **Reliable sources:**
  - **Orb Factories (`5× Meteors + 15% Nanites → 1× Astral Orb`):** Located in **Breadbasket (`[E1]`)** and **Weir's Edge (`[C6]`)**.
  - **All 4 Kill Bounties:** `1× Orb` each (`4` total).
  - **Rancher Mylo's 5 Grazers (`[E1]`):** `1× Orb`.
  - **Colonial Survey Towers:** `1× Orb` every 2nd tower pinged (`3` total across all 6 towers).
  - **Fixed Chests:** *Zero-Sum* (`[F0]`, `1×`), `[D5]` Sumpwell Culvert Grapple Cache (`1×`), Stratoa (`1×`), Aquatis (`2×`), Quartis (`2×`), Dead Drop (`2×`).
- **Dungeon Keycards (`KEY`):** Scoped strictly to their home dungeon (`Zero-Softlock` — keys never carry across dungeons).

### Underworld Salvage Feedstocks (7 Total)

| Salvage | Found In | Elevation / Spot | Used For |
| :--- | :--- | :--- | :--- |
| **Raw Basalt Slag** | Stratoa (`stratoa`) | `z = 2` (`tile 23, 4`) — north exhaust overlook | *Sacrificial Shim Pack* |
| **Tinted Silica** | Stratoa (`stratoa`) | `z = 0` (`tile 54, 35`) — SE quench cache vault | **Spallation-Rated Visor** |
| **Basin Ceramic** | Aquatis (`aquatis`) | `z = 0` (`tile 53, 35`) — SE lower basin deck | **Passivation Cladding Kit** |
| **Sunken Relay Core** | Aquatis (`aquatis`) | `z = 2` (`tile 54, 5`) — NE upper rig platform | **Amphibious Thruster Cell** |
| **Magmasa Vent Core** (`×2`) | Magmasa (`magmasa`) | `z = 2` (`tile 34, 4`) — north vent crown | **Hysteresis-Reset Frame**, **Annealed Heat-Sink Liner**, *Railgun Capacitor Cell* |
| **High-Purity Quartis** | Quartis Depths (`quartis_depths`) | `z = 2` (`tile 50, 5`) — NE crystal crown | **Aperture-Grade Housing** |
| **Refined Feedstock** | Quartis Depths (`quartis_depths`) | `z = 1` (`tile 22, 13`) — mid-west upper deck | *Overclocked Nanite Pack*, *Karst Capacitor Cell* |

### Field Kitchen Rations & Refueling
Carry rations in Inventory and quick-eat mid-combat with **`H`** (or Gamepad `Y` / mobile `EAT` pill).

| Dish | Cost | Heals | Sold In Regions (Mob Tier) |
| :--- | :---: | :---: | :--- |
| **Amber Root Jerky** | `15 G` | `+18 HP` | All kitchens (Tier 1+) |
| **Spiced Grain Broth** | `30 G` | `+36 HP` | All kitchens (Tier 1+) |
| **Basin Kelp & Skewer** | `52 G` | `+60 HP` | Weir's Edge, Tollgate, Cinderstep, Karstwatch (Tier 3+) |
| **Kiln-Roasted Terresla Stew** | `85 G` | `+95 HP` | Cinderstep, Karstwatch (Tier 6+) |

- **Refuel & Bunk Stations:** Restore `100% HP` + `100% Nanite Fuel` for `12 G × Area Mob Level` (`12 G` in Charterdown/Breadbasket up to `108 G` in Karstwatch).
- **Railgun Capacitor Recharge (at Refuel Stations):** `170 G + 10 G × Area Mob Level` (`180 G`–`270 G`).
- **Your Bed (*Your Quarters*, `[D2]`):** Free rest restoring `100% HP` (does not refill nanites or railgun charge).

---

## 5. Quests, Bounties & World Infrastructure

### Kill-Count Bounties (4 Contracts)

| Quest | Quest Giver | Location | Goal | Reward |
| :--- | :--- | :--- | :--- | :--- |
| **Cull 20 Shard Stalkers** | *Warden-Clerk Nola* | Charterdown (`[D2]`) | Defeat `20` Shard Stalkers (grasslands) | `1× Astral Orb` + `100 G` |
| **Clear 20 Basalt Mites** | *Tube-Scout Jaro* | Locksmouth (`[B1]`) | Defeat `20` Basalt Mites (forests / Stratoa) | `1× Astral Orb` + `120 G` |
| **Eliminate 15 Syndicate Raiders** | *Harbor Marshal Ren* | Weir's Edge (`[C6]`) | Defeat `15` Syndicate Raiders (badlands / Aquatis) | `1× Astral Orb` + `150 G` |
| **Scrap 20 Kiln Drones** | *Kiln-Scout Veda* | *Tarek's Annealing House* (`[A5]`, Cinderstep) | Defeat `20` Kiln Drones (volcanic / Magmasa) | `1× Astral Orb` + `1× Meteor` + `200 G` |

### Overworld Side Quests

| Quest | Giver / Start | Goal & Exact Coordinates | Reward |
| :--- | :--- | :--- | :--- |
| **5 Stray Amber-Back Grazers** | *Rancher Mylo* (`[E1]` Breadbasket Valley, outside village) | Tag all 5 stray grazers in: **`[D1]`**, **`[E0]`**, **`[E2]`**, **`[F1]`**, **`[F2]`** | `+15 G` per grazer + **`1× Astral Orb` + `150 G`** when all 5 return |
| **6 Colonial Survey Towers** | *Chief Varen's* Survey Network (self-starting) | Ping all 6 survey masts at: **`[B0]`** (`z=0`), **`[A3]`** (`z=1`), **`[C5]`** (`z=1`), **`[E5]`** (`z=1`), **`[F2]`** (`z=1`), **`[F7]`** (`z=1`) | Reveals full `3×3` map fog around each tower + **`80 G` each** + **`1× Astral Orb` on towers #2, #4, #6** (`3` Orbs total) |

### World Fast-Travel Infrastructure

| System | Where to Start | Repair Requirements & Coordinates | Unlock / Benefit |
| :--- | :--- | :--- | :--- |
| **Terresla River Ferry** (North–South & Cross-River) | *Boatwright Callum* at **West River Dock (`[D4]`)** | 1. **Ferry Skiff (`[D4]` West):** `60% Nanites` + `1× Astral Orb` (unlocks `[D4]` West ↔ `[D4]` East)<br>2. **Southern Crossing (`[E4]` West or East):** `40% Nanites` + `1× Meteor` (unlocks `[E4]` West & `[E4]` East) | Opens the interactive **Ferry Route Chart** from any working dock to travel directly to any other working dock (`[D4]` W/E, `[E4]` W/E). |
| **Colonial Railroad Express** (East–West) | **Locksmouth Railhead (`[B1]`)** or **Cinderstep Railhead (`[A5]`)** | Repair all 3 broken rail segments (`1× Astral Orb` + `30% Nanites` each) with the Rail Foremen at **`[B2]`**, **`[B4]`** (west bank), and **`[B5]`** | Instant express transit between **Locksmouth (`[B1]`)** and **Cinderstep (`[A5]`)**. |

---

## 6. Dungeon Progression & Puzzle Quick-Reference ("When You're Stuck")

| Order | Dungeon (Staging Hub) | Entry / Deep Gate | Mini-Boss & Counter-Weapon | Annex Puzzle & Reward | Main Boss & Artifact |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Stratoa** (`[B1]` Locksmouth) | Open entry | **Vanguard Lancer Voss** — vulnerable to starter blades (*Artifact: Vanguard Emitter Core*) | **Stratoa Annex:** Print **Spallation-Rated Visor** to pass bulkhead → flip optical switch → **Lv 3 Syndicate Particle Lance** | **Cache Enforcer** (*Annealed Busbar Core*) |
| **2** | **Aquatis** (`[C6]` Weir's Edge) | Cross river via Ferry (`[D4]`/`[E4]`) | **Corsair-Quartermaster Vane** — **requires Lv 3 Particle Lance** (*Artifact: Corsair Ceramic Buckler*) | **Aquatis Annex:** 5-switch busbar combo **`1:ON, 2:OFF, 3:ON, 4:ON, 5:OFF`** (clue slip hidden under west `z=1` bridge at `z=0` in Aquatis) → **Lv 5 Basin-Quench Cleaver** | **Boarding Chief** (*Hostage Rig Transponder*) |
| **3** | **Magmasa** (`[A5]` Cinderstep) | Walk east/north or ride Railroad | **Kiln-Warden Korv** — **requires Lv 5 Basin-Quench Cleaver** (*Artifact: Quenched Slag Manifold*) | **Magmasa Annex:** 5-valve kiln bleed code **`1:OFF, 2:ON, 3:ON, 4:OFF, 5:ON`** (learned from hermit inside *The Blind* `[A2]`) → **Lv 7 Kiln-Forged Magnetic Railgun** | **Crown Sentinel** (*Plume Annealing Stabilizer*) |
| **4** | **Quartis Depths** (`[F6]` Karstwatch) | Deep bulkhead requires **Hysteresis-Reset Frame** | **Warden-Subcommandant Sael** — **requires Lv 7 Magnetic Railgun** (*Artifact: Cleaved Quartis Crest*) | **Quartis Annex:** Bring **Annealed Heat-Sink Liner** to pass bulkhead → flip resonance damper → **Lv 9 Annealed Quartis Edge** | **Vault Guardian** (*High-Purity Quartis Prism*) |
| **END** | **Dead Drop** (`[A7]` Dead Drop Ridge) | Containment bulkhead requires **Aperture-Grade Housing** | **Relay Praetorian Halvek** (inside *Dead Drop Annex*) — **requires Lv 9 Annealed Quartis Edge** (*Artifact: Praetorian Flux Coil*) | **CRITICAL:** Do **NOT** enter the Focal Core before disarming the **Quench-Cascade Scuttle Charge**! Enter **Dead Drop Annex** (west), defeat Halvek, flip the upper **disarm interlock**, then face the Warlord. | **Syndicate Warlord** (*Lattice Astrometry Key*) → Activate **Primary Lattice Relay Console** with *Aperture-Grade Housing* to finish! |
