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
  },
  lore: {
    lore_fathers_diary: {
      title: "Captain's Private Log — Final Entry",
      subtitle: 'Recovered from Your Quarters (Charterdown Unit 4-B)',
      pages: [
        'Watch Shift 14 — Terresla Orbit Approach. Forty-two years in sub-light transit and my hands will not stop shaking. The stasis hull carried thirty thousand souls on my signature. Every rotation awake under the ship AI felt heavier than the last, watching our diamagnetic relay liners accumulate hysteresis creep hop after hop.',
        'Chief Vance flagged the thermal margin six hours before the sync window. The safe envelope had shrunk too thin for a blind pinhole handshake. I overrode him anyway. The colony was already years overdue on fresh Lattice astrometry, and I was too proud—and too tired—to sit another decade dark in orbit waiting on a staggered freight leg.',
        'The eddy-hotspot quench hit a grain boundary before global telemetry even chimed. Flux slip yanked the containment cavity sideways, arc-welding the primary busbar straight into the hull mount. Our last clean Imperial-grade ballast wafer spalled into ionized plasma snow, blinding the optical receiver two seconds before the routing checksum closed.',
        'If you are reading this, you already know what they whisper behind your back in Charterdown. Longevity medicine keeps five generations alive under this orange star—nobody here forgets a name or a mistake. I marooned thirty thousand people on a stripped rock. If you ever reach the deep karst and haul clean Quartis up to Dead Drop, finish the handshake I broke. — Dad',
      ],
    },
    lore_terresla_geology: {
      title: 'Geological Monograph: The Stripped Crust',
      subtitle: 'Hand-Bound Survey — Outlier "The Blind"',
      pages: [
        'Terresla orbits a calm K2V orange dwarf whose twenty-to-fifty-billion-year lifespan gave this world extraordinary chemical maturity. Its warm amber sunlight feeds native olive, russet, and bronze flora without the violent flare storms of smaller red dwarfs.',
        'Below the soil, Terresla follows a cooling-Mars tectonic model: localized mantle hotspot plumes built the shield volcano of The Flank and still heat Magmasa, yet plate tectonics died eons ago. Without shifting plates shearing the crust, Stratoa\'s basaltic lava tubes and Quartis\'s deep karst caverns survive intact for millions of years.',
        'One anomaly defies every colonial survey: Terresla\'s crust contains zero natural Imperial-grade diamagnetic ballast. The mineral signatures prove it was stripped clean epochs before humanity ever launched sub-light ships. Only biogenic, pressure-grown Quartis crystal remains—brittle, derated, and unforgiving.',
      ],
    },
    lore_goldsmith_primer: {
      title: 'Rim Economics: Goldsmith Notes & Relay Freight',
      subtitle: 'Charterdown Drydock Operations Manual',
      pages: [
        'Wormholes in human space are strictly microscopic Lattice communications apertures—never ship corridors. Physical transit between stars takes decades in cold sleep. Because off-world bank clearing is impossible across sub-light decades, Rim colonies settle trade through local verifiable notes backed by an audited ledger, modeled on 18th-century goldsmith banking.',
        'Most food, metal, and nanite feedstock is produced locally. Only unevenly distributed critical inputs—above all diamagnetic ballast—ride the staggered sub-light freight chain. As long as each colony keeps its Lattice beacon lit and adds its leg, distance never breaks the lifeline.',
      ],
    },
    lore_charter_compact: {
      title: 'Charterdown Social Compact',
      subtitle: 'Longevity Clinic & Civic Registry Summary',
      pages: [
        'With roughly thirty thousand citizens spanning five living generations, Terresla\'s survival hinges on hard life-support accounting. Every birth requires a Pod/Scrubber Allocation tied directly to stasis-hull manifest capacity and atmospheric recycling headroom.',
        'Personal partnerships are registered as fixed-term Marriage Charters running five to twenty years. Charters are warm, practical, and renewed or concluded cleanly when terms expire—nobody wastes a two-hundred-year lifespan pretending a contract lasts forever when life changes.',
      ],
    },
    lore_stratoa_quench: {
      title: 'Scratched Note: Surviving a Quench Trap',
      subtitle: 'Found in Stratoa Basalt Tubes',
      pages: [
        'Syndicate sappers have been dumping paramagnetic iron and nickel tailings into Stratoa\'s repeaters. Paramagnetic impurities drag field lines inward—Flux Slip—skewing containment until brittle Quartis wafers fracture into blinding ionized plasma snow (Spallation & Dusting).',
        'Worst of all is Eddy-Hotspot Quench: grain-boundary defects spike locally before room telemetry warns. If you ever get locked in a warlord storage cache during a cascade, do not run blindly for the main door.',
        'Take cover behind a cool, evenly annealed ballast pallet to ride out the thermal pulse, then trip the secondary busbar grounding breaker away from the exit. Grounding the busbar bleeds the field so you can crawl clear through an ungrounded coolant duct.',
      ],
    },
    lore_aquatis_rig_log: {
      title: 'Weir\'s Edge Rig Safety & Extraction Memo',
      subtitle: 'Dockmaster Maren — Aquatis Cold-Sink Operations',
      pages: [
        'Aquatis\'s flooded basin serves as an immense thermal sink, but water turns failed liner passivation lethal. Dielectric / Liner Arcing punches straight from wet high-gradient busbars into steel decks and boots. Stay on dry-mounted catwalks, trip the busbar isolation breaker, or print a Passivation Cladding Kit at Reyes\'s shop.',
        'Syndicate pirates holding the offshore rig rely on EM leakage and pheromone canisters to herd basin beasts around the perimeter. A tethered, flux-slipping ballast wafer decoy pulls those beasts straight into the pirate picket line instead.',
      ],
    },
    lore_magmasa_kilns: {
      title: 'Kiln-Boss Tarek\'s Quartis Refining Handbook',
      subtitle: 'Cinderstep Annealing House Reference',
      pages: [
        'Imperial Stock stabilizes a negative-energy containment cavity cleanly; it solves the cage, not the antimatter source. On Terresla we have no Imperial Stock—only deep-karst Quartis crystal.',
        'Refining Quartis takes four brutal steps: mechanical cleavage, micro-scale phase sorting, high-temperature bulk annealing in Magmasa\'s hotspot kilns, and ceramic laminate passivation. Even perfected, Quartis remains brittle and derated.',
        'Watch for Hysteresis Creep on Magmasa\'s pylon bridges: every activation cycle leaves residual magnetic and strain memory, shrinking the safe timing window on each subsequent hop until a Hysteresis-Reset Frame clears the margin.',
      ],
    },
    lore_zero_sum_manifesto: {
      title: 'Encrypted Syndicate Dossier',
      subtitle: 'Stashed Inside Outlier Cottage "Zero-Sum"',
      pages: [
        'Do not mistake the Warlord\'s raids for simple piracy. Every poisoned refinery, every seeded barrel of iron tailings in Stratoa, and every hijacked Sumpwell convoy serves one goal: keep Dead Drop\'s primary Lattice dish dark.',
        'While Terresla stays off the Lattice, no Rim auditors arrive, no astrometry updates reach Charterdown\'s stasis drydock, and no one leaves. Weaponizing the Five Failure Modes lets one warlord rule an un-audited kingdom forever.',
      ],
    },
    lore_dead_drop_checklist: {
      title: 'Dead Drop Pinhole Handshake Protocol',
      subtitle: 'Chief Refiner Okafor — Final Act Checklist',
      pages: [
        'Step 1 — Fabricate an Aperture-Grade Housing at Karstwatch using 3x Meteor, 3x Astral Orb, and High-Purity Quartis extracted from the deep karst.',
        'Step 2 — Carry the housing up Dead Drop Ridge [A7] to unlock the Final Containment Bulkhead, defeat the Syndicate Warlord, and hold the micro-aperture open through live spallation snow, flux slip, and eddy-hotspot spikes until Terresla\'s beacon transmits and current galactic astrometry finishes downloading. Then seal the colony into stasis pods and burn for confirmed coordinates.',
      ],
    },
    // Environmental Road Signs (read on location; do NOT archive in inventory)
    sign_charterdown_crossroads: {
      title: 'Charterdown Colonial Signpost',
      subtitle: 'Terresla Sector [D2]',
      pages: [
        'NORTH: Amber Downs → Canopy Woods → The Flank Volcano [A2]\nWEST & NORTH: Canopy Glades → Locksmouth [B1] (Stratoa)\nSOUTH: Breadbasket [E1] & Tollgate Crossroads [E3]\nEAST: Sumpwell Canals → Weir\'s Edge [C6] (Aquatis)',
      ],
    },
    sign_tollgate_warning: {
      title: 'Tollgate Freight Notice',
      subtitle: 'Sector [E3] — Unpoliced Frontier',
      pages: [
        'CAUTION: Beyond Tollgate lies Syndicate-contested Badlands and the Deep Karst Sinkholes [F6]. Unarmored colonists should level up in the Amber Grasslands and Stratoa first.',
      ],
    },
    sign_karstwatch_danger: {
      title: 'Karstwatch Hazard Advisory',
      subtitle: 'Sector [F6] — Tier 5 Crystal Rim',
      pages: [
        'DANGER — EXTREME THREAT: Apex Karst Sentinels patrol the Quartis Sinkhole vestibule. The Deep Extraction Bulkhead requires a Hysteresis-Reset Frame from Cinderstep [A5].',
      ],
    },
    sign_dead_drop_gate: {
      title: 'Dead Drop Security Placard',
      subtitle: 'Sector [A7] — Primary Lattice Relay',
      pages: [
        'RESTRICTED ENDGAME ZONE: Lethal Warlord Vanguard patrols inside the Relay Forecourt. The Final Containment Bulkhead will not open without an Aperture-Grade Housing printed at Karstwatch [F6].',
      ],
    },
  },
};
