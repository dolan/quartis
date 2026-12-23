import type { ChestSpawn, MapDefinition, NpcSpawn, ReadableSpawn } from '../../types/world.ts';
import {
  addPerimeterWalls,
  createLayer,
  fillRect,
  placePortalTiles,
} from '../mapBuilders.ts';

interface InteriorSpec {
  id: string;
  name: string;
  subtitle: string;
  exitMapId: string;
  exitTileX: number;
  exitTileY: number;
  exitZ?: 0 | 1 | 2;
  exitLabel: string;
  npcs: NpcSpawn[];
  readables?: ReadableSpawn[];
  chests?: ChestSpawn[];
  furniture?: Array<[number, number, number]>; // [tx, ty, variant]
}

function buildInterior(spec: InteriorSpec): MapDefinition {
  const W = 16;
  const H = 14;
  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  addPerimeterWalls(z0, W, H);
  // Warm interior floor tile pattern + central rug/runner
  fillRect(z0, 1, 1, W - 2, H - 2, (x, y) => ({ kind: 'ground', variant: (x + y) % 2 }));
  fillRect(z0, 4, 4, W - 5, H - 5, () => ({ kind: 'accent', variant: 1 }));

  // South exit doorway mat returning cleanly outside the building
  placePortalTiles(z0, 7, H - 2, 2, 1, 20);

  // Decorative interior furniture (counters, beds, desks, benches)
  for (const [fx, fy, variant] of spec.furniture ?? []) {
    z0[fy][fx] = { kind: 'furniture', variant };
  }

  return {
    id: spec.id,
    dungeonId: spec.id,
    name: spec.name,
    subtitle: spec.subtitle,
    theme: 'interior',
    width: W,
    height: H,
    playerSpawn: { tileX: 7, tileY: H - 3, z: 0, facing: 'up' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: `${spec.id}_exit`,
        tileX: 7,
        tileY: H - 2,
        width: 2,
        height: 1,
        z: 0,
        targetMapId: spec.exitMapId,
        targetTileX: spec.exitTileX,
        targetTileY: spec.exitTileY,
        targetZ: spec.exitZ ?? 0,
        targetFacing: 'down',
        label: spec.exitLabel,
      },
    ],
    npcs: spec.npcs,
    readables: spec.readables ?? [],
    enemySpawns: [],
    keySpawns: [],
    chestSpawns: spec.chests ?? [],
  };
}

/**
 * 9 Dedicated Enterable Building Interior Maps ("someone's house", workshops, clinics, outlier cottages).
 */
