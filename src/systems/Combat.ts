import { COMBAT_CONFIG } from '../config/game.ts';
import type {
  DropEntity,
  EnemyEntity,
  EnemyOrdnanceEffect,
  EnemyOrdnanceKind,
  PlayerEntity,
  ProjectileEntity,
} from '../types/entities.ts';
import type { DungeonLocalState, PlayerState } from '../types/state.ts';
import type { Direction, Elevation, SwitchMeta } from '../types/world.ts';
import { directionVector, type TileMap } from '../world/TileMap.ts';
import {
  moveEntityWithCollision,
  resolveCardinalFacing,
  updateLedgeHop,
} from './Physics.ts';
import { getEffectiveAttack, getEffectiveDefense } from './Progression.ts';

let nextProjectileId = 1;

export type PlayerDamageKind = 'beam' | 'bite' | 'touch';

export interface CombatCallbacks {
  onEnemyDamaged: (enemy: EnemyEntity, damage: number) => void;
  onEnemyKilled: (enemy: EnemyEntity) => void;
  onEnemyDeflected?: (enemy: EnemyEntity, hint?: string) => void;
  onEnemyPitFall?: (enemy: EnemyEntity) => void;
  onPlayerDamaged: (damage: number, damageKind?: PlayerDamageKind, sourceEnemy?: EnemyEntity) => void;
  onDropCollected: (drop: DropEntity) => void;
  onSwitchHit?: (switchMeta: SwitchMeta, tx: number, ty: number) => void;
  onGrappleLatch?: (targetX: number, targetY: number, anchorX: number, anchorY: number, z: Elevation) => void;
}

/**
 * Classifies contact/attack damage from an enemy archetype for SFX & feedback:
 * - Predatory/organic fauna (`stalker`, `basin_leviathan`, `basalt_mite`) inflict bite damage
 * - Energy constructs & particle-lance troopers (`kiln_drone`, `karst_sentinel`, beam mini-bosses) inflict beam damage
 * - General humanoid/physical collisions (`pirate`, fallback) inflict touch damage
 */
export function resolveEnemyDamageKind(enemy: EnemyEntity): PlayerDamageKind {
  if (
    enemy.archetype === 'kiln_drone' ||
    enemy.archetype === 'karst_sentinel' ||
    enemy.archetype === 'magneto_skimmer' ||
    enemy.weaponDrop?.weaponKind === 'particle_beam'
  ) {
    return 'beam';
  }
  if (
    enemy.archetype === 'stalker' ||
    enemy.archetype === 'basin_leviathan' ||
    enemy.archetype === 'basalt_mite' ||
    enemy.archetype === 'amber_wing'
  ) {
    return 'bite';
  }
  return 'touch';
}

export function facingToAngle(facing: Direction): number {
  switch (facing) {
    case 'right':
      return 0;
    case 'down':
      return Math.PI / 2;
    case 'left':
      return Math.PI;
    case 'up':
      return -Math.PI / 2;
  }
}

