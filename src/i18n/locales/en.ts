export interface LoreDocumentEntry {
  title: string;
  subtitle: string;
  pages: string[];
}

export interface LocaleDictionary {
  ui: Record<string, string>;
  lore: Record<string, LoreDocumentEntry>;
}

/**
 * Canonical English (`en`) localization bundle.
 * All readable books, diaries, field logs, road signs, and UI chrome strings live here
 * so additional locales can be added cleanly without touching engine logic.
 */
export const EN_LOCALE: LocaleDictionary = {
  ui: {
    'tab.inventory': 'STATUS & INV [I]',
    'tab.archive': 'ARCHIVE [L]',
    'tab.map': 'MAP [M]',
    'btn.resume': '✕ RESUME',
    'btn.zoomSector': 'Zoom Current Sector',
    'btn.showLocalMap': 'Show Current Area Map',
    'btn.showOverworld': 'Show Terresla Overworld',
    'modal.paused': 'PAUSED',
    'modal.pageIndicator': 'PAGE {page} / {total}',
    'modal.continueDesktop': 'E / SPACE / CLICK TO CONTINUE ▼',
    'modal.continueMobile': 'TAP ANYWHERE TO CONTINUE ▼',
    'modal.nextPageDesktop': '→ / E / SPACE: NEXT PAGE  •  ←: PREV  •  ESC: CLOSE',
    'modal.nextPageMobile': 'TAP RIGHT: NEXT PAGE  •  TAP LEFT: PREV',
    'modal.lastPageDesktop': '←: PREV  •  E / SPACE / CLICK: CLOSE ▼',
    'modal.lastPageMobile': 'TAP LEFT: PREV  •  TAP RIGHT: CLOSE ▼',
    'modal.archivedNotice': 'Added to Permanent Archive [I / L]',
    'prompt.read': '[E] Read {kind}: {title}',
    'prompt.talk': '[E] {name} — {action}',
    'inv.section.dungeon': 'Local Dungeon Status — {name}',
    'inv.section.status': 'Advanced Status — {avatar} (LV {level})',
    'inv.section.rigging': 'Permanent Rigging & Access Keys (Matter Printer)',
    'inv.section.salvage': 'Underworld Salvage Feedstocks',
    'inv.section.saves': 'Save / Load Colony Ledger (3 Slots)',
    'inv.saves.note': 'Loading restores at the entrance of your current dungeon, or at home in Your Quarters (Terresla) if saved outside a dungeon.',
    'inv.saves.slotLabel': 'Slot {slot}',
    'inv.saves.empty': 'Empty Slot — No recorded snapshot',
    'inv.saves.saveBtn': 'SAVE',
    'inv.saves.overwriteBtn': 'OVERWRITE',
    'inv.saves.loadBtn': 'LOAD',
    'inv.saves.deleteBtn': 'CLEAR',
    'inv.saves.savedFrom': 'Saved at: {place}',
    'inv.saves.restoreTo': 'Respawn: {place}',
    'inv.section.archive': 'Permanent Lore Archive (Collected Notes, Books & Logs)',
    'inv.archive.empty': 'No notes, books, or logs collected yet. Inspect readable items in the world to archive them permanently. (Informational NPCs must be met in person.)',
    'inv.archive.note': 'Informational NPCs are not archived here and must be visited in person.',
    'inv.archive.pages': '{count} pages',
    'inv.archive.prev': '← Prev Page',
    'inv.archive.next': 'Next Page →',
    'inv.archive.close': 'Back to Archive List',
    'map.overworldTitle': 'Terresla Overworld — Explored Terrain',
    'map.overworldMeta': 'Current: {name} • Sectors Visited: {visited} / {total}',
    'map.localTitle': '{name} — Explored Floor Plan',
    'map.localMeta': 'Elevation: Z = {z} • Explored: {pct}%',
    'kind.diary': 'Diary',
    'kind.book': 'Book',
    'kind.note': 'Note',
    'kind.log': 'Field Log',
    'kind.sign': 'Sign',
    'banner.underworld': 'UNDERWORLD SECTOR',
    'banner.annex': 'UNDERWORLD ANNEX',
    'banner.endgame': 'ENDGAME SECTOR',
    'banner.endgameAnnex': 'RELAY SUB-ARRAY',
    'banner.test': 'SECTOR ENTRY',
  },
  lore: {
    lore_fathers_diary: {
      title: 'Torn Watch Journal — Last Pages',
      subtitle: 'Tucked under a loose deck plate in Your Quarters',
      pages: [
        'Shift 14. Forty-two years in the cold box and my hands still shake on the throttle. Thirty thousand names on my manifest. Every time the ship woke me up, the liners felt tighter—less room for error.',
        'Varen told me to wait. Said the window was too thin, said we should drift another ten years dark before trying the handshake. I signed the override anyway. I was tired of waiting.',
        'The floor hummed before the alarm even chirped. Something pulled sideways, the main bar welded shut, and our last clean wafer shattered into blinding white snow—two seconds before the numbers finished.',
        'Nobody in Charterdown forgets a name. Too many old eyes still awake under this orange sun. If you ever find clean crystal down in the deep dark... carry it up to the silent dish on the ridge. Finish what I broke. — Dad',
      ],
    },
    lore_terresla_geology: {
      title: 'Dog-Eared Survey Notebook',
      subtitle: 'Found inside the hermit shack "The Blind"',
      pages: [
        'Orange sun. Quiet sky. Ground hasn\'t moved an inch in a million years—that\'s why the old lava tubes up north and the deep caves out east never collapsed.',
        'Still can\'t sleep over what the drills found. Zero heavy ballast in the whole crust. Not scarce—gone. Like somebody scraped this rock clean ages before we ever got here.',
        'All that\'s left down in the deep dark is that brittle glass crystal. Cuts clean if you bake it right, shatters into blinding dust if you rush it.',
      ],
    },
    lore_goldsmith_primer: {
      title: 'Stained Ledger Slip',
      subtitle: 'Pinned behind the Charterdown drydock desk',
      pages: [
        'No wire reaches home from out here, so paper is only worth what the vault can back. Keep the scrip honest and the local vats running.',
        'As long as the northern dish stays dark, no freighter knows where to aim. No beacon, no star-charts, no way out.',
      ],
    },
    lore_charter_compact: {
      title: 'Clinic Notice — Five Generations',
      subtitle: 'Charterdown Longevity Clinic',
      pages: [
        'Thirty thousand people, five generations still walking around thanks to the clinic. Nobody gets a crib without an open pod slot on the hull manifest.',
        'Marriage charters run five to twenty years—renew or walk away clean. Life\'s too long to fake a promise, and too long to forget a bad captain.',
      ],
    },
    lore_stratoa_quench: {
      title: 'Scratched Basalt Warning',
      subtitle: 'Wedged into a pipe clamp in Stratoa',
      pages: [
        'Syndicate boys have been dumping rusty iron dust into the tube relays. Makes the fields pull sideways and turns the wafers into blinding white snow.',
        'If the deck hums before the warning light blinks, don\'t bolt for the main door. Duck behind a cold grey pallet until the heat passes.',
        'Then trip the far grounding breaker. Bleeds the bite out of the floor so you can crawl clear through the dry duct.',
      ],
    },
    lore_aquatis_rig_log: {
      title: 'Salt-Stained Dock Slip',
      subtitle: 'Left on a crate at Weir\'s Edge',
      pages: [
        'Never step on wet steel when the line\'s hot—it\'ll jump straight into your boots. Stick to dry catwalks or get Reyes to clap cladding on your rig.',
        'Those big shapes in the dark water aren\'t trained pets. They chase noisy magnets and stink-barrels. Drop a bad wafer near the pirate line and watch.',
      ],
    },
    lore_magmasa_kilns: {
      title: 'Sooty Kiln-Hand Margin Notes',
      subtitle: 'Cinderstep Annealing House',
      pages: [
        'Real imperial ballast? Never seen a gram of it. Around here we split raw pit-glass, sort it, bake it in the plume kilns, and pray it doesn\'t crack.',
        'Watch the pylon bridges down in Magmasa. Every time you trip one, the safe window gets shorter. The metal remembers until a reset frame wipes it clean.',
      ],
    },
    lore_zero_sum_manifesto: {
      title: 'Half-Burned Cipher Sheet',
      subtitle: 'Hidden under a floorboard in "Zero-Sum"',
      pages: [
        'Forget the convoy raids—that\'s just pocket change. Every poisoned relay and every hijacked barge serves one order: keep the ridge dish blind.',
        'No ping means no Rim auditors and no fresh star-charts for the drydock. As long as nobody phones home, the Warlord owns the whole rock.',
      ],
    },
    lore_dead_drop_checklist: {
      title: 'Smudged Grease-Pencil Note',
      subtitle: 'Karstwatch Refining Lab',
      pages: [
        'Three meteors, three orbs, and the cleanest crystal from the bottom of the pit. Press the housing here at the Last Fab.',
        'Haul it up to Dead Drop Ridge. Hold the pinhole open through the snow and heat till the star-map drops—then put everyone to bed.',
      ],
    },
    lore_stratoa_annex_log: {
      title: 'Syndicate Ordnance Transfer Slip',
      subtitle: 'Stratoa Ordnance Annex',
      pages: [
        'Sealed the collimated Particle Lance behind the spallation bulkhead. Without a Spallation-Rated Visor from Locksmouth, the optical interlock stays blind.',
        'Vane down in Aquatis welded ceramic busbar laminate over his boarding rig—blades bounce right off, so keep this beam carbine locked away from colonists.',
      ],
    },
    lore_aquatis_switch_slip: {
      title: 'Waterlogged Busbar Combination Slip',
      subtitle: 'Found Under the Aquatis West Bridge',
      pages: [
        'Dara\'s hand-scrawled Cold-Sink Vault combination (Switches 1 through 5):\n\n1: ON (CLOSED)\n2: OFF (OPEN)\n3: ON (CLOSED)\n4: ON (CLOSED)\n5: OFF (OPEN)',
        'Note at the bottom: "Don\'t drop this under the wet catwalk again—32 combinations is way too many to guess while the deck arcs."',
      ],
    },
    lore_aquatis_annex_log: {
      title: 'Cold-Sink Armory Manifest',
      subtitle: 'Aquatis Sunken Cold-Sink Vault',
      pages: [
        'Stowed the cryo-channeled Basin-Quench Cleaver in the cold vault. Its supercooled edge shatters hot basalt-slag plating on contact.',
        'If anyone heads north to Magmasa\'s kilns, Kiln-Warden Korv\'s slag jacket won\'t crack without rapid thermal-shock quenching.',
      ],
    },
    lore_magmasa_annex_log: {
      title: 'Prototype Railgun Test Ledger',
      subtitle: 'Magmasa Slag-Forge Annex',
      pages: [
        'Kiln-Forged Magnetic Railgun prototype passed fracture trials. Its hypersonic slug cleaves laminated raw Quartis straight along the crystal planes—the only thing that breaks Warden Sael\'s armor in Quartis Depths.',
        'Warning: The high-voltage capacitor cell drains 25% per shot and costs a fortune in Scrip (or a printed Capacitor Cell) to recharge. Make every slug count.',
      ],
    },
    lore_quartis_annex_log: {
      title: 'Crystal Seam Resonance Report',
      subtitle: 'Quartis Crystal Seam Vault',
      pages: [
        'Annealed Quartis Edge finalized behind the heat-sink bulkhead. Unlike crude steel or stray beams, its diamagnetically tuned lattice slices cleanly through portable Flux-Slip Deflector Rigs.',
        'The Warlord\'s Praetorian Halvek guards the Dead Drop sub-array with one of those deflectors—don\'t face him without this blade.',
      ],
    },
    lore_dead_drop_forecourt_warn: {
      title: 'Smuggled Relay Tech Warning',
      subtitle: 'Dead Drop Forecourt',
      pages: [
        'DANGER — DO NOT BREACH THE FOCAL CORE STAIRS! The Warlord wired a Quench-Cascade Scuttle Charge to the upper blast threshold.',
        'Stepping onto the Focal Core threshold before disarming it will detonate the charge instantly. Take the West Relay Ring hatch into the Sub-Array to disarm the interlock first.',
      ],
    },
    lore_dead_drop_scuttle_warn: {
      title: 'Scuttle-Charge Wiring Schematic',
      subtitle: 'Dead Drop Scuttle-Charge Sub-Array',
      pages: [
        'Primary Scuttle Charge is live on the Focal Core threshold. Praetorian Halvek holds the approach gate with a Flux-Slip Deflector Rig.',
        'Defeat Halvek using the Level 9 Annealed Quartis Edge, climb to the upper disarm deck, and throw the Scuttle-Charge Disarm switch before confronting the Warlord.',
      ],
    },
    // Environmental Road Signs (read on location; do NOT archive in inventory)
    sign_charterdown_crossroads: {
      title: 'Weathered Milepost',
      subtitle: 'Charterdown Crossroads',
      pages: [
        'NORTH: Amber Downs → Red Woods → The Flank\nWEST & NORTH: Locksmouth & Old Tubes\nSOUTH: Breadbasket & Tollgate\nEAST: Sumpwell Canals → Weir\'s Edge',
      ],
    },
    sign_tollgate_warning: {
      title: 'Chalkboard Warning',
      subtitle: 'Tollgate Overpass',
      pages: [
        'NO LAW PAST THIS BRIDGE. Raiders in the badlands, worse things out by the crystal sinkholes. Pack food and sharper steel before heading east.',
      ],
    },
    sign_karstwatch_danger: {
      title: 'Scratched Metal Sign',
      subtitle: 'Karstwatch Rim',
      pages: [
        'KEEP BACK FROM THE PIT. Sentinels tear through light gear. Deep gate won\'t budge without a reset frame from the kilns.',
      ],
    },
    sign_dead_drop_gate: {
      title: 'Rusted Bulkhead Stencil',
      subtitle: 'Dead Drop Ridge',
      pages: [
        'RESTRICTED — PRIMARY DISH ACCESS. Warlord vanguard ahead. Bulkhead sealed—requires Aperture-Grade Housing.',
      ],
    },
  },
};
