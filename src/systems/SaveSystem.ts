import { MATTER_PRINTER_RECIPES } from '../config/recipes.ts';
import type { DungeonLocalState, PlayerState } from '../types/state.ts';
import type { SerializedExplorationState } from './Exploration.ts';
import { STARTER_UTILITY_BLADE } from './Progression.ts';

export const SAVE_SLOT_COUNT = 3;
export const SAVE_SCHEMA_VERSION = 1;
export const HOME_RESPAWN_MAP_ID = 'int_player_quarters';

export const DUNGEON_MAP_IDS = new Set<string>([
  'stratoa',
  'stratoa_annex',
  'aquatis',
  'aquatis_annex',
  'magmasa',
  'magmasa_annex',
  'quartis_depths',
  'quartis_annex',
  'dead_drop',
  'dead_drop_annex',
  'quartis_m1_courtyard',
]);

const DUNGEON_ENTRANCE_LABELS: Record<string, string> = {
  stratoa: 'Stratoa Entrance',
  stratoa_annex: 'Stratoa Ordnance Annex Entrance',
  aquatis: 'Aquatis Entrance',
  aquatis_annex: 'Aquatis Cold-Sink Vault Entrance',
  magmasa: 'Magmasa Entrance',
  magmasa_annex: 'Magmasa Slag-Forge Annex Entrance',
  quartis_depths: 'Quartis Depths Entrance',
  quartis_annex: 'Quartis Crystal Seam Vault Entrance',
  dead_drop: 'Dead Drop Entrance',
  dead_drop_annex: 'Dead Drop Scuttle-Charge Sub-Array Entrance',
  quartis_m1_courtyard: 'Test Courtyard Entrance',
};

const STORAGE_KEY_PREFIX = 'quartis.save.slot.';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveSlotSummary {
  slot: number; // 1..SAVE_SLOT_COUNT
  savedAtIso: string;
  savedMapId: string;
  savedMapName: string;
  restoreMapId: string;
  restoreLabel: string;
  avatar: 'male' | 'female';
  level: number;
  gold: number;
  naniteFuel: number;
  readLoreCount: number;
  keyToolCount: number;
}

export interface SaveGameData {
  version: number;
  summary: SaveSlotSummary;
  playerState: PlayerState;
  dungeonState: DungeonLocalState;
  openedChestIds: string[];
  collectedKeyIds: string[];
  collectedSalvageIds: string[];
  exploration: SerializedExplorationState;
}

export interface SaveSnapshotInput {
  savedMapId: string;
  savedMapName: string;
  playerState: PlayerState;
  dungeonState: DungeonLocalState;
  openedChestIds: Iterable<string>;
  collectedKeyIds: Iterable<string>;
  collectedSalvageIds: Iterable<string>;
  exploration: SerializedExplorationState;
  nowIso?: string;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage access blocked (private browsing / sandboxed context)
  }
  return null;
}

function slotKey(slot: number): string {
  return `${STORAGE_KEY_PREFIX}${slot}`;
}

export function isValidSaveSlot(slot: number): boolean {
  return Number.isInteger(slot) && slot >= 1 && slot <= SAVE_SLOT_COUNT;
}

/**
 * Determines where the player respawns when restoring a save:
 * - Saved inside any Dungeon -> Entrance of that dungeon (`mapDef.playerSpawn`).
 * - Saved anywhere else (Terresla Overworld, Villages, Interiors) -> Home in Terresla (`int_player_quarters`).
 */
export function resolveRestoreLocation(savedMapId: string): { mapId: string; label: string } {
  if (DUNGEON_MAP_IDS.has(savedMapId)) {
    return {
      mapId: savedMapId,
      label: DUNGEON_ENTRANCE_LABELS[savedMapId] ?? `${savedMapId} Entrance`,
    };
  }
  return {
    mapId: HOME_RESPAWN_MAP_ID,
    label: 'Home — Your Quarters (Charterdown)',
  };
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function sanitizePlayerState(raw: PlayerState): PlayerState {
  const cloned = deepClone(raw);
  if (!Array.isArray(cloned.ownedWeapons) || cloned.ownedWeapons.length === 0) {
    cloned.ownedWeapons = [deepClone(STARTER_UTILITY_BLADE)];
  }
  if (!Array.isArray(cloned.ownedArmor)) {
    cloned.ownedArmor = [];
  }
  if (!Array.isArray(cloned.keyTools)) {
    cloned.keyTools = [];
  }
  if (!Array.isArray(cloned.readLoreIds)) {
    cloned.readLoreIds = [];
  }
  if (!cloned.salvage || typeof cloned.salvage !== 'object') {
    cloned.salvage = {};
  }
  if (!cloned.foodInventory || typeof cloned.foodInventory !== 'object') {
    cloned.foodInventory = {};
  }
  if (typeof cloned.railgunCharge !== 'number' || Number.isNaN(cloned.railgunCharge)) {
    cloned.railgunCharge = 100;
  }
  if (!Array.isArray(cloned.worldFlags)) {
    cloned.worldFlags = [];
  }
  if (!cloned.enemyKills || typeof cloned.enemyKills !== 'object') {
    cloned.enemyKills = {};
  }
  if (!Array.isArray(cloned.surveyTowersPinged)) {
    cloned.surveyTowersPinged = [];
  }
  if (!Array.isArray(cloned.completedQuests)) {
    cloned.completedQuests = [];
  }
  if (cloned.stats.hp <= 0) {
    cloned.stats.hp = Math.max(1, cloned.stats.maxHp);
  }
  return cloned;
}

export function buildSaveGameData(slot: number, input: SaveSnapshotInput): SaveGameData {
  const restore = resolveRestoreLocation(input.savedMapId);
  const playerState = sanitizePlayerState(input.playerState);
  const dungeonState = deepClone(input.dungeonState);
  const savedAtIso = input.nowIso ?? new Date().toISOString();

  const summary: SaveSlotSummary = {
    slot,
    savedAtIso,
    savedMapId: input.savedMapId,
    savedMapName: input.savedMapName,
    restoreMapId: restore.mapId,
    restoreLabel: restore.label,
    avatar: playerState.avatar,
    level: playerState.level,
    gold: playerState.gold,
    naniteFuel: playerState.naniteFuel,
    readLoreCount: playerState.readLoreIds.length,
    keyToolCount: playerState.keyTools.length,
  };

  return {
    version: SAVE_SCHEMA_VERSION,
    summary,
    playerState,
    dungeonState,
    openedChestIds: Array.from(input.openedChestIds),
    collectedKeyIds: Array.from(input.collectedKeyIds),
    collectedSalvageIds: Array.from(input.collectedSalvageIds),
    exploration: deepClone(input.exploration),
  };
}

export function writeSaveSlot(
  slot: number,
  input: SaveSnapshotInput,
  storage: StorageLike | null = getDefaultStorage(),
): { ok: true; data: SaveGameData } | { ok: false; error: string } {
  if (!isValidSaveSlot(slot)) {
    return { ok: false, error: `Invalid save slot ${slot}` };
  }
  if (!storage) {
    return { ok: false, error: 'Browser storage is unavailable' };
  }

  try {
    const data = buildSaveGameData(slot, input);
    storage.setItem(slotKey(slot), JSON.stringify(data));
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to write save data',
    };
  }
}