function shortestAngleDiff(a: number, b: number): number {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function startMeleeAttack(player: PlayerEntity): boolean {
  if (player.attack.active || player.hop.active || player.hitStunMs > 0) {
    return false;
  }
  player.attack = {
    active: true,
    kind: 'slash',
    phase: 'windup',
    timerMs: COMBAT_CONFIG.meleeWindupMs,
    facing: player.facing,
    hitEnemyIds: new Set<string>(),
  };
  return true;
}

export function startSpinAttack(player: PlayerEntity): boolean {
  if (player.hop.active || player.hitStunMs > 0 || player.spinCooldownMs > 0) {
    return false;
  }
  if (player.attack.active && player.attack.kind === 'spin') {
    return false;
  }
  player.spinChargeMs = 0;
  player.spinCooldownMs = COMBAT_CONFIG.spinCooldownMs;
  player.attack = {
    active: true,
    kind: 'spin',
    phase: 'active',
    timerMs: COMBAT_CONFIG.spinActiveMs,
    facing: player.facing,
    hitEnemyIds: new Set<string>(),
  };
  return true;
}

export type SpinChargeResult = 'none' | 'charging' | 'ready' | 'released_spin';

/**
 * Updates the Inductive Spin Cleave charge state when holding Attack with a melee blade.
 * Holding builds capacitor charge over `spinChargeDurationMs`; releasing at full charge
 * unleashes a 360-degree cleave followed by a brief thermal cooldown (`spinCooldownMs`).
 */
export function updateSpinCharge(
  player: PlayerEntity,
  playerState: PlayerState,
  attackHeld: boolean,
  dtMs: number,
): SpinChargeResult {
  const activeWeapon = playerState.equipment.weapon;
  const isMeleeWeapon =
    !activeWeapon || !activeWeapon.weaponKind || activeWeapon.weaponKind === 'melee';

  if (
    !isMeleeWeapon ||
    player.hop.active ||
    player.hitStunMs > 0 ||
    player.spinCooldownMs > 0 ||
    (player.attack.active && player.attack.kind === 'spin')
  ) {
    player.spinChargeMs = 0;
    return 'none';
  }

  if (attackHeld) {
    player.spinChargeMs = Math.min(
      COMBAT_CONFIG.spinChargeDurationMs,
      player.spinChargeMs + dtMs,
    );
    return player.spinChargeMs >= COMBAT_CONFIG.spinChargeDurationMs ? 'ready' : 'charging';
  }

  if (player.spinChargeMs >= COMBAT_CONFIG.spinChargeDurationMs) {
    const started = startSpinAttack(player);
    return started ? 'released_spin' : 'none';
  }

  player.spinChargeMs = 0;
  return 'none';
}

export function updatePlayerAttack(
  player: PlayerEntity,
  playerState: PlayerState,
  enemies: EnemyEntity[],
  dtMs: number,
  callbacks: CombatCallbacks,
): void {
  const atk = player.attack;
  if (!atk.active) return;

  atk.timerMs -= dtMs;

  if (atk.phase === 'active') {
    if (atk.kind === 'spin') {
      checkSpinHits(player, playerState, enemies, callbacks);
    } else {
      checkMeleeHits(player, playerState, enemies, callbacks);
    }
  }

  if (atk.timerMs <= 0) {
    if (atk.phase === 'windup') {
      atk.phase = 'active';
      atk.timerMs = COMBAT_CONFIG.meleeActiveMs;
      checkMeleeHits(player, playerState, enemies, callbacks);
    } else if (atk.phase === 'active') {
      atk.phase = 'recovery';
      atk.timerMs =
        atk.kind === 'spin' ? COMBAT_CONFIG.spinRecoveryMs : COMBAT_CONFIG.meleeRecoveryMs;
    } else {
      atk.active = false;
      atk.kind = 'slash';
      atk.phase = 'idle';
      atk.timerMs = 0;
      atk.hitEnemyIds.clear();
    }
  }
}

function checkSpinHits(
  player: PlayerEntity,
  playerState: PlayerState,
  enemies: EnemyEntity[],
  callbacks: CombatCallbacks,
): void {
  const spinAttack = Math.max(
    2,
    Math.round(getEffectiveAttack(playerState) * COMBAT_CONFIG.spinDamageMultiplier),
  );

  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    // Strict 2.5D elevation rule: entities on different z layers do not collide
    if (enemy.z !== player.z) continue;
    if (player.attack.hitEnemyIds.has(enemy.id)) continue;

    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const dist = Math.hypot(dx, dy);

    if (dist > COMBAT_CONFIG.spinRangePx + enemy.radius) continue;

    player.attack.hitEnemyIds.add(enemy.id);
    applyDamageToEnemy(
      enemy,
      spinAttack,
      player.x,
      player.y,
      callbacks,
      COMBAT_CONFIG.spinKnockbackMultiplier,
      playerState.equipment.weapon?.id,
    );
  }
}

function checkMeleeHits(
  player: PlayerEntity,
  playerState: PlayerState,
  enemies: EnemyEntity[],
  callbacks: CombatCallbacks,
): void {
  const swingCenterAngle = facingToAngle(player.attack.facing);
  const effectiveAttack = getEffectiveAttack(playerState);

  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    // Strict 2.5D elevation rule: entities on different z layers do not collide
    if (enemy.z !== player.z) continue;
    if (player.attack.hitEnemyIds.has(enemy.id)) continue;

    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const dist = Math.hypot(dx, dy);

    if (dist > COMBAT_CONFIG.meleeRangePx + enemy.radius) continue;

    const angleToEnemy = Math.atan2(dy, dx);
    const angleDiff = Math.abs(shortestAngleDiff(angleToEnemy, swingCenterAngle));
    // Allow close-range overlap even if slightly off-angle
    if (dist > enemy.radius + 6 && angleDiff > COMBAT_CONFIG.meleeArcHalfAngleRad) {
      continue;
    }

    player.attack.hitEnemyIds.add(enemy.id);
    applyDamageToEnemy(
      enemy,
      effectiveAttack,
      player.x,
      player.y,
      callbacks,
      1,
      playerState.equipment.weapon?.id,
    );
  }
}

export type FireBeamResult = 'fired' | 'insufficient_nanites' | 'cooldown' | 'not_beam_weapon';

/**
 * Fires a high-velocity collimated particle beam when a particle_beam weapon is equipped,
 * consuming pressurized nanite fuel per shot (INV-PHYS-02).
 */
