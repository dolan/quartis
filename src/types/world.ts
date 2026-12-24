export type Direction = 'up' | 'down' | 'left' | 'right';
export type Elevation = 0 | 1 | 2;

export type RegionTheme =
  | 'test_courtyard'
  | 'terresla_overworld'
  | 'terresla_grassland'
  | 'terresla_forest'
  | 'terresla_wetland'
  | 'terresla_badlands'
  | 'terresla_mountain'
  | 'terresla_volcanic'
  | 'terresla_karst'
  | 'terresla_village'
  | 'interior'
  | 'stratoa'
  | 'aquatis'
  | 'magmasa'
  | 'quartis'
  | 'dead_drop';

export type TileKind =
  | 'empty'
  | 'ground'
  | 'wall'
  | 'cliff'
  | 'pillar'
  | 'bridge'
  | 'stairs'
  | 'ledge'
  | 'door'
  | 'accent'
  | 'water'
  | 'lava'
  | 'pit'
  | 'flora'
  | 'bush_hedge'
  | 'farm_fence'
  | 'rail_track'
  | 'dock'
  | 'crystal'
  | 'portal'
  | 'tree_trunk'
  | 'canopy'
  | 'building'
  | 'switch'
  | 'furniture';

export interface BridgeRailings {
  north?: boolean;
  south?: boolean;
  east?: boolean;
  west?: boolean;
}

export interface StairMeta {
  lowZ: Elevation;
  highZ: Elevation;
  /** Direction of travel to ascend from lowZ to highZ. */
  upDir: Direction;
}

export interface LedgeMeta {
  /** Direction of travel to hop off from this z to z - 1. */
  dropDir: Direction;
  /** Number of tiles to hop across (e.g. 2 to clear a 1-tile south cliff wall, 1 for side drop). */
  dropDistanceTiles: number;
}

export interface SwitchComboRequirement {
  switchIds: string[];
  targetPattern: boolean[];
  hint?: string;
}

export interface DoorMeta {
  doorId: string;
  dungeonId: string;
  /** Optional switch ID that opens this bulkhead instead of consuming a key. */
  requiredSwitchId?: string;
  /** Optional multi-switch ON/OFF combination that unseals this bulkhead. */
  requiredSwitchCombo?: SwitchComboRequirement;
  /** Optional permanent PlayerState.keyTools progression item required to pass (never consumed). */
  requiredKeyTool?: string;
  /** Human-readable name of requiredKeyTool for player-facing prompts. */
  requiredKeyToolName?: string;
  /** If true, this gate seals forward progress until DungeonProgress.miniBossDefeated is true. */
  requiresMiniBossDefeated?: boolean;
}

export interface SwitchMeta {
  switchId: string;
  dungeonId: string;
  label: string;
  /** If true, interacting flips the switch between ON and OFF (used for combination puzzles). */
  toggleable?: boolean;
}

export interface TileCell {
  kind: TileKind;
  variant?: number;
  railings?: BridgeRailings;
  stairs?: StairMeta;
  ledge?: LedgeMeta;
  door?: DoorMeta;
  switchMeta?: SwitchMeta;
}

export interface PortalDef {
  id: string;
  tileX: number;
  tileY: number;
  width?: number;
  height?: number;
  z: Elevation;
  targetMapId: string;
  targetTileX: number;
  targetTileY: number;
  targetZ: Elevation;
  targetFacing: Direction;
  label: string;
  /** True for seamless overworld zone-edge road/trail crossings. */
  isBorder?: boolean;
  /** Preserve lateral tile offset along 'x' (north/south border) or 'y' (east/west border). */
  preserveAxis?: 'x' | 'y';
  /** Optional permanent keyTool required to traverse (e.g. Aperture-Grade Housing). */
  requiredKeyTool?: string;
  /** If set, entering this portal before the named dungeon switch is triggered triggers a lethal hazard (e.g. Dead Drop scuttle charge). */
  lethalUnlessSwitchId?: string;
  /** Dungeon ID whose triggeredSwitches is checked for `lethalUnlessSwitchId`. */
  lethalDungeonId?: string;
  /** Diegetic message shown if the player triggers the lethal portal trap. */
  lethalReason?: string;
}

export type NpcRole =
  | 'fuel_vendor'
  | 'field_kitchen'
  | 'matter_printer'
  | 'orb_factory'
  | 'boat_dock'
  | 'rail_crew'
  | 'survey_tower'
  | 'bounty_giver'
  | 'grazer_animal'
  | 'home_bed'
  | 'npc'
  | 'relay_console';

export interface BountyQuestDef {
  id: string;
  title: string;
  targetArchetype: NonNullable<EnemySpawn['archetype']>;
  targetCount: number;
  rewardOrbs: number;
  rewardMeteors: number;
  rewardGold: number;
}
export type NpcInteractionMode = 'modal' | 'realtime';

export interface NpcSpawn {
  id: string;
  name: string;
  role: NpcRole;
  /** 'modal' pauses action while reading; 'realtime' shows passive marquee text without pausing. */
  interactionMode?: NpcInteractionMode;
  tileX: number;
  tileY: number;
  z: Elevation;
  facing?: Direction;
  villageId?: 'locksmouth' | 'weirs_edge' | 'cinderstep' | 'karstwatch';
  dialogue: string;
  /** Optional wander radius in pixels for moving townsfolk & frontier locals. */
  patrolRadiusPx?: number;
  /** Optional stroll speed in px/s (defaults to 26 when patrolRadiusPx > 0). */
  speed?: number;
  /** Optional persistent flag ID for repairs, escaped grazers, or survey towers. */
  flagId?: string;
  /** Optional dock identifier for the curving Terresla River ferry network. */
  dockId?: 'west' | 'east' | 'south' | 'south_west';
  /** Optional rail segment ID for the Locksmouth <-> Cinderstep railroad repair quest. */
  railSegmentId?: 'rail_seg_1' | 'rail_seg_2' | 'rail_seg_3';
  /** Optional kill-count bounty contract offered by this NPC. */
  bountyQuest?: BountyQuestDef;
}

