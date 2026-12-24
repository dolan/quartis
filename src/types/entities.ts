import type {
  BountyQuestDef,
  Direction,
  Elevation,
  EnemySpawn,
  NpcInteractionMode,
  NpcRole,
  ReadableKind,
} from './world.ts';
import type { EquipmentItem } from './state.ts';

export interface HopState {
  active: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  fromZ: Elevation;
  toZ: Elevation;
  elapsed: number;
  duration: number;
  visualHeightPx: number;
}

export type AttackKind = 'slash' | 'spin';

export interface AttackState {
  active: boolean;
  kind: AttackKind;
  phase: 'idle' | 'windup' | 'active' | 'recovery';
  timerMs: number;
  facing: Direction;
  hitEnemyIds: Set<string>;
}

export interface GrappleReelState {
  active: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  anchorX: number;
  anchorY: number;
  z: Elevation;
}

export interface PitFallState {
  active: boolean;
  elapsed: number;
  duration: number;
  fallX: number;
  fallY: number;
  z: Elevation;
  respawnX: number;
  respawnY: number;
  respawnZ: Elevation;
}

export interface PlayerEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: Elevation;
  facing: Direction;
  radius: number;
  hop: HopState;
  attack: AttackState;
  iFramesMs: number;
  hitStunMs: number;
  knockbackVx: number;
  knockbackVy: number;
  grappleCooldownMs: number;
  grappleReel?: GrappleReelState | null;
  pitFall?: PitFallState | null;
  safeAnchor?: { x: number; y: number; z: Elevation };
  beamCooldownMs: number;
  railgunCooldownMs: number;
  spinChargeMs: number;
  spinCooldownMs: number;
  animTime: number;
  moving: boolean;
}

export type EnemyAIState = 'patrol' | 'chase' | 'telegraph' | 'lunge' | 'recover';

export type EnemyOrdnanceKind = 'thermal_lance' | 'repulsor_mine' | 'concussion_thumper';

export interface EnemyOrdnanceEffect {
  id: string;
  kind: EnemyOrdnanceKind;
  sourceEnemyId: string;
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  z: Elevation;
  radius: number;
  damage: number;
  knockbackMultiplier: number;
  phase: 'telegraph' | 'active';
  timerMs: number;
  durationMs: number;
  hitPlayer: boolean;
}

export interface EnemyEntity {
  id: string;
  name: string;
  archetype: NonNullable<EnemySpawn['archetype']>;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: Elevation;
  facing: Direction;
  radius: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  xpReward: number;
  speed: number;
  spawnX: number;
  spawnY: number;
  patrolRadiusPx: number;
  patrolTargetX: number;
  patrolTargetY: number;
  patrolWaitMs: number;
  aiState: EnemyAIState;
  stateTimerMs: number;
  lungeDirX: number;
  lungeDirY: number;
  hitFlashMs: number;
  hitStunMs: number;
  knockbackVx: number;
  knockbackVy: number;
  ordnanceCooldownMs?: number;
  hop: HopState;
  animTime: number;
  isMiniBoss?: boolean;
  isMainBoss?: boolean;
  isFlying?: boolean;
  weaponDrop?: EquipmentItem;
  /** If non-empty, only attacks made with one of these weapon IDs can damage this enemy. */
  vulnerableWeaponIds?: string[];
  /** Diegetic hint shown when attacks bounce off this enemy's armor/shielding. */
  immunityHint?: string;
  /** Artifact name awarded when this mini-boss is defeated. */
  miniBossArtifact?: string;
}

export interface NpcEntity {
  id: string;
  name: string;
  role: NpcRole;
  interactionMode: NpcInteractionMode;
  x: number;
  y: number;
  z: Elevation;
  facing: Direction;
  radius: number;
  hop: HopState;
  spawnX: number;
  spawnY: number;
  patrolRadiusPx: number;
  patrolTargetX: number;
  patrolTargetY: number;
  patrolWaitMs: number;
  speed: number;
  moving: boolean;
  animTime: number;
  villageId?: 'locksmouth' | 'weirs_edge' | 'cinderstep' | 'karstwatch';
  dialogue: string;
  flagId?: string;
  dockId?: 'west' | 'east' | 'south' | 'south_west';
  railSegmentId?: 'rail_seg_1' | 'rail_seg_2' | 'rail_seg_3';
  bountyQuest?: BountyQuestDef;
}

export interface ReadableEntity {
  id: string;
  loreId: string;
  kind: ReadableKind;
  x: number;
  y: number;
  z: Elevation;
  storesInInventory: boolean;
}

export interface ModalDialogState {
  speaker: string;
  roleLabel: string;
  pages: string[];
  pageIndex: number;
  accentColor: string;
  openAgeMs: number;
  archivedBanner?: string;
}

export interface RealtimeMarqueeState {
  id: string;
  speaker: string;
  text: string;
  accentColor: string;
  ageMs: number;
  lifetimeMs: number;
}

export interface ProjectileEntity {
  id: string;
  kind: 'grapple_hook' | 'particle_beam' | 'railgun_slug';
  owner: 'player';
  sourceWeaponId?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: Elevation;
  radius: number;
  damage: number;
  distanceTraveled: number;
  maxDistance: number;
  returning: boolean;
  crossedGap?: boolean;
  spinAngle: number;
  hitEnemyIds: Set<string>;
  alive: boolean;
}

export type DropKind = 'gold' | 'meteor' | 'astralOrb' | 'dungeonKey' | 'salvage' | 'equipment';

export interface DropEntity {
  id: string;
  kind: DropKind;
  x: number;
  y: number;
  z: Elevation;
  amount: number;
  dungeonId?: string;
  salvageId?: string;
  equipmentItem?: EquipmentItem;
  label?: string;
  spawnAnimMs: number;
  bobPhase: number;
  collected: boolean;
}

export interface ChestEntity {
  id: string;
  x: number;
  y: number;
  z: Elevation;
  opened: boolean;
  reward:
    | { kind: 'equipment'; item: EquipmentItem }
    | { kind: 'astralOrb'; amount: number }
    | { kind: 'meteor'; amount: number }
    | { kind: 'salvage'; salvageId: string; name: string; amount: number };
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  z: Elevation;
  text: string;
  color: string;
  ageMs: number;
  lifetimeMs: number;
}

export interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  accentColor: string;
  ageMs: number;
  lifetimeMs: number;
}

export interface DungeonTitleBannerState {
  id: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  accentColor: string;
  ageMs: number;
  fadeInMs: number;
  holdMs: number;
  fadeOutMs: number;
}