export function fireParticleBeam(
  player: PlayerEntity,
  playerState: PlayerState,
  projectiles: ProjectileEntity[],
): FireBeamResult {
  const weapon = playerState.equipment.weapon;
  if (!weapon || weapon.weaponKind !== 'particle_beam') {
    return 'not_beam_weapon';
  }
  if (player.hop.active || player.hitStunMs > 0 || player.beamCooldownMs > 0) {
    return 'cooldown';
  }

  const cost = weapon.naniteCost ?? COMBAT_CONFIG.particleBeamDefaultNaniteCost;
  if (playerState.naniteFuel < cost) {
    return 'insufficient_nanites';
  }

  playerState.naniteFuel = Math.max(0, playerState.naniteFuel - cost);

  const { dx, dy } = directionVector(player.facing);
  const damage = Math.max(4, getEffectiveAttack(playerState));

  projectiles.push({
    id: `proj_${nextProjectileId++}`,
    kind: 'particle_beam',
    owner: 'player',
    sourceWeaponId: weapon.id,
    x: player.x + dx * 13,
    y: player.y + dy * 13,
    vx: dx * COMBAT_CONFIG.particleBeamSpeed,
    vy: dy * COMBAT_CONFIG.particleBeamSpeed,
    z: player.z,
    radius: 6,
    damage,
    distanceTraveled: 0,
    maxDistance: COMBAT_CONFIG.particleBeamMaxDistance,
    returning: false,
    spinAngle: Math.atan2(dy, dx),
    hitEnemyIds: new Set<string>(),
    alive: true,
  });

  player.beamCooldownMs = COMBAT_CONFIG.particleBeamCooldownMs;
  return 'fired';
}

export type FireRailgunResult =
  | 'fired'
  | 'insufficient_charge'
  | 'cooldown'
  | 'not_railgun_weapon';

/**
 * Fires a hypersonic magnetic slug when a railgun weapon is equipped,
 * drawing from its expensive separate high-voltage capacitor cell (`railgunCharge`).
 */
export function fireRailgun(
  player: PlayerEntity,
  playerState: PlayerState,
  projectiles: ProjectileEntity[],
): FireRailgunResult {
  const weapon = playerState.equipment.weapon;
  if (!weapon || weapon.weaponKind !== 'railgun') {
    return 'not_railgun_weapon';
  }
  if (player.hop.active || player.hitStunMs > 0 || player.railgunCooldownMs > 0) {
    return 'cooldown';
  }

  const cost = weapon.railgunChargeCost ?? COMBAT_CONFIG.railgunDefaultChargeCost;
  if (playerState.railgunCharge < cost) {
    return 'insufficient_charge';
  }

  playerState.railgunCharge = Math.max(0, playerState.railgunCharge - cost);

  const { dx, dy } = directionVector(player.facing);
  const damage = Math.max(8, Math.round(getEffectiveAttack(playerState) * 1.25));

  projectiles.push({
    id: `proj_${nextProjectileId++}`,
    kind: 'railgun_slug',
    owner: 'player',
    sourceWeaponId: weapon.id,
    x: player.x + dx * 14,
    y: player.y + dy * 14,
    vx: dx * COMBAT_CONFIG.railgunSpeed,
    vy: dy * COMBAT_CONFIG.railgunSpeed,
    z: player.z,
    radius: 6,
    damage,
    distanceTraveled: 0,
    maxDistance: COMBAT_CONFIG.railgunMaxDistance,
    returning: false,
    spinAngle: Math.atan2(dy, dx),
    hitEnemyIds: new Set<string>(),
    alive: true,
  });

  player.railgunCooldownMs = COMBAT_CONFIG.railgunCooldownMs;
  return 'fired';
}

export function launchGrappleReel(
  player: PlayerEntity,
  playerState: PlayerState,
  projectiles: ProjectileEntity[],
): boolean {
  if (
    player.hop.active ||
    player.grappleReel?.active ||
    player.pitFall?.active ||
    player.hitStunMs > 0 ||
    player.grappleCooldownMs > 0
  ) {
    return false;
  }
  // Keep at most one active Magnetic Grapple-Reel cable at a time
  if (projectiles.some((p) => p.alive && p.owner === 'player' && p.kind === 'grapple_hook')) {
    return false;
  }

  const { dx, dy } = directionVector(player.facing);
  const damage = Math.max(
    2,
    Math.round(getEffectiveAttack(playerState) * COMBAT_CONFIG.grappleDamageMultiplier),
  );

  projectiles.push({
    id: `proj_${nextProjectileId++}`,
    kind: 'grapple_hook',
    owner: 'player',
    sourceWeaponId: 'grapple_reel',
    x: player.x + dx * 12,
    y: player.y + dy * 12,
    vx: dx * COMBAT_CONFIG.grappleSpeed,
    vy: dy * COMBAT_CONFIG.grappleSpeed,
    z: player.z,
    radius: 7,
    damage,
    distanceTraveled: 0,
    maxDistance: COMBAT_CONFIG.grappleMaxDistance,
    returning: false,
    crossedGap: false,
    spinAngle: Math.atan2(dy, dx),
    hitEnemyIds: new Set<string>(),
    alive: true,
  });

  player.grappleCooldownMs = COMBAT_CONFIG.grappleCooldownMs;
  return true;
}

