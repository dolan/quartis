export const APP_VERSION = '0.9.2';
export const TILE_SIZE = 32;
export const FIXED_FPS = 60;
export const FIXED_DT = 1 / FIXED_FPS;
export const MAX_FRAME_DT = 0.1; // Prevent spiral of death on tab backgrounding

export const ELEVATION_PIXEL_OFFSET = 14; // Visual vertical lift per z-level in 2.5D perspective

export const COMBAT_CONFIG = {
  playerIFramesMs: 600,
  playerHitStunMs: 180,
  playerKnockbackSpeed: 210,

  meleeWindupMs: 45,
  meleeActiveMs: 125,
  meleeRecoveryMs: 110,
  meleeRangePx: 30,
  meleeArcHalfAngleRad: Math.PI * 0.42,

  // Inductive Spin Cleave (hold Attack with a melee blade to charge, release to spin 360°)
  spinChargeDurationMs: 650,
  spinActiveMs: 260,
  spinRecoveryMs: 140,
  spinCooldownMs: 1800,
  spinRangePx: 50,
  spinDamageMultiplier: 2.0,
  spinKnockbackMultiplier: 1.45,
  spinChargeMoveSpeedFactor: 0.65,

  // Magnetic Grapple-Reel (replaces boomerang: scoops drops, trips switches, yanks light foes, reels across gaps)
  grappleSpeed: 360,
  grappleReturnSpeed: 420,
  grappleMaxDistance: 168,
  grappleCooldownMs: 200,
  grappleDamageMultiplier: 0.65,
  grapplePullSpeed: 235,
  grappleReelPlayerSpeed: 340,
  pitFallDurationSec: 0.38,
  pitFallDamageRatio: 0.2,
  pitFallMinDamage: 4,
  pitFallRecoveryIFramesMs: 900,

  particleBeamSpeed: 420,
  particleBeamMaxDistance: 224,
  particleBeamCooldownMs: 240,
  particleBeamDefaultNaniteCost: 8,

  railgunSpeed: 640,
  railgunMaxDistance: 320,
  railgunCooldownMs: 420,
  railgunDefaultChargeCost: 25,

  enemyAggroRangePx: 148,
  enemyAttackRangePx: 54,
  enemyTelegraphMs: 380,
  enemyLungeMs: 220,
  enemyRecoverMs: 520,
  enemyLungeSpeed: 215,
  enemyHitFlashMs: 130,
  enemyHitStunMs: 170,
  enemyKnockbackSpeed: 200,
};

export interface DropTableConfig {
  goldChance: number;
  goldMin: number;
  goldMax: number;
  meteorChance: number;
  astralOrbChance: number;
}

/**
 * World-wide drop table: Meteors are scarce (3%) and Astral Orbs almost never drop randomly (0.2%).
 * Players earn Orbs from chests, NPC kill-bounty quests, or synthesizing 5 Meteors at an Orb Factory.
 */
export const DEFAULT_DROP_TABLE: DropTableConfig = {
  goldChance: 0.85,
  goldMin: 6,
  goldMax: 16,
  meteorChance: 0.03,
  astralOrbChance: 0.002,
};

/**
 * The Bolide Scar ([A0] Northwest Impact Basin): very tough Apex mobs with a high Meteor drop rate (42%).
 */
export const BOLIDE_SCAR_DROP_TABLE: DropTableConfig = {
  goldChance: 0.95,
  goldMin: 18,
  goldMax: 36,
  meteorChance: 0.42,
  astralOrbChance: 0.02,
};

/**
 * High-probability test hook for validating Meteor & Astral Orb drops during playtesting.
 */
export const BOOSTED_DROP_TABLE: DropTableConfig = {
  goldChance: 1.0,
  goldMin: 10,
  goldMax: 24,
  meteorChance: 0.55,
  astralOrbChance: 0.45,
};