/**
 * The Five Failure Modes (INV-FAIL-01..05) from WORLD_INVARIANTS.md.
 */
export type HazardKind =
  | 'eddy_hotspot' // INV-FAIL-01: local thermal spikes before global warning
  | 'flux_slip' // INV-FAIL-02: paramagnetic asymmetry pull vector
  | 'spallation_vent' // INV-FAIL-03: periodic ionized plasma snow burst
  | 'hysteresis_pylon' // INV-FAIL-04: shrinking safe margin on repeated cycles
  | 'dielectric_arc'; // INV-FAIL-05: wet high-gradient busbar arcing

export interface HazardDef {
  id: string;
  kind: HazardKind;
  tileX: number;
  tileY: number;
  width: number;
  height: number;
  z: Elevation;
  /** Optional phase offset in seconds for staggered thermal/spallation cycles. */
  phaseOffsetSec?: number;
  /** For flux_slip: lateral pull vector in px/s. */
  pullX?: number;
  pullY?: number;
  /** Optional breaker switch ID in DungeonLocalState.triggeredSwitches that grounds/disables this hazard. */
  deactivatedBySwitchId?: string;
}

export type ReadableKind = 'diary' | 'book' | 'note' | 'log' | 'sign';

export interface ReadableSpawn {
  id: string;
  /** Key into the localized lore dictionary (`src/i18n/locales/*.ts`). */
  loreId: string;
  kind: ReadableKind;
  tileX: number;
  tileY: number;
  z: Elevation;
  /**
   * True for notes, books, diaries, and field logs (permanently archived in PlayerState.readLoreIds).
   * False for environmental roadside signs that remain fixed in the world.
   */
  storesInInventory: boolean;
}

export interface SalvageSpawn {
  id: string;
  salvageId: string;
  name: string;
  tileX: number;
  tileY: number;
  z: Elevation;
  amount: number;
}

export interface ZoneLabel {
  text: string;
  subtext?: string;
  tileX: number;
  tileY: number;
  z: Elevation;
}

export interface EnemySpawn {
  id: string;
  name?: string;
  archetype?:
    | 'stalker'
    | 'pirate'
    | 'basalt_mite'
    | 'basin_leviathan'
    | 'kiln_drone'
    | 'karst_sentinel'
    | 'amber_wing'
    | 'magneto_skimmer';
  tileX: number;
  tileY: number;
  z: Elevation;
  patrolRadiusPx?: number;
  hp?: number;
  attack?: number;
  defense?: number;
  xpReward?: number;
  speed?: number;
  isMiniBoss?: boolean;
  isMainBoss?: boolean;
  isFlying?: boolean;
  /** Optional guaranteed weapon/equipment drop upon defeat (e.g. Level 3 Particle Beam). */
  weaponDrop?: import('./state.ts').EquipmentItem;
  /** If non-empty, only attacks made with one of these weapon IDs can damage this enemy. */
  vulnerableWeaponIds?: string[];
  /** Diegetic hint shown when attacks bounce off this enemy's armor/shielding. */
  immunityHint?: string;
  /** Area artifact name awarded upon defeating this mini-boss. */
  miniBossArtifact?: string;
}

export interface AmbientSpawnConfig {
  intervalMs: number;
  maxActive: number;
  points: Array<{ tileX: number; tileY: number; z: Elevation }>;
  template: {
    name: string;
    archetype: NonNullable<EnemySpawn['archetype']>;
    hp: number;
    attack: number;
    defense?: number;
    xpReward: number;
    speed?: number;
    patrolRadiusPx?: number;
  };
}

export interface KeySpawn {
  id: string;
  dungeonId: string;
  tileX: number;
  tileY: number;
  z: Elevation;
}

export interface ChestSpawn {
  id: string;
  tileX: number;
  tileY: number;
  z: Elevation;
  reward:
    | { kind: 'equipment'; item: import('./state.ts').EquipmentItem }
    | { kind: 'astralOrb'; amount: number }
    | { kind: 'meteor'; amount: number }
    | { kind: 'salvage'; salvageId: string; name: string; amount: number };
}

export interface MapDefinition {
  id: string;
  dungeonId: string;
  name: string;
  subtitle?: string;
  /** Optional overworld continent grid coordinate, e.g. 'B1'. */
  gridCoord?: string;
  theme?: RegionTheme;
  width: number;
  height: number;
  playerSpawn: {
    tileX: number;
    tileY: number;
    z: Elevation;
    facing: Direction;
  };
  layers: [TileCell[][], TileCell[][], TileCell[][]];
  enemySpawns: EnemySpawn[];
  ambientSpawns?: AmbientSpawnConfig;
  dropTableOverride?: 'bolide_scar';
  keySpawns: KeySpawn[];
  chestSpawns: ChestSpawn[];
  portals?: PortalDef[];
  npcs?: NpcSpawn[];
  readables?: ReadableSpawn[];
  hazards?: HazardDef[];
  salvageSpawns?: SalvageSpawn[];
  zoneLabels?: ZoneLabel[];
}