export function updateProjectiles(
  projectiles: ProjectileEntity[],
  player: PlayerEntity,
  enemies: EnemyEntity[],
  drops: DropEntity[],
  map: TileMap,
  dungeonState: DungeonLocalState,
  dt: number,
  callbacks: CombatCallbacks,
  playerKeyTools: readonly string[] = [],
): void {
  for (const proj of projectiles) {
    if (!proj.alive) continue;

    if (proj.kind === 'particle_beam' || proj.kind === 'railgun_slug') {
      const stepX = proj.vx * dt;
      const stepY = proj.vy * dt;
      const nextX = proj.x + stepX;
      const nextY = proj.y + stepY;

      const { tx, ty } = map.worldToTile(nextX, nextY);
      const cell = map.getTile(tx, ty, proj.z);

      // Particle Lance & Magnetic Railgun can also trip remote relay/breaker switches on hit!
      if (cell.kind === 'switch' && cell.switchMeta) {
        callbacks.onSwitchHit?.(cell.switchMeta, tx, ty);
        proj.alive = false;
        continue;
      }

      const hitSolid =
        !map.inBounds(tx, ty) ||
        cell.kind === 'wall' ||
        cell.kind === 'cliff' ||
        cell.kind === 'pillar' ||
        cell.kind === 'building' ||
        cell.kind === 'crystal' ||
        (cell.kind === 'door' &&
          cell.door &&
          !map.isDoorOpen(
            cell.door.doorId,
            cell.door.dungeonId,
            dungeonState,
            cell.door.requiredSwitchId,
            cell.door.requiredKeyTool,
            playerKeyTools,
            cell.door.requiresMiniBossDefeated,
            cell.door.requiredSwitchCombo,
          ));

      if (hitSolid) {
        proj.alive = false;
        continue;
      }

      proj.x = nextX;
      proj.y = nextY;
      proj.distanceTraveled += Math.hypot(stepX, stepY);
      if (proj.distanceTraveled >= proj.maxDistance) {
        proj.alive = false;
        continue;
      }

      // Piercing collimated beam or hypersonic railgun slug hits enemies along the same z layer
      for (const enemy of enemies) {
        if (enemy.hp <= 0 || enemy.z !== proj.z) continue;
        if (proj.hitEnemyIds.has(enemy.id)) continue;
        const dist = Math.hypot(enemy.x - proj.x, enemy.y - proj.y);
        if (dist <= enemy.radius + proj.radius + 2) {
          proj.hitEnemyIds.add(enemy.id);
          applyDamageToEnemy(
            enemy,
            proj.damage,
            proj.x - proj.vx * 0.05,
            proj.y - proj.vy * 0.05,
            callbacks,
            proj.kind === 'railgun_slug' ? 1.35 : 1,
            proj.sourceWeaponId,
          );
        }
      }
      continue;
    }

    if (!proj.returning) {
      const stepX = proj.vx * dt;
      const stepY = proj.vy * dt;
      const nextX = proj.x + stepX;
      const nextY = proj.y + stepY;

      const { tx, ty } = map.worldToTile(nextX, nextY);
      const cell = map.getTile(tx, ty, proj.z);

      if (cell.kind === 'pit' || cell.kind === 'water') {
        proj.crossedGap = true;
      }

      // Trip distant mechanical breaker switches on contact!
      if (cell.kind === 'switch' && cell.switchMeta) {
        callbacks.onSwitchHit?.(cell.switchMeta, tx, ty);
        proj.returning = true;
        proj.hitEnemyIds.clear();
        continue;
      }

      const hitSolidAnchor =
        cell.kind === 'wall' ||
        cell.kind === 'cliff' ||
        cell.kind === 'pillar' ||
        cell.kind === 'building' ||
        cell.kind === 'crystal';
      const hitClosedDoor =
        cell.kind === 'door' &&
        cell.door &&
        !map.isDoorOpen(
          cell.door.doorId,
          cell.door.dungeonId,
          dungeonState,
          cell.door.requiredSwitchId,
          cell.door.requiredKeyTool,
          playerKeyTools,
          cell.door.requiresMiniBossDefeated,
          cell.door.requiredSwitchCombo,
        );

      if (hitSolidAnchor || hitClosedDoor || !map.inBounds(tx, ty)) {
        // If the grapple crossed an open pit/water gap and latched onto a solid anchor, reel the player across!
        if (hitSolidAnchor && proj.crossedGap && callbacks.onGrappleLatch) {
          const speed = Math.hypot(proj.vx, proj.vy) || 1;
          const dirX = proj.vx / speed;
          const dirY = proj.vy / speed;
          const landX = proj.x - dirX * 14;
          const landY = proj.y - dirY * 14;
          if (map.canOccupy(landX, landY, player.radius, proj.z, dungeonState, playerKeyTools, false)) {
            callbacks.onGrappleLatch(landX, landY, nextX, nextY, proj.z);
            proj.alive = false;
            continue;
          }
        }
        proj.returning = true;
        proj.hitEnemyIds.clear();
      } else {
        proj.x = nextX;
        proj.y = nextY;
        proj.distanceTraveled += Math.hypot(stepX, stepY);
        if (proj.distanceTraveled >= proj.maxDistance) {
          proj.returning = true;
          proj.hitEnemyIds.clear();
        }
      }
    } else {
      const dx = player.x - proj.x;
      const dy = player.y - proj.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= player.radius + proj.radius + 4) {
        proj.alive = false;
        continue;
      }
      const returnSpeed = COMBAT_CONFIG.grappleReturnSpeed;
      proj.vx = (dx / dist) * returnSpeed;
      proj.vy = (dy / dist) * returnSpeed;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
    }

    // Hit enemies on the SAME z layer: deals light damage & yanks non-boss enemies toward the player!
    for (const enemy of enemies) {
      if (enemy.hp <= 0 || enemy.z !== proj.z) continue;
      if (proj.hitEnemyIds.has(enemy.id)) continue;

      const dist = Math.hypot(enemy.x - proj.x, enemy.y - proj.y);
      if (dist <= enemy.radius + proj.radius) {
        proj.hitEnemyIds.add(enemy.id);
        const hpBefore = enemy.hp;
        applyDamageToEnemy(enemy, proj.damage, proj.x, proj.y, callbacks, 0.25, proj.sourceWeaponId);
        // Magnetic yank pulls light non-boss enemies toward the player if not deflected
        if (enemy.hp < hpBefore && enemy.hp > 0 && !enemy.isMiniBoss && !enemy.isMainBoss) {
          const pullDx = player.x - enemy.x;
          const pullDy = player.y - enemy.y;
          const pullDist = Math.hypot(pullDx, pullDy) || 1;
          enemy.knockbackVx = (pullDx / pullDist) * COMBAT_CONFIG.grapplePullSpeed;
          enemy.knockbackVy = (pullDy / pullDist) * COMBAT_CONFIG.grapplePullSpeed;
          enemy.hitStunMs = Math.max(enemy.hitStunMs, 220);
        }
        if (!proj.returning) {
          proj.returning = true;
        }
      }
    }

    // Magnetic Grapple-Reel scoops up drops across gaps on the SAME z layer!
    for (const drop of drops) {
      if (drop.collected || drop.z !== proj.z) continue;
      const dist = Math.hypot(drop.x - proj.x, drop.y - proj.y);
      if (dist <= proj.radius + 14) {
        callbacks.onDropCollected(drop);
      }
    }
  }
}