const PERMANENT_UNLOCK_SALVAGE_PICKUPS: ReadonlyArray<readonly [pickupId: string, salvageId: string]> = [
  ['salv_silica_1', 'tinted_silica'],
  ['salv_ceramic_1', 'basin_ceramic'],
  ['salv_relay_core', 'sunken_relay_core'],
  ['salv_mag_vent_1', 'magmasa_vent_core'],
  ['salv_hp_quartis', 'high_purity_quartis'],
];

/**
 * Self-heals saves where a unique permanent-unlock salvage pickup (such as Magmasa Vent Core)
 * was already collected from the world but lost to a consumable recipe before the player
 * finished printing the permanent key tools that require it.
 */
export function healMissingPermanentUnlockSalvage(
  playerState: PlayerState,
  collectedSalvageIds: readonly string[],
): void {
  for (const [pickupId, salvageId] of PERMANENT_UNLOCK_SALVAGE_PICKUPS) {
    if (!collectedSalvageIds.includes(pickupId)) continue;
    let needed = 0;
    for (const r of MATTER_PRINTER_RECIPES) {
      if (r.isPermanentUnlock && r.salvageId === salvageId && !playerState.keyTools.includes(r.id)) {
        needed += r.salvageAmount;
      }
    }
    if (needed > 0 && (playerState.salvage[salvageId] ?? 0) < needed) {
      playerState.salvage[salvageId] = needed;
    }
  }
}

export function readSaveSlot(
  slot: number,
  storage: StorageLike | null = getDefaultStorage(),
): SaveGameData | null {
  if (!isValidSaveSlot(slot) || !storage) return null;
  try {
    const raw = storage.getItem(slotKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveGameData>;
    if (!parsed || typeof parsed !== 'object' || !parsed.playerState || !parsed.dungeonState || !parsed.summary) {
      return null;
    }
    const restore = resolveRestoreLocation(parsed.summary.savedMapId ?? HOME_RESPAWN_MAP_ID);
    const collectedSalvageIds = Array.isArray(parsed.collectedSalvageIds)
      ? [...parsed.collectedSalvageIds]
      : [];
    const playerState = sanitizePlayerState(parsed.playerState);
    healMissingPermanentUnlockSalvage(playerState, collectedSalvageIds);
    return {
      version: typeof parsed.version === 'number' ? parsed.version : SAVE_SCHEMA_VERSION,
      summary: {
        ...parsed.summary,
        slot,
        restoreMapId: restore.mapId,
        restoreLabel: restore.label,
      },
      playerState,
      dungeonState: deepClone(parsed.dungeonState),
      openedChestIds: Array.isArray(parsed.openedChestIds) ? [...parsed.openedChestIds] : [],
      collectedKeyIds: Array.isArray(parsed.collectedKeyIds) ? [...parsed.collectedKeyIds] : [],
      collectedSalvageIds,
      exploration: parsed.exploration ?? {
        lastOverworldCoord: 'D2',
        visitedMaps: [],
        grids: {},
      },
    };
  } catch {
    return null;
  }
}

export function deleteSaveSlot(
  slot: number,
  storage: StorageLike | null = getDefaultStorage(),
): boolean {
  if (!isValidSaveSlot(slot) || !storage) return false;
  try {
    storage.removeItem(slotKey(slot));
    return true;
  } catch {
    return false;
  }
}

export function listSaveSlotSummaries(
  storage: StorageLike | null = getDefaultStorage(),
): Array<{ slot: number; summary: SaveSlotSummary | null }> {
  const results: Array<{ slot: number; summary: SaveSlotSummary | null }> = [];
  for (let slot = 1; slot <= SAVE_SLOT_COUNT; slot++) {
    const data = readSaveSlot(slot, storage);
    results.push({ slot, summary: data?.summary ?? null });
  }
  return results;
}
