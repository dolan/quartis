export type WeaponKind = 'melee' | 'particle_beam' | 'railgun';

export interface EquipmentItem {
  id: string;
  name: string;
  slot: 'weapon' | 'armor';
  weaponKind?: WeaponKind;
  /** Nanite fuel consumed per shot for powered ranged weapons (e.g. Particle Beam). */
  naniteCost?: number;
  /** High-voltage capacitor charge consumed per shot for Magnetic Railguns (0..100). */
  railgunChargeCost?: number;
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
  rebirthCount: number; // Stubbed for Milestone 4
  stats: {
    maxHp: number;
    hp: number;
    attack: number;
    defense: number;
    speed: number;
  };
  gold: number; // Goldsmith Ledger Scrip / Notes
  rareDrops: {
    meteors: number;
    astralOrbs: number;
  };
  equipment: {
    weapon: EquipmentItem | null;
    armor: EquipmentItem | null;
  };
  ownedWeapons: EquipmentItem[]; // Permanently carried weapons selectable from Inventory
  ownedArmor: EquipmentItem[];
  keyTools: string[]; // Non-droppable, non-sellable progression unlocks (Matter Printer rigging)
  readLoreIds: string[]; // Permanently archived collectible readables (books, notes, diaries, logs)
  sunStoneFragments: number; // 0..7
  salvage: Record<string, number>; // Underworld salvage feedstocks for Matter Printers
  foodInventory: Record<string, number>; // Carryable Field Kitchen dishes for healing in battle
  naniteFuel: number; // Pressurized nanite canisters (0..100)
  railgunCharge: number; // Expensive high-voltage railgun capacitor cell (0..100)
  worldFlags: string[]; // Persistent world repair/quest flags (boat, docks, railroad, grazers, vats)
  enemyKills: Record<string, number>; // Per-archetype kill tallies for NPC bounty contracts
  surveyTowersPinged: string[]; // Activated Colonial Survey Tower IDs
  completedQuests: string[]; // Completed side quests / bounty contract IDs
}

export interface DungeonProgress {
  keysHeld: number; // Scoped strictly to this dungeonId; never enters general inventory
  openedDoors: string[];
  triggeredSwitches: string[];
  artifacts?: string[]; // Area-specific artifacts / boss prizes collected in this dungeon
  miniBossDefeated: boolean;
  mainBossDefeated: boolean;
}

export interface DungeonLocalState {
  [dungeonId: string]: DungeonProgress;
}