export function applyDamageToEnemy(
  enemy: EnemyEntity,
  rawAttack: number,
  sourceX: number,
  sourceY: number,
  callbacks: CombatCallbacks,
  knockbackMultiplier = 1,
  weaponId?: string,
): void {
  // Specialized armor / shielding check: certain mini-bosses are only vulnerable to specific counter-weapons
  if (
    enemy.vulnerableWeaponIds &&
    enemy.vulnerableWeaponIds.length > 0 &&
    (!weaponId || !enemy.vulnerableWeaponIds.includes(weaponId))
  ) {
    enemy.hitFlashMs = 70;
    callbacks.onEnemyDeflected?.(enemy, enemy.immunityHint);
    return;
  }

  const damage = Math.max(1, rawAttack - enemy.defense);
  enemy.hp = Math.max(0, enemy.hp - damage);
  enemy.hitFlashMs = COMBAT_CONFIG.enemyHitFlashMs;
  enemy.hitStunMs = COMBAT_CONFIG.enemyHitStunMs;

  // Knockback away from attacker
  const dx = enemy.x - sourceX;
  const dy = enemy.y - sourceY;
  const dist = Math.hypot(dx, dy) || 1;
  enemy.knockbackVx = (dx / dist) * COMBAT_CONFIG.enemyKnockbackSpeed * knockbackMultiplier;
  enemy.knockbackVy = (dy / dist) * COMBAT_CONFIG.enemyKnockbackSpeed * knockbackMultiplier;

  // Interrupt telegraph/lunge on hit
  if (enemy.aiState === 'telegraph' || enemy.aiState === 'lunge') {
    enemy.aiState = 'recover';
    enemy.stateTimerMs = 260;
  }

  callbacks.onEnemyDamaged(enemy, damage);
  if (enemy.hp <= 0) {
    callbacks.onEnemyKilled(enemy);
  }
}

export function resolveEnemyOrdnanceKind(enemy: EnemyEntity): EnemyOrdnanceKind | null {
  if (enemy.archetype === 'kiln_drone') return 'thermal_lance';
  if (enemy.archetype === 'pirate' || enemy.archetype === 'magneto_skimmer') return 'repulsor_mine';
  if (enemy.archetype === 'karst_sentinel') return 'concussion_thumper';
  return null;
}

let nextOrdnanceId = 1;

