export type VillageId = 'locksmouth' | 'weirs_edge' | 'cinderstep' | 'karstwatch';

export interface MatterPrinterRecipe {
  id: string;
  villageId: VillageId;
  name: string;
  isPermanentUnlock: boolean;
  meteors: number;
  astralOrbs: number;
  salvageId: string;
  salvageName: string;
  salvageAmount: number;
  functionDesc: string;
  /** If true, printing this consumable recharges the Railgun Capacitor Cell to 100%. */
  refillsRailgunCharge?: boolean;
}

/**
 * Canonical Matter Printer recipes strictly obeying STORYPLAY.md §7 and WORLD_INVARIANTS.md §5.
 */
export const MATTER_PRINTER_RECIPES: MatterPrinterRecipe[] = [
  {
    id: 'spallation_rated_visor',
    villageId: 'locksmouth',
    name: 'Spallation-Rated Visor',
    isPermanentUnlock: true,
    meteors: 0,
    astralOrbs: 1,
    salvageId: 'tinted_silica',
    salvageName: 'Tinted Silica',
    salvageAmount: 1,
    functionDesc: 'Prevents blindness in sealed Stratoa tunnel quench cascades',
  },
  {
    id: 'sacrificial_shim_pack',
    villageId: 'locksmouth',
    name: 'Sacrificial Shim Pack',
    isPermanentUnlock: false,
    meteors: 2,
    astralOrbs: 0,
    salvageId: 'raw_basalt_slag',
    salvageName: 'Raw Basalt Slag',
    salvageAmount: 1,
    functionDesc: 'Absorbs spallation/dusting in Stratoa repeaters',
  },
  {
    id: 'passivation_cladding_kit',
    villageId: 'weirs_edge',
    name: 'Passivation Cladding Kit',
    isPermanentUnlock: true,
    meteors: 0,
    astralOrbs: 2,
    salvageId: 'basin_ceramic',
    salvageName: 'Basin Ceramic',
    salvageAmount: 1,
    functionDesc: 'Stops dielectric arcing on wet high-gradient busbars',
  },
  {
    id: 'amphibious_thruster_cell',
    villageId: 'weirs_edge',
    name: 'Amphibious Thruster Cell',
    isPermanentUnlock: true,
    meteors: 1,
    astralOrbs: 0,
    salvageId: 'sunken_relay_core',
    salvageName: 'Sunken Relay Core',
    salvageAmount: 1,
    functionDesc: 'Extends underwater traversal around the Aquatis hostage rig',
  },
  {
    id: 'hysteresis_reset_frame',
    villageId: 'cinderstep',
    name: 'Hysteresis-Reset Frame',
    isPermanentUnlock: true,
    meteors: 2,
    astralOrbs: 2,
    salvageId: 'magmasa_vent_core',
    salvageName: 'Magmasa Vent Core',
    salvageAmount: 1,
    functionDesc: 'Slows hysteresis creep for Magmasa pylon sprints',
  },
  {
    id: 'annealed_heat_sink_liner',
    villageId: 'cinderstep',
    name: 'Annealed Heat-Sink Liner',
    isPermanentUnlock: true,
    meteors: 1,
    astralOrbs: 0,
    salvageId: 'magmasa_vent_core',
    salvageName: 'Magmasa Vent Core',
    salvageAmount: 1,
    functionDesc: 'Raises thermal ceiling against eddy-hotspot spikes',
  },
  {
    id: 'aperture_grade_housing',
    villageId: 'karstwatch',
    name: 'Aperture-Grade Housing',
    isPermanentUnlock: true,
    meteors: 3,
    astralOrbs: 3,
    salvageId: 'high_purity_quartis',
    salvageName: 'High-Purity Quartis',
    salvageAmount: 1,
    functionDesc: 'Final containment liner required for Dead Drop Lattice relay',
  },
  {
    id: 'overclocked_nanite_pack',
    villageId: 'karstwatch',
    name: 'Overclocked Nanite Pack',
    isPermanentUnlock: false,
    meteors: 0,
    astralOrbs: 1,
    salvageId: 'refined_feedstock',
    salvageName: 'Refined Feedstock',
    salvageAmount: 1,
    functionDesc: 'High-density fuel burst for final relay defense',
  },
  {
    id: 'railgun_capacitor_cell',
    villageId: 'cinderstep',
    name: 'Railgun Capacitor Cell',
    isPermanentUnlock: false,
    meteors: 1,
    astralOrbs: 0,
    salvageId: 'magmasa_vent_core',
    salvageName: 'Magmasa Vent Core',
    salvageAmount: 1,
    functionDesc: 'Recharges Magnetic Railgun high-voltage power unit to 100%',
    refillsRailgunCharge: true,
  },
  {
    id: 'karst_capacitor_cell',
    villageId: 'karstwatch',
    name: 'Karst Capacitor Cell',
    isPermanentUnlock: false,
    meteors: 1,
    astralOrbs: 0,
    salvageId: 'refined_feedstock',
    salvageName: 'Refined Feedstock',
    salvageAmount: 1,
    functionDesc: 'Recharges Magnetic Railgun high-voltage power unit to 100%',
    refillsRailgunCharge: true,
  },
];

export function getRecipesForVillage(villageId: VillageId): MatterPrinterRecipe[] {
  return MATTER_PRINTER_RECIPES.filter((r) => r.villageId === villageId);
}