export function createAllInteriorMaps(): MapDefinition[] {
  return [
    buildInterior({
      id: 'int_player_quarters',
      name: 'Your Quarters',
      subtitle: 'Charterdown Residential Unit 4-B',
      exitMapId: 'village_charterdown',
      exitTileX: 6,
      exitTileY: 10,
      exitLabel: 'Step Outside to Charterdown',
      furniture: [
        [2, 2, 0], [3, 2, 0], // Bunk / stasis cot
        [12, 2, 1], [13, 2, 1], // Workbench
        [2, 7, 2], [13, 7, 2], // Lockers
      ],
      npcs: [
        {
          id: 'int_quarters_cot',
          name: 'Your Bed',
          role: 'home_bed',
          interactionMode: 'realtime',
          tileX: 3,
          tileY: 4,
          z: 0,
          facing: 'down',
          dialogue: 'Rested in your own bunk — HP fully restored (nanite canisters unchanged).',
        },
      ],
      readables: [
        {
          id: 'read_fathers_diary',
          loreId: 'lore_fathers_diary',
          kind: 'diary',
          tileX: 11,
          tileY: 4,
          z: 0,
          storesInInventory: true,
        },
      ],
      chests: [
        {
          id: 'chest_player_footlocker',
          tileX: 13,
          tileY: 5,
          z: 0,
          reward: {
            kind: 'equipment',
            item: {
              id: 'cleaved_quartis_cutter',
              name: 'Quartis Cutter',
              slot: 'weapon',
              minLevel: 1,
              attackBonus: 3,
              defenseBonus: 0,
            },
          },
        },
      ],
    }),

    buildInterior({
      id: 'int_vance_office',
      name: "Chief Vance's Drydock Office",
      subtitle: 'Charterdown Stasis-Hull Operations',
      exitMapId: 'village_charterdown',
      exitTileX: 16,
      exitTileY: 7,
      exitLabel: 'Step Outside to Charterdown',
      furniture: [
        [5, 3, 1], [6, 3, 1], [9, 3, 1], [10, 3, 1],
        [2, 2, 2], [13, 2, 2],
      ],
      npcs: [
        {
          id: 'int_vance_npc',
          name: 'Drydock Chief Vance',
          role: 'npc',
          interactionMode: 'modal',
          tileX: 8,
          tileY: 5,
          z: 0,
          facing: 'down',
          dialogue:
            'Chief Vance: Our stasis hull is sealed, but launching without a live Lattice astrometry sync is flying blind. We need High-Purity Quartis from the deep karst and an Aperture-Grade Housing at Dead Drop [A7]. Start Northwest at Locksmouth [B1].',
        },
      ],
      readables: [
        {
          id: 'read_goldsmith_primer',
          loreId: 'lore_goldsmith_primer',
          kind: 'book',
          tileX: 11,
          tileY: 5,
          z: 0,
          storesInInventory: true,
        },
      ],
    }),

    buildInterior({
      id: 'int_longevity_clinic',
      name: 'Charterdown Longevity Clinic',
      subtitle: 'Medical Bay & Charter Records',
      exitMapId: 'village_charterdown',
      exitTileX: 25,
      exitTileY: 10,
      exitLabel: 'Step Outside to Charterdown',
      furniture: [
        [2, 3, 0], [13, 3, 0], [6, 2, 1], [9, 2, 1],
      ],
      npcs: [
        {
          id: 'int_dr_halen',
          name: 'Dr. Halen',
          role: 'npc',
          interactionMode: 'modal',
          tileX: 8,
          tileY: 5,
          z: 0,
          facing: 'down',
          dialogue:
            'Dr. Halen: Five generations alive under one calm orange dwarf means old grudges linger—folks still mutter about your father. Keep patching rigs and hauling salvage; actions speak louder than family names.',
        },
        {
          id: 'int_clinic_medbay',
          name: 'Med-Bay Pod',
          role: 'field_kitchen',
          interactionMode: 'realtime',
          tileX: 3,
          tileY: 5,
          z: 0,
          facing: 'right',
          dialogue: 'Longevity med-pod cycle complete—HP restored to 100%!',
        },
      ],
      readables: [
        {
          id: 'read_charter_compact',
          loreId: 'lore_charter_compact',
          kind: 'book',
          tileX: 12,
          tileY: 5,
          z: 0,
          storesInInventory: true,
        },
      ],
    }),

    buildInterior({
      id: 'int_locksmouth_fab',
      name: "Old Gus's Matter Printer Workshop",
      subtitle: 'Locksmouth Nanite Fab',
      exitMapId: 'village_locksmouth',
      exitTileX: 23,
      exitTileY: 13,
      exitLabel: 'Step Outside to Locksmouth',
      furniture: [
        [2, 2, 1], [3, 2, 1], [12, 2, 2], [13, 2, 2],
      ],
      npcs: [
        {
          id: 'int_old_gus_printer',
          name: 'Old Gus (Printer)',
          role: 'matter_printer',
          interactionMode: 'modal',
          tileX: 8,
          tileY: 4,
          z: 0,
          facing: 'down',
          villageId: 'locksmouth',
          dialogue: 'Locksmouth Matter Printer ready.',
        },
        {
          id: 'int_gus_chat',
          name: 'Old Gus',
          role: 'npc',
          interactionMode: 'modal',
          tileX: 5,
          tileY: 6,
          z: 0,
          facing: 'right',
          dialogue:
            'Old Gus: Spallation snow in Stratoa will blind your optics fast. Bring me 1 Astral Orb and Tinted Silica from the lava tubes and I\'ll print you a Spallation-Rated Visor.',
        },
      ],
    }),

    buildInterior({
      id: 'int_weirs_tavern',
      name: "Jin's Kitchen & Reyes's Press Room",
      subtitle: "Weir's Edge Docks Interior",
      exitMapId: 'village_weirs_edge',
      exitTileX: 9,
      exitTileY: 9,
      exitLabel: "Step Outside to Weir's Edge",
      furniture: [
        [2, 3, 1], [3, 3, 1], [12, 3, 2], [13, 3, 2],
      ],
      npcs: [
        {
          id: 'int_splicer_jin',
          name: 'Splicer Jin (Food)',
          role: 'field_kitchen',
          interactionMode: 'realtime',
          tileX: 4,
          tileY: 5,
          z: 0,
          facing: 'down',
          villageId: 'weirs_edge',
          dialogue: 'Splicer Jin: Hot basin broth—full HP restored!',
        },
        {
          id: 'int_reyes_printer',
          name: 'Two-Tone Reyes (Printer)',
          role: 'matter_printer',
          interactionMode: 'modal',
          tileX: 11,
          tileY: 5,
          z: 0,
          facing: 'down',
          villageId: 'weirs_edge',
          dialogue: "Weir's Edge Matter Printer ready.",
        },
      ],
      readables: [
        {
          id: 'read_aquatis_rig_log',
          loreId: 'lore_aquatis_rig_log',
          kind: 'log',
          tileX: 8,
          tileY: 4,
          z: 0,
          storesInInventory: true,
        },
      ],
    }),

    buildInterior({
      id: 'int_the_blind_cottage',
      name: 'Outlier Cottage — "The Blind"',
      subtitle: 'The Flank Summit Hermitage',
      exitMapId: 'ow_A2',
      exitTileX: 19,
      exitTileY: 5,
      exitZ: 2,
      exitLabel: 'Step Outside to The Flank Summit [A2]',
      furniture: [
        [2, 2, 0], [12, 2, 1], [13, 2, 1],
      ],
      npcs: [
        {
          id: 'int_blind_hermit',
          name: 'Hermit (The Blind)',
          role: 'npc',
          interactionMode: 'modal',
          tileX: 8,
          tileY: 5,
          z: 0,
          facing: 'down',
          dialogue:
            'The Blind: You climbed all the way across Terresla to reach the shield volcano. Someone stripped Terresla clean of Imperial Stock epochs before humanity arrived—Quartis is brittle, so respect every failure mode. And if you\'re trying to crack the Slag-Forge Annex inside Magmasa, I wired those five Gen-2 thermal bleed valves myself: Valve 1 OFF, Valve 2 ON, Valve 3 ON, Valve 4 OFF, Valve 5 ON. Memorize it—I don\'t write things down.',
        },
      ],
      readables: [
        {
          id: 'read_terresla_geology',
          loreId: 'lore_terresla_geology',
          kind: 'book',
          tileX: 5,
          tileY: 5,
          z: 0,
          storesInInventory: true,
        },
      ],
      chests: [
        { id: 'chest_the_blind_inside', tileX: 13, tileY: 5, z: 0, reward: { kind: 'meteor', amount: 2 } },
      ],
    }),

    buildInterior({
      id: 'int_zero_sum_cottage',
      name: 'Outlier Cottage — "Zero-Sum"',
      subtitle: 'Deep Canopy Hermitage',
      exitMapId: 'ow_F0',
      exitTileX: 9,
      exitTileY: 22,
      exitLabel: 'Step Outside to Zero-Sum Canopy [F0]',
      furniture: [
        [2, 2, 0], [12, 2, 2], [13, 2, 2],
      ],
      npcs: [
        {
          id: 'int_zero_sum_hermit',
          name: 'Hermit (Zero-Sum)',
          role: 'npc',
          interactionMode: 'modal',
          tileX: 8,
          tileY: 5,
          z: 0,
          facing: 'down',
          dialogue:
            'Zero-Sum: You found my roof under the deepest bronze canopy. Take the Astral Orb in my locker—the Syndicate Warlord wants Dead Drop to stay silent forever so nobody audits his kingdom.',
        },
      ],
      readables: [
        {
          id: 'read_zero_sum_manifesto',
          loreId: 'lore_zero_sum_manifesto',
          kind: 'note',
          tileX: 5,
          tileY: 5,
          z: 0,
          storesInInventory: true,
        },
      ],
      chests: [
        { id: 'chest_zero_sum_inside', tileX: 13, tileY: 5, z: 0, reward: { kind: 'astralOrb', amount: 1 } },
      ],
    }),

    buildInterior({
      id: 'int_cinderstep_forge',
      name: "Tarek's Annealing House & The Forge",
      subtitle: 'Cinderstep Rough Outpost Interior',
      exitMapId: 'ow_A5',
      exitTileX: 24,
      exitTileY: 10,
      exitLabel: 'Step Outside to Cinderstep [A5]',
      furniture: [
        [2, 2, 1], [3, 2, 1], [12, 2, 1], [13, 2, 1],
      ],
      npcs: [
        {
          id: 'int_tarek_inside',
          name: 'Kiln-Boss Tarek',
          role: 'npc',
          interactionMode: 'modal',
          tileX: 5,
          tileY: 5,
          z: 0,
          facing: 'right',
          villageId: 'cinderstep',
          dialogue:
            'Kiln-Boss Tarek: Rough country outside these doors—kiln drones swarm the ash flats, and Warden Korv\'s superheated slag plating laughs off regular steel unless you flash-quench it with cold-basin gear from Aquatis. Past Korv, the Slag-Forge Annex runs on five old Gen-2 bleed valves—Syndicate wiped the chart, so only the blind hermit up on The Flank Summit [A2] still knows the sequence.',
        },
        {
          id: 'int_the_forge_printer',
          name: 'The Forge (Printer)',
          role: 'matter_printer',
          interactionMode: 'modal',
          tileX: 11,
          tileY: 5,
          z: 0,
          facing: 'down',
          villageId: 'cinderstep',
          dialogue: 'Cinderstep Matter Printer ready.',
        },
        {
          id: 'int_cinderstep_bounty',
          name: 'Kiln-Scout Veda',
          role: 'bounty_giver',
          interactionMode: 'modal',
          tileX: 8,
          tileY: 8,
          z: 0,
          facing: 'up',
          bountyQuest: {
            id: 'bounty_kiln_drones_20',
            title: 'Scrap 20 Kiln Drones',
            targetArchetype: 'kiln_drone',
            targetCount: 20,
            rewardOrbs: 1,
            rewardMeteors: 1,
            rewardGold: 200,
          },
          dialogue:
            'Kiln-Scout Veda: Rogue Kiln Drones are swarming the ash flats and Magmasa vents. Scrap 20 of them and I\'ll hand over 1 Astral Orb, 1 Meteor, and 200 G.',
        },
      ],
      readables: [
        {
          id: 'read_magmasa_kilns',
          loreId: 'lore_magmasa_kilns',
          kind: 'book',
          tileX: 8,
          tileY: 4,
          z: 0,
          storesInInventory: true,
        },
      ],
    }),

    buildInterior({
      id: 'int_karstwatch_lab',
      name: "Okafor's Refining Lab & The Last Fab",
      subtitle: 'Karstwatch Rough Outpost Interior',
      exitMapId: 'ow_F6',
      exitTileX: 13,
      exitTileY: 10,
      exitLabel: 'Step Outside to Karstwatch [F6]',
      furniture: [
        [2, 2, 2], [3, 2, 2], [12, 2, 1], [13, 2, 1],
      ],
      npcs: [
        {
          id: 'int_okafor_inside',
          name: 'Chief Refiner Okafor',
          role: 'npc',
          interactionMode: 'modal',
          tileX: 5,
          tileY: 5,
          z: 0,
          facing: 'right',
          villageId: 'karstwatch',
          dialogue:
            'Chief Okafor: Syndicate holdouts camp right outside our doors. Dive into Quartis Depths, extract High-Purity Quartis, and feed it into The Last Fab here to print the Aperture-Grade Housing for Dead Drop [A7].',
        },
        {
          id: 'int_last_fab_printer',
          name: 'The Last Fab (Printer)',
          role: 'matter_printer',
          interactionMode: 'modal',
          tileX: 11,
          tileY: 5,
          z: 0,
          facing: 'down',
          villageId: 'karstwatch',
          dialogue: 'Karstwatch Matter Printer ready.',
        },
      ],
      readables: [
        {
          id: 'read_dead_drop_checklist',
          loreId: 'lore_dead_drop_checklist',
          kind: 'log',
          tileX: 8,
          tileY: 4,
          z: 0,
          storesInInventory: true,
        },
      ],
    }),
  ];
}