export function updateEnemyOrdnance(
  effects: EnemyOrdnanceEffect[],
  player: PlayerEntity,
  playerState: PlayerState,
  dtMs: number,
  callbacks: CombatCallbacks,
): void {
  for (let i = effects.length - 1; i >= 0; i--) {
    const eff = effects[i];
    eff.timerMs -= dtMs;

    if (eff.phase === 'telegraph' && eff.timerMs <= 0) {
      eff.phase = 'active';
      eff.durationMs = eff.kind === 'thermal_lance' ? 220 : eff.kind === 'concussion_thumper' ? 180 : 150;
      eff.timerMs = eff.durationMs;
    }

    if (
      eff.phase === 'active' &&
      !eff.hitPlayer &&
      player.z === eff.z &&
      !player.hop.active &&
      !player.pitFall?.active &&
      !player.grappleReel?.active &&
      player.iFramesMs <= 0
    ) {
      const dx = player.x - eff.x;
      const dy = player.y - eff.y;
      const dist = Math.hypot(dx, dy);

      let inside = false;
      if (eff.kind === 'thermal_lance') {
        if (dist <= eff.radius + player.radius) {
          const norm = dist || 1;
          const dot = (dx / norm) * eff.dirX + (dy / norm) * eff.dirY;
          inside = dist <= 14 || dot >= Math.cos(0.52);
        }
      } else {
        inside = dist <= eff.radius + player.radius;
      }

      if (inside) {
        eff.hitPlayer = true;
        const dmg = Math.max(1, eff.damage - getEffectiveDefense(playerState));
        playerState.stats.hp = Math.max(0, playerState.stats.hp - dmg);
        player.iFramesMs = COMBAT_CONFIG.playerIFramesMs;
        player.hitStunMs = COMBAT_CONFIG.playerHitStunMs;
        player.spinChargeMs = 0;

        const norm = dist || 1;
        const pushX = dist > 1 ? dx / norm : eff.dirX;
        const pushY = dist > 1 ? dy / norm : eff.dirY;
        player.knockbackVx = pushX * COMBAT_CONFIG.playerKnockbackSpeed * eff.knockbackMultiplier;
        player.knockbackVy = pushY * COMBAT_CONFIG.playerKnockbackSpeed * eff.knockbackMultiplier;

        const dmgKind: PlayerDamageKind = eff.kind === 'thermal_lance' ? 'beam' : 'touch';
        callbacks.onPlayerDamaged(dmg, dmgKind);
      }
    }

    if (eff.phase === 'active' && eff.timerMs <= 0) {
      effects.splice(i, 1);
    }
  }
}

