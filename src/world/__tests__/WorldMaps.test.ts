import { describe, expect, it } from 'vitest';
import { DEFAULT_START_MAP_ID, WORLD_MAPS, createMapById } from '../WorldRegistry.ts';
import { TileMap } from '../TileMap.ts';
import {
  addSalvage,
  createInitialDungeonState,
  createInitialPlayerState,
  triggerDungeonSwitch,
  tryPrintRecipe,
} from '../../systems/Progression.ts';
import { MATTER_PRINTER_RECIPES } from '../../config/recipes.ts';
import { evaluateHazardPhase } from '../../systems/Hazards.ts';

const UNDERWORLD_IDS = new Set([
  'stratoa',
  'aquatis',
  'magmasa',
  'quartis_depths',
  'dead_drop',
]);

describe('Terresla 8x6 Open World, Villages, Interiors & Expanded Dungeons', () => {
  it('validates every one of the 67 maps has valid walkable spawns, enemies, keys, salvage, chests, and NPCs', () => {
    expect(WORLD_MAPS.length).toBe(67);

    for (const entry of WORLD_MAPS) {
      const def = entry.create();
      const tileMap = new TileMap(def);
      const dungeonState = createInitialDungeonState(def.dungeonId);

      const sp = tileMap.tileCenter(def.playerSpawn.tileX, def.playerSpawn.tileY);
      expect(
        tileMap.canOccupy(sp.x, sp.y, 9, def.playerSpawn.z, dungeonState),
        `Invalid playerSpawn in ${def.id}`,
      ).toBe(true);

      for (const e of def.enemySpawns) {
        expect(
          tileMap.isTileWalkableAtZ(e.tileX, e.tileY, e.z, dungeonState),
          `Enemy ${e.id} in ${def.id} at (${e.tileX},${e.tileY},z=${e.z}) is not walkable`,
        ).toBe(true);
      }

      for (const k of def.keySpawns) {
        expect(k.dungeonId).toBe(def.dungeonId);
        expect(
          tileMap.isTileWalkableAtZ(k.tileX, k.tileY, k.z, dungeonState),
          `Key ${k.id} in ${def.id} is not walkable`,
        ).toBe(true);
      }

      for (const s of def.salvageSpawns ?? []) {
        expect(
          tileMap.isTileWalkableAtZ(s.tileX, s.tileY, s.z, dungeonState),
          `Salvage ${s.id} in ${def.id} is not walkable`,
        ).toBe(true);
      }

      for (const c of def.chestSpawns) {
        expect(
          tileMap.isTileWalkableAtZ(c.tileX, c.tileY, c.z, dungeonState),
          `Chest ${c.id} in ${def.id} is not walkable`,
        ).toBe(true);
      }

      for (const n of def.npcs ?? []) {
        expect(
          tileMap.isTileWalkableAtZ(n.tileX, n.tileY, n.z, dungeonState),
          `NPC ${n.id} in ${def.id} is not walkable`,
        ).toBe(true);
      }
    }
  });

  it('validates all portals and every preserved border-crossing lane land on walkable non-portal tiles', () => {
    for (const entry of WORLD_MAPS) {
      const srcDef = entry.create();
      const srcMap = new TileMap(srcDef);
      const srcState = createInitialDungeonState(srcDef.dungeonId);

      for (const portal of srcDef.portals ?? []) {
        const pw = portal.width ?? 1;
        const ph = portal.height ?? 1;
        for (let dy = 0; dy < ph; dy++) {
          for (let dx = 0; dx < pw; dx++) {
            expect(
              srcMap.isTileWalkableAtZ(portal.tileX + dx, portal.tileY + dy, portal.z, srcState),
              `Portal ${portal.id} tile (${portal.tileX + dx},${portal.tileY + dy}) in ${srcDef.id} not walkable`,
            ).toBe(true);
          }
        }

        const targetDef = createMapById(portal.targetMapId);
        const targetMap = new TileMap(targetDef);
        const targetState = createInitialDungeonState(targetDef.dungeonId);

        const lanes =
          portal.preserveAxis === 'x'
            ? Array.from({ length: pw }, (_, i) => ({ x: portal.tileX + i, y: portal.targetTileY }))
            : portal.preserveAxis === 'y'
              ? Array.from({ length: ph }, (_, i) => ({ x: portal.targetTileX, y: portal.tileY + i }))
              : [{ x: portal.targetTileX, y: portal.targetTileY }];

        for (const lane of lanes) {
          const destCenter = targetMap.tileCenter(lane.x, lane.y);
          expect(
            targetMap.canOccupy(destCenter.x, destCenter.y, 9, portal.targetZ, targetState),
            `Portal ${portal.id} destination (${lane.x},${lane.y},z=${portal.targetZ}) in ${targetDef.id} is blocked`,
          ).toBe(true);
          expect(
            targetMap.findPortalAt(destCenter.x, destCenter.y, portal.targetZ),
            `Portal ${portal.id} lands directly on another portal in ${targetDef.id}`,
          ).toBeNull();
        }
      }
    }
  });

  it('enforces massive 8x6 overworld scale, walk-under tree canopies, separate villages/interiors, and full BFS connectivity', () => {
    const overworldEntries = WORLD_MAPS.filter((m) => m.category === 'overworld');
    const villageEntries = WORLD_MAPS.filter((m) => m.category === 'village');
    const interiorEntries = WORLD_MAPS.filter((m) => m.category === 'interior');

    expect(overworldEntries.length).toBe(48);
    expect(villageEntries.length).toBe(4);
    expect(interiorEntries.length).toBe(9);

    // Forest sectors must have z=1 overhanging canopy tiles over walkable z=0 ground!
    const canopyGlade = createMapById('ow_C1');
    let walkUnderCanopyCount = 0;
    for (let y = 1; y < canopyGlade.height - 1; y++) {
      for (let x = 1; x < canopyGlade.width - 1; x++) {
        if (
          canopyGlade.layers[1][y][x].kind === 'canopy' &&
          canopyGlade.layers[0][y][x].kind === 'ground'
        ) {
          walkUnderCanopyCount += 1;
        }
      }
    }
    expect(walkUnderCanopyCount).toBeGreaterThan(20);

    // Strict non-collation: no single map may contain multiple underworld entrances
    for (const entry of [...overworldEntries, ...villageEntries]) {
      const def = entry.create();
      const uwPortals = (def.portals ?? []).filter((p) => UNDERWORLD_IDS.has(p.targetMapId));
      expect(uwPortals.length, `${def.id} must not collate underworld entrances`).toBeLessThanOrEqual(1);
    }

    // Full BFS from DEFAULT_START_MAP_ID reaches ALL 66 live world maps (48 overworld + 4 villages + 9 interiors + 5 underworlds)!
    const visited = new Set<string>([DEFAULT_START_MAP_ID]);
    const queue = [DEFAULT_START_MAP_ID];
    while (queue.length > 0) {
      const id = queue.shift()!;
      const def = createMapById(id);
      for (const p of def.portals ?? []) {
        if (!visited.has(p.targetMapId)) {
          visited.add(p.targetMapId);
          queue.push(p.targetMapId);
        }
      }
    }
    expect(visited.size).toBe(66);
  });

  it('verifies all 5 expanded dungeons are large multi-chamber maps with Failure Modes, breaker switches, and scoped keys', () => {
    for (const id of UNDERWORLD_IDS) {
      const def = createMapById(id);
      expect(def.width).toBeGreaterThanOrEqual(56);
      expect(def.height).toBeGreaterThanOrEqual(42);
      expect(def.keySpawns.length, `${id} should have a scoped dungeon key`).toBeGreaterThanOrEqual(1);
      expect((def.hazards ?? []).length, `${id} should feature Five Failure Mode hazards`).toBeGreaterThanOrEqual(3);

      // Verify breaker switch presence in every expanded dungeon
      let switchCount = 0;
      for (let z = 0; z < 3; z++) {
        for (const row of def.layers[z]) {
          for (const cell of row) {
            if (cell.kind === 'switch') switchCount += 1;
          }
        }
      }
      expect(switchCount, `${id} should include at least one busbar breaker switch`).toBeGreaterThanOrEqual(1);

      for (const h of def.hazards ?? []) {
        const s = evaluateHazardPhase(h, 2.5, false);
        expect(['cool', 'warning', 'active']).toContain(s.phase);
      }
    }

    // Verify switch-gated bulkhead opens via DungeonLocalState.triggeredSwitches
    const stratoa = createMapById('stratoa');
    const strMap = new TileMap(stratoa);
    const dState = createInitialDungeonState('stratoa');
    expect(strMap.isTileWalkableAtZ(29, 11, 1, dState)).toBe(false);
    expect(triggerDungeonSwitch(dState, 'stratoa', 'str_ground_sw')).toBe(true);
    expect(strMap.isTileWalkableAtZ(29, 11, 1, dState)).toBe(true);
  });

  it('validates canonical Matter Printer recipes require exact rare drops + salvage and grant permanent keyTools', () => {
    const player = createInitialPlayerState('female');
    const visor = MATTER_PRINTER_RECIPES.find((r) => r.id === 'spallation_rated_visor')!;

    expect(tryPrintRecipe(player, visor)).toBe(false);

    player.rareDrops.astralOrbs = 1;
    addSalvage(player, 'tinted_silica', 1);
    expect(tryPrintRecipe(player, visor)).toBe(true);
    expect(player.keyTools).toContain('spallation_rated_visor');
    expect(player.rareDrops.astralOrbs).toBe(0);
    expect(player.salvage['tinted_silica']).toBe(0);

    player.rareDrops.astralOrbs = 2;
    addSalvage(player, 'tinted_silica', 2);
    expect(tryPrintRecipe(player, visor)).toBe(false);
  });

  it('allows entering Quartis & Dead Drop gates from game start, puts lethal high-level mobs in the entry yard, and strictly walls off the boss until phase access keys are obtained', () => {
    // Helper: 2.5D tile-level BFS from playerSpawn across walkable tiles & stairs
    const reachableTiles = (
      mapId: string,
      playerKeyTools: string[],
      openDoors: string[] = [],
    ): Set<string> => {
      const def = createMapById(mapId);
      const tm = new TileMap(def);
      const dState = createInitialDungeonState(def.dungeonId);
      dState[def.dungeonId].openedDoors.push(...openDoors);

      const startKey = `${def.playerSpawn.tileX},${def.playerSpawn.tileY},${def.playerSpawn.z}`;
      const seen = new Set<string>([startKey]);
      const q: Array<[number, number, 0 | 1 | 2]> = [
        [def.playerSpawn.tileX, def.playerSpawn.tileY, def.playerSpawn.z],
      ];

      while (q.length > 0) {
        const [x, y, z] = q.shift()!;
        const stair = tm.getStairAt(x, y);
        const zCandidates: Array<0 | 1 | 2> =
          stair && (z === stair.lowZ || z === stair.highZ) ? [stair.lowZ, stair.highZ] : [z];

        for (const cz of zCandidates) {
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const nx = x + dx;
            const ny = y + dy;
            if (!tm.isTileWalkableAtZ(nx, ny, cz, dState, playerKeyTools)) continue;
            const nStair = tm.getStairAt(nx, ny);
            const nextZs: Array<0 | 1 | 2> =
              nStair && (cz === nStair.lowZ || cz === nStair.highZ)
                ? [nStair.lowZ, nStair.highZ]
                : [cz];
            for (const nz of nextZs) {
              const key = `${nx},${ny},${nz}`;
              if (!seen.has(key)) {
                seen.add(key);
                q.push([nx, ny, nz]);
              }
            }
          }
        }
      }
      return seen;
    };

    // 1. Dead Drop (Final Area):
    const ddDef = createMapById('dead_drop');
    const boss = ddDef.enemySpawns.find((e) => e.id === 'dd_boss_warlord')!;
    const bossKey = `${boss.tileX},${boss.tileY},${boss.z}`;
    const forecourtMob = ddDef.enemySpawns.find((e) => e.id === 'dd_forecourt_1')!;
    const forecourtKey = `${forecourtMob.tileX},${forecourtMob.tileY},${forecourtMob.z}`;

    // At game start (no keyTools): entry forecourt & lethal Vanguard mob ARE reachable; Boss is NOT!
    const ddStartReach = reachableTiles('dead_drop', []);
    expect(ddStartReach.has(forecourtKey)).toBe(true);
    expect(forecourtMob.attack).toBeGreaterThanOrEqual(20); // Lethal to Level 1 player (30 HP / 2 DEF)
    expect(ddStartReach.has(bossKey)).toBe(false);

    // With permanent phase keyTool (`aperture_grade_housing`) + local key door opened: Boss IS reachable!
    const ddUnlockedReach = reachableTiles('dead_drop', ['aperture_grade_housing'], [
      'dead_drop_core_gate',
    ]);
    expect(ddUnlockedReach.has(bossKey)).toBe(true);

    // 2. Quartis Depths:
    const qDef = createMapById('quartis_depths');
    const vestMob = qDef.enemySpawns.find((e) => e.id === 'q_vestibule_1')!;
    const vestKey = `${vestMob.tileX},${vestMob.tileY},${vestMob.z}`;
    const hpQuartis = (qDef.salvageSpawns ?? []).find((s) => s.salvageId === 'high_purity_quartis')!;
    const hpQuartisKey = `${hpQuartis.tileX},${hpQuartis.tileY},${hpQuartis.z}`;

    // At game start (no keyTools): outer vestibule & lethal Apex Sentinel ARE reachable; High-Purity Quartis is NOT!
    const qStartReach = reachableTiles('quartis_depths', []);
    expect(qStartReach.has(vestKey)).toBe(true);
    expect(vestMob.attack).toBeGreaterThanOrEqual(20);
    expect(qStartReach.has(hpQuartisKey)).toBe(false);

    // With Phase 3 access key (`hysteresis_reset_frame`) + local vault door opened: High-Purity Quartis IS reachable!
    const qUnlockedReach = reachableTiles('quartis_depths', ['hysteresis_reset_frame'], [
      'quartis_vault_door',
    ]);
    expect(qUnlockedReach.has(hpQuartisKey)).toBe(true);
  });
});
