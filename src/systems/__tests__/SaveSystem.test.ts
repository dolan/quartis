import { describe, expect, it } from 'vitest';
import { ExplorationTracker } from '../Exploration.ts';
import {
  addDungeonKey,
  archiveReadableLore,
  awardDungeonArtifact,
  awardXp,
  createInitialDungeonState,
  createInitialPlayerState,
  equipItem,
  SYNDICATE_PARTICLE_BEAM,
  triggerDungeonSwitch,
} from '../Progression.ts';
import {
  deleteSaveSlot,
  HOME_RESPAWN_MAP_ID,
  listSaveSlotSummaries,
  readSaveSlot,
  resolveRestoreLocation,
  SAVE_SLOT_COUNT,
  writeSaveSlot,
  type StorageLike,
} from '../SaveSystem.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('SaveSystem (3-slot local persistence & respawn rules)', () => {
  it('enforces exactly 3 save slots and rejects out-of-range slot indices', () => {
    const storage = createMemoryStorage();
    expect(SAVE_SLOT_COUNT).toBe(3);

    const summaries = listSaveSlotSummaries(storage);
    expect(summaries).toHaveLength(3);
    expect(summaries.every((s) => s.summary === null)).toBe(true);

    const playerState = createInitialPlayerState('male');
    const dungeonState = createInitialDungeonState('ow_D2');
    const exp = new ExplorationTracker();

    const badLow = writeSaveSlot(
      0,
      {
        savedMapId: 'ow_D2',
        savedMapName: '[D2] Charterdown Plains',
        playerState,
        dungeonState,
        openedChestIds: [],
        collectedKeyIds: [],
        collectedSalvageIds: [],
        exploration: exp.serialize(),
      },
      storage,
    );
    expect(badLow.ok).toBe(false);

    const badHigh = writeSaveSlot(
      4,
      {
        savedMapId: 'ow_D2',
        savedMapName: '[D2] Charterdown Plains',
        playerState,
        dungeonState,
        openedChestIds: [],
        collectedKeyIds: [],
        collectedSalvageIds: [],
        exploration: exp.serialize(),
      },
      storage,
    );
    expect(badHigh.ok).toBe(false);
  });

  it('resolves restore point to the dungeon entrance when saved in a dungeon, or home in Terresla otherwise', () => {
    // Inside any dungeon -> entrance of that dungeon
    for (const dungeonId of ['stratoa', 'aquatis', 'magmasa', 'quartis_depths', 'dead_drop']) {
      const r = resolveRestoreLocation(dungeonId);
      expect(r.mapId).toBe(dungeonId);
      expect(r.label.toLowerCase()).toContain('entrance');
    }

    // Overworld, Villages, and Interiors -> Home in Terresla (Your Quarters)
    for (const mapId of ['ow_D2', 'ow_A5', 'ow_F6', 'village_locksmouth', 'int_cinderstep_forge', 'int_player_quarters']) {
      const r = resolveRestoreLocation(mapId);
      expect(r.mapId).toBe(HOME_RESPAWN_MAP_ID);
      expect(r.mapId).toBe('int_player_quarters');
    }
  });

  it('round-trips full player state, dungeon progress, pickups, and fog-of-war exploration cleanly across slots', () => {
    const storage = createMemoryStorage();

    // Build rich mid-game state inside Stratoa
    const player = createInitialPlayerState('female');
    awardXp(player, 260); // level up to 3+
    equipItem(player, SYNDICATE_PARTICLE_BEAM);
    player.gold = 420;
    player.naniteFuel = 72;
    player.keyTools.push('spallation_rated_visor');
    archiveReadableLore(player, 'lore_fathers_diary');
    archiveReadableLore(player, 'lore_stratoa_quench');

    const dungeons = createInitialDungeonState('stratoa');
    addDungeonKey(dungeons, 'stratoa');
    triggerDungeonSwitch(dungeons, 'stratoa', 'str_ground_sw');
    dungeons.stratoa.miniBossDefeated = true;
    awardDungeonArtifact(dungeons, 'stratoa', 'Vanguard Emitter Core');

    const exp = new ExplorationTracker();
    exp.markMapEntered('ow_D2', 40, 28, 'D2');
    exp.revealAround('ow_D2', 40, 28, 19, 16, 6);
    exp.markMapEntered('stratoa', 60, 44);
    exp.revealAround('stratoa', 60, 44, 29, 36, 5);

    const writeRes = writeSaveSlot(
      2,
      {
        savedMapId: 'stratoa',
        savedMapName: 'Stratoa — Basalt Lava Tubes',
        playerState: player,
        dungeonState: dungeons,
        openedChestIds: ['chest_stratoa_cache'],
        collectedKeyIds: ['stratoa_key_01'],
        collectedSalvageIds: ['salv_basalt_1'],
        exploration: exp.serialize(),
        nowIso: '2026-12-22T18:15:00.000Z',
      },
      storage,
    );
    expect(writeRes.ok).toBe(true);

    // Also save an overworld snapshot in Slot 1
    const owPlayer = createInitialPlayerState('male');
    const owRes = writeSaveSlot(
      1,
      {
        savedMapId: 'ow_A5',
        savedMapName: '[A5] Cinderstep Outpost',
        playerState: owPlayer,
        dungeonState: createInitialDungeonState('ow_A5'),
        openedChestIds: [],
        collectedKeyIds: [],
        collectedSalvageIds: [],
        exploration: new ExplorationTracker().serialize(),
      },
      storage,
    );
    expect(owRes.ok).toBe(true);

    const slots = listSaveSlotSummaries(storage);
    expect(slots[0].summary?.restoreMapId).toBe('int_player_quarters');
    expect(slots[1].summary?.restoreMapId).toBe('stratoa');
    expect(slots[2].summary).toBeNull();

    // Reload Slot 2 and verify exact restoration
    const loaded = readSaveSlot(2, storage);
    expect(loaded).not.toBeNull();
    expect(loaded!.playerState.avatar).toBe('female');
    expect(loaded!.playerState.level).toBe(player.level);
    expect(loaded!.playerState.gold).toBe(420);
    expect(loaded!.playerState.naniteFuel).toBe(72);
    expect(loaded!.playerState.equipment.weapon?.id).toBe('syndicate_particle_beam');
    expect(loaded!.playerState.ownedWeapons.some((w) => w.id === 'syndicate_particle_beam')).toBe(true);
    expect(loaded!.playerState.readLoreIds).toEqual(['lore_fathers_diary', 'lore_stratoa_quench']);
    expect(loaded!.dungeonState.stratoa.keysHeld).toBe(1);
    expect(loaded!.dungeonState.stratoa.miniBossDefeated).toBe(true);
    expect(loaded!.dungeonState.stratoa.triggeredSwitches).toContain('str_ground_sw');
    expect(loaded!.dungeonState.stratoa.artifacts).toContain('Vanguard Emitter Core');
    expect(loaded!.openedChestIds).toEqual(['chest_stratoa_cache']);

    // Verify fog-of-war bit-packed exploration round-trip
    const restoredExp = new ExplorationTracker();
    restoredExp.deserialize(loaded!.exploration);
    expect(restoredExp.getLastOverworldCoord()).toBe('D2');
    expect(restoredExp.isTileRevealed('ow_D2', 19, 16)).toBe(true);
    expect(restoredExp.isTileRevealed('ow_D2', 0, 0)).toBe(false);
    expect(restoredExp.isTileRevealed('stratoa', 29, 36)).toBe(true);
    expect(restoredExp.isTileRevealed('stratoa', 2, 2)).toBe(false);

    // Clearing slot 2 removes it without touching slot 1
    expect(deleteSaveSlot(2, storage)).toBe(true);
    expect(readSaveSlot(2, storage)).toBeNull();
    expect(readSaveSlot(1, storage)).not.toBeNull();
  });

  it('handles corrupted storage entries safely by returning null', () => {
    const storage = createMemoryStorage();
    storage.setItem('quartis.save.slot.3', '{not valid json');
    expect(readSaveSlot(3, storage)).toBeNull();
  });

  it('auto-heals stuck saves where Magmasa Vent Cores were consumed before printing permanent unlocks', () => {
    const storage = createMemoryStorage();
    const stuckPlayer = createInitialPlayerState('male');
    // Both Magmasa Vent Cores were already picked up, then accidentally burned on Railgun Capacitor Cells
    stuckPlayer.salvage.magmasa_vent_core = 0;
    stuckPlayer.keyTools = []; // Neither Hysteresis-Reset Frame nor Annealed Heat-Sink Liner owned yet

    writeSaveSlot(
      1,
      {
        savedMapId: 'ow_A5',
        savedMapName: '[A5] Cinderstep Outpost',
        playerState: stuckPlayer,
        dungeonState: createInitialDungeonState('magmasa'),
        openedChestIds: [],
        collectedKeyIds: [],
        collectedSalvageIds: ['salv_mag_vent_1'],
        exploration: new ExplorationTracker().serialize(),
      },
      storage,
    );

    const healed = readSaveSlot(1, storage);
    expect(healed).not.toBeNull();
    // Both missing Vent Cores restored automatically on load!
    expect(healed!.playerState.salvage.magmasa_vent_core).toBe(2);

    // If one permanent unlock IS already owned, restores only the 1 missing core
    stuckPlayer.keyTools = ['annealed_heat_sink_liner'];
    stuckPlayer.salvage.magmasa_vent_core = 0;
    writeSaveSlot(
      2,
      {
        savedMapId: 'ow_A5',
        savedMapName: '[A5] Cinderstep Outpost',
        playerState: stuckPlayer,
        dungeonState: createInitialDungeonState('magmasa'),
        openedChestIds: [],
        collectedKeyIds: [],
        collectedSalvageIds: ['salv_mag_vent_1'],
        exploration: new ExplorationTracker().serialize(),
      },
      storage,
    );
    const healedOne = readSaveSlot(2, storage);
    expect(healedOne!.playerState.salvage.magmasa_vent_core).toBe(1);
  });
});