export function updateEnemies(
  enemies: EnemyEntity[],
  player: PlayerEntity,
  playerState: PlayerState,
  map: TileMap,
  dungeonState: DungeonLocalState,
  dt: number,
  dtMs: number,
  callbacks: CombatCallbacks,
  ordnanceEffects?: EnemyOrdnanceEffect[],
): void {
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;

    enemy.animTime += dt;
    if (enemy.hitFlashMs > 0) enemy.hitFlashMs = Math.max(0, enemy.hitFlashMs - dtMs);
    if ((enemy.ordnanceCooldownMs ?? 0) > 0) {
      enemy.ordnanceCooldownMs = Math.max(0, (enemy.ordnanceCooldownMs ?? 0) - dtMs);
    }

    if (enemy.hop.active) {
      updateLedgeHop(enemy, dt);
      continue;
    }

    // Knockback + hit-stun (allows shoving non-flying enemies across open pit edges!)
    if (enemy.hitStunMs > 0) {
      enemy.hitStunMs = Math.max(0, enemy.hitStunMs - dtMs);
      if (enemy.isFlying) {
        enemy.x = Math.max(16, Math.min(map.pixelWidth - 16, enemy.x + enemy.knockbackVx * dt));
        enemy.y = Math.max(16, Math.min(map.pixelHeight - 16, enemy.y + enemy.knockbackVy * dt));
      } else {
        moveEntityWithCollision(
          enemy,
          enemy.knockbackVx * dt,
          enemy.knockbackVy * dt,
          map,
          dungeonState,
          [],
          true,
        );
        if (map.isOverPit(enemy.x, enemy.y, enemy.z)) {
          if (enemy.isMiniBoss || enemy.isMainBoss) {
            const pitDmg = Math.max(8, Math.round(enemy.maxHp * 0.2));
            enemy.hp = Math.max(1, enemy.hp - pitDmg);
            enemy.x = enemy.spawnX;
            enemy.y = enemy.spawnY;
            enemy.knockbackVx = 0;
            enemy.knockbackVy = 0;
            callbacks.onEnemyDamaged(enemy, pitDmg);
          } else {
            enemy.hp = 0;
            enemy.knockbackVx = 0;
            enemy.knockbackVy = 0;
            if (callbacks.onEnemyPitFall) {
              callbacks.onEnemyPitFall(enemy);
            } else {
              callbacks.onEnemyKilled(enemy);
            }
          }
          continue;
        }
      }
      enemy.knockbackVx *= 0.86;
      enemy.knockbackVy *= 0.86;
      continue;
    }

    const toPlayerX = player.x - enemy.x;
    const toPlayerY = player.y - enemy.y;
    const distToPlayer = Math.hypot(toPlayerX, toPlayerY);

    // Flying enemies swoop across z-levels to engage the player!
    if (enemy.isFlying && distToPlayer <= COMBAT_CONFIG.enemyAggroRangePx * 1.25) {
      enemy.z = player.z;
    }
    const sameLayer =
      (enemy.isFlying || enemy.z === player.z) &&
      !player.hop.active &&
      !player.pitFall?.active &&
      !player.grappleReel?.active;

    const moveEnemy = (dx: number, dy: number): { blockedX: boolean; blockedY: boolean } => {
      if (enemy.isFlying) {
        const nextX = Math.max(18, Math.min(map.pixelWidth - 18, enemy.x + dx));
        const nextY = Math.max(18, Math.min(map.pixelHeight - 18, enemy.y + dy));
        const blockedX = nextX === enemy.x && dx !== 0;
        const blockedY = nextY === enemy.y && dy !== 0;
        enemy.x = nextX;
        enemy.y = nextY;
        return { blockedX, blockedY };
      }
      // Normal enemy AI avoids walking willingly into open pit shafts
      return moveEntityWithCollision(enemy, dx, dy, map, dungeonState, [], false);
    };

    switch (enemy.aiState) {
      case 'patrol': {
        if (sameLayer && distToPlayer <= COMBAT_CONFIG.enemyAggroRangePx) {
          enemy.aiState = 'chase';
          break;
        }

        if (enemy.patrolWaitMs > 0) {
          enemy.patrolWaitMs -= dtMs;
          enemy.vx = 0;
          enemy.vy = 0;
          break;
        }

        const pdx = enemy.patrolTargetX - enemy.x;
        const pdy = enemy.patrolTargetY - enemy.y;
        const pdist = Math.hypot(pdx, pdy);
        if (pdist < 6) {
          pickNextPatrolTarget(enemy);
          enemy.patrolWaitMs = 550;
          break;
        }

        const dirX = pdx / pdist;
        const dirY = pdy / pdist;
        enemy.vx = dirX * enemy.speed * 0.55;
        enemy.vy = dirY * enemy.speed * 0.55;
        enemy.facing = resolveCardinalFacing(dirX, dirY, enemy.facing);

        const res = moveEnemy(enemy.vx * dt, enemy.vy * dt);
        if (res.blockedX || res.blockedY) {
          pickNextPatrolTarget(enemy);
        }
        break;
      }

      case 'chase': {
        if (!sameLayer || distToPlayer > COMBAT_CONFIG.enemyAggroRangePx * 1.45) {
          enemy.aiState = 'patrol';
          pickNextPatrolTarget(enemy);
          break;
        }

        if (ordnanceEffects && sameLayer && (enemy.ordnanceCooldownMs ?? 0) <= 0) {
          const ordKind = resolveEnemyOrdnanceKind(enemy);
          if (ordKind === 'thermal_lance' && distToPlayer <= 84) {
            const norm = distToPlayer || 1;
            const dirX = toPlayerX / norm;
            const dirY = toPlayerY / norm;
            ordnanceEffects.push({
              id: `ord_${nextOrdnanceId++}`,
              kind: 'thermal_lance',
              sourceEnemyId: enemy.id,
              x: enemy.x,
              y: enemy.y,
              dirX,
              dirY,
              z: enemy.z,
              radius: 66,
              damage: Math.max(4, Math.round(enemy.attack * 0.95)),
              knockbackMultiplier: 1.0,
              phase: 'telegraph',
              timerMs: 520,
              durationMs: 520,
              hitPlayer: false,
            });
            enemy.ordnanceCooldownMs = 2400;
            enemy.facing = resolveCardinalFacing(dirX, dirY, enemy.facing);
            enemy.aiState = 'recover';
            enemy.stateTimerMs = 540;
            enemy.vx = 0;
            enemy.vy = 0;
            break;
          }
          if (ordKind === 'repulsor_mine' && distToPlayer >= 36 && distToPlayer <= 118) {
            const norm = distToPlayer || 1;
            const dropX = enemy.x + (toPlayerX / norm) * Math.min(distToPlayer, 68);
            const dropY = enemy.y + (toPlayerY / norm) * Math.min(distToPlayer, 68);
            ordnanceEffects.push({
              id: `ord_${nextOrdnanceId++}`,
              kind: 'repulsor_mine',
              sourceEnemyId: enemy.id,
              x: dropX,
              y: dropY,
              dirX: toPlayerX / norm,
              dirY: toPlayerY / norm,
              z: enemy.z,
              radius: 38,
              damage: Math.max(3, Math.round(enemy.attack * 0.7)),
              knockbackMultiplier: 1.65,
              phase: 'telegraph',
              timerMs: 650,
              durationMs: 650,
              hitPlayer: false,
            });
            enemy.ordnanceCooldownMs = 2900;
            enemy.aiState = 'recover';
            enemy.stateTimerMs = 380;
            enemy.vx = 0;
            enemy.vy = 0;
            break;
          }
          if (ordKind === 'concussion_thumper' && distToPlayer <= 72) {
            const norm = distToPlayer || 1;
            ordnanceEffects.push({
              id: `ord_${nextOrdnanceId++}`,
              kind: 'concussion_thumper',
              sourceEnemyId: enemy.id,
              x: enemy.x,
              y: enemy.y,
              dirX: toPlayerX / norm,
              dirY: toPlayerY / norm,
              z: enemy.z,
              radius: 58,
              damage: Math.max(5, Math.round(enemy.attack * 0.85)),
              knockbackMultiplier: 1.5,
              phase: 'telegraph',
              timerMs: 580,
              durationMs: 580,
              hitPlayer: false,
            });
            enemy.ordnanceCooldownMs = 2600;
            enemy.aiState = 'recover';
            enemy.stateTimerMs = 560;
            enemy.vx = 0;
            enemy.vy = 0;
            break;
          }
        }

        if (distToPlayer <= COMBAT_CONFIG.enemyAttackRangePx) {
          enemy.aiState = 'telegraph';
          enemy.stateTimerMs = enemy.isMainBoss
            ? Math.round(COMBAT_CONFIG.enemyTelegraphMs * 0.8)
            : COMBAT_CONFIG.enemyTelegraphMs;
          const norm = distToPlayer || 1;
          enemy.lungeDirX = toPlayerX / norm;
          enemy.lungeDirY = toPlayerY / norm;
          enemy.facing = resolveCardinalFacing(enemy.lungeDirX, enemy.lungeDirY, enemy.facing);
          enemy.vx = 0;
          enemy.vy = 0;
          break;
        }

        const norm = distToPlayer || 1;
        const dirX = toPlayerX / norm;
        const dirY = toPlayerY / norm;
        enemy.vx = dirX * enemy.speed;
        enemy.vy = dirY * enemy.speed;
        enemy.facing = resolveCardinalFacing(dirX, dirY, enemy.facing);

        moveEnemy(enemy.vx * dt, enemy.vy * dt);
        break;
      }

      case 'telegraph': {
        enemy.stateTimerMs -= dtMs;
        if (sameLayer && distToPlayer > 1) {
          enemy.lungeDirX = toPlayerX / distToPlayer;
          enemy.lungeDirY = toPlayerY / distToPlayer;
          enemy.facing = resolveCardinalFacing(enemy.lungeDirX, enemy.lungeDirY, enemy.facing);
        }
        if (enemy.stateTimerMs <= 0) {
          enemy.aiState = 'lunge';
          enemy.stateTimerMs = enemy.isMainBoss
            ? Math.round(COMBAT_CONFIG.enemyLungeMs * 1.2)
            : COMBAT_CONFIG.enemyLungeMs;
        }
        break;
      }

      case 'lunge': {
        enemy.stateTimerMs -= dtMs;
        const lungeMult = enemy.isMainBoss ? 1.18 : 1;
        enemy.vx = enemy.lungeDirX * COMBAT_CONFIG.enemyLungeSpeed * lungeMult;
        enemy.vy = enemy.lungeDirY * COMBAT_CONFIG.enemyLungeSpeed * lungeMult;
        moveEnemy(enemy.vx * dt, enemy.vy * dt);

        if (enemy.stateTimerMs <= 0) {
          enemy.aiState = 'recover';
          enemy.stateTimerMs = enemy.isMainBoss
            ? Math.round(COMBAT_CONFIG.enemyRecoverMs * 0.72)
            : COMBAT_CONFIG.enemyRecoverMs;
          enemy.vx = 0;
          enemy.vy = 0;
        }
        break;
      }

      case 'recover': {
        enemy.stateTimerMs -= dtMs;
        if (enemy.stateTimerMs <= 0) {
          enemy.aiState = sameLayer ? 'chase' : 'patrol';
        }
        break;
      }
    }

    // Contact damage against player (STRICTLY same z layer, not mid-hop, not in i-frames)
    if (sameLayer && player.iFramesMs <= 0 && playerState.stats.hp > 0) {
      const contactDist = Math.hypot(player.x - enemy.x, player.y - enemy.y);
      if (contactDist < player.radius + enemy.radius - 1) {
        const damage = Math.max(1, enemy.attack - getEffectiveDefense(playerState));
        playerState.stats.hp = Math.max(0, playerState.stats.hp - damage);
        player.iFramesMs = COMBAT_CONFIG.playerIFramesMs;
        player.hitStunMs = COMBAT_CONFIG.playerHitStunMs;

        const norm = contactDist || 1;
        player.knockbackVx = ((player.x - enemy.x) / norm) * COMBAT_CONFIG.playerKnockbackSpeed;
        player.knockbackVy = ((player.y - enemy.y) / norm) * COMBAT_CONFIG.playerKnockbackSpeed;

        callbacks.onPlayerDamaged(damage, resolveEnemyDamageKind(enemy), enemy);
      }
    }
  }
}

function pickNextPatrolTarget(enemy: EnemyEntity): void {
  const angle = Math.random() * Math.PI * 2;
  const dist = Math.random() * enemy.patrolRadiusPx;
  enemy.patrolTargetX = enemy.spawnX + Math.cos(angle) * dist;
  enemy.patrolTargetY = enemy.spawnY + Math.sin(angle) * dist;
}
