import {
  BOLIDE_SCAR_DROP_TABLE,
  BOOSTED_DROP_TABLE,
  COMBAT_CONFIG,
  DEFAULT_DROP_TABLE,
  FIXED_DT,
  MAX_FRAME_DT,
  TILE_SIZE,
  type DropTableConfig,
} from '../config/game.ts';
import { INPUT_CONFIG } from '../config/input.ts';
import { getRecipesForVillage } from '../config/recipes.ts';
import {
  getAreaMobLevel,
  getKitchenMenuForArea,
  getRailgunRechargeCost,
  getRefuelStayCost,
} from '../config/shops.ts';
import {
  getAvailableFerryDestinations,
  getFerryDockById,
  type FerryDockId,
} from '../config/ferry.ts';
import type { ShopOpenPayload } from '../ui/ShopModal.ts';
import type { TransitPayload } from '../ui/TransitOverlay.ts';
import { getLocalizedLore, t } from '../i18n/i18n.ts';
import { MusicManager } from '../audio/MusicManager.ts';
import { resolveFootstepSurfaceForMap, SfxManager } from '../audio/SfxManager.ts';
import { InputManager } from '../input/InputManager.ts';
import { Camera } from '../render/Camera.ts';
import {
  createDungeonTitleBanner,
  formatInteractPrompt,
  HudRenderer,
  type SafeAreaInsets,
} from '../render/Hud.ts';
import { Renderer } from '../render/Renderer.ts';
import { preloadSpriteAssets } from '../render/SpriteAssets.ts';
import {
  fireParticleBeam,
  fireRailgun,
  launchGrappleReel,
  startMeleeAttack,
  updateEnemies,
  updateEnemyOrdnance,
  updatePlayerAttack,
  updateProjectiles,
  updateSpinCharge,
  type CombatCallbacks,
} from '../systems/Combat.ts';
import { updateHazardsOnPlayer } from '../systems/Hazards.ts';
import {
  createIdleHop,
  moveEntityWithCollision,
  resolveCardinalFacing,
  startLedgeHop,
  updateLedgeHop,
} from '../systems/Physics.ts';
import {
  addDungeonKey,
  addOwnedEquipment,
  addSalvage,
  archiveReadableLore,
  awardDungeonArtifact,
  awardXp,
  buyFoodItem,
  canPrintRecipe,
  createInitialDungeonState,
  createInitialPlayerState,
  eatBestFoodInBattle,
  eatFoodItem,
  ensureDungeonProgress,
  equipItem,
  getEffectiveAttack,
  getEffectiveDefense,
  getTotalFoodCount,
  payForRailgunRecharge,
  payForRefuelStay,
  recordEnemyKill,
  restInHomeBed,
  rollEnemyDrops,
  selectOwnedWeapon,
  synthesizeAstralOrb,
  toggleDungeonSwitch,
  triggerDungeonSwitch,
  tryClaimBountyQuest,
  tryPrintRecipe,
  tryUnlockDoor,
  tryWorldRepair,
  type BuyFoodResult,
  type EatFoodResult,
  type RailgunRechargeResult,
  type RefuelStayResult,
} from '../systems/Progression.ts';
import { ExplorationTracker } from '../systems/Exploration.ts';
import {
  deleteSaveSlot,
  DUNGEON_MAP_IDS,
  listSaveSlotSummaries,
  readSaveSlot,
  resolveRestoreLocation,
  writeSaveSlot,
  type SaveSlotSummary,
} from '../systems/SaveSystem.ts';
import type {
  ChestEntity,
  DropEntity,
  DungeonTitleBannerState,
  EnemyEntity,
  EnemyOrdnanceEffect,
  FloatingText,
  ModalDialogState,
  NpcEntity,
  PlayerEntity,
  ProjectileEntity,
  ReadableEntity,
  RealtimeMarqueeState,
  ToastMessage,
} from '../types/entities.ts';
import type { InputState } from '../types/input.ts';
import type { DungeonLocalState, PlayerState } from '../types/state.ts';
import type { Direction, Elevation } from '../types/world.ts';
import { TileMap } from '../world/TileMap.ts';
import { getSectorAt, getSectorById } from '../world/overworld/OverworldAtlas.ts';
import { SECTOR_H, SECTOR_W } from '../world/overworld/sectorBuilder.ts';
import { createMapById, DEFAULT_START_MAP_ID } from '../world/WorldRegistry.ts';

let nextUiId = 1;

const NPC_TOUCH_RADIUS_PX = 16;
const NPC_RELEASE_RADIUS_PX = 26;
const NPC_AUTO_TALK_COOLDOWN_MS = 8000;
const MODAL_DISMISS_GUARD_MS = 240;
const OVERWORLD_REVEAL_RADIUS_TILES = 9;
const DUNGEON_REVEAL_RADIUS_TILES = 7;

const BOSS_PRIZES: Record<string, { dungeonId: string; artifact: string }> = {
  str_e8: { dungeonId: 'stratoa', artifact: 'Annealed Busbar Core' },
  aq_e6: { dungeonId: 'aquatis', artifact: 'Hostage Rig Transponder' },
  mag_e5: { dungeonId: 'magmasa', artifact: 'Plume Annealing Stabilizer' },
  q_e6: { dungeonId: 'quartis_depths', artifact: 'High-Purity Quartis Prism' },
  dd_boss_warlord: { dungeonId: 'dead_drop', artifact: 'Lattice Astrometry Key' },
};

function resolveNpcInteractionMode(role: NpcEntity['role'], explicit?: 'modal' | 'realtime'): 'modal' | 'realtime' {
  if (explicit) return explicit;
  // Field kitchens & refuel stations open interactive shop/stay modals
  if (role === 'field_kitchen' || role === 'fuel_vendor') {
    return 'modal';
  }
  return 'modal';
}

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly input: InputManager;
  private readonly music = new MusicManager();
  private readonly sfx = new SfxManager();
  private readonly camera = new Camera();
  private readonly renderer = new Renderer();
  private readonly hud = new HudRenderer();

  private map!: TileMap;
  private currentMapId = DEFAULT_START_MAP_ID;
  private player!: PlayerEntity;
  private playerState!: PlayerState;
  private dungeonState!: DungeonLocalState;
  private enemies: EnemyEntity[] = [];
  private npcs: NpcEntity[] = [];
  private readables: ReadableEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private enemyOrdnance: EnemyOrdnanceEffect[] = [];
  private drops: DropEntity[] = [];
  private chests: ChestEntity[] = [];
  private floatingTexts: FloatingText[] = [];
  private toasts: ToastMessage[] = [];
  private dungeonTitleBanner: DungeonTitleBannerState | null = null;
  private activeModal: ModalDialogState | null = null;
  private modalActionRequested: 'none' | 'next' | 'prev' | 'close' = 'none';
  private activeMarquee: RealtimeMarqueeState | null = null;

  // Persistent per-run pickup tracking across map transitions
  private readonly openedChestIds = new Set<string>();
  private readonly collectedKeyIds = new Set<string>();
  private readonly collectedSalvageIds = new Set<string>();
  private readonly exploration = new ExplorationTracker();

  private dropTable: DropTableConfig = DEFAULT_DROP_TABLE;
  private rareDropBoosted = false;
  private titleScreenOpen = false;
  private sessionStarted = false;
  private pauseScreenOpen = false;
  private shopScreenOpen = false;
  private ferryScreenOpen = false;
  private victoryScreenOpen = false;
  private miniBossEngaged = false;
  private bossMusicActive = false;
  private ambientSpawnTimerMs = 0;
  private nextAmbientEnemyId = 1;
  private lowNaniteToastCooldownMs = 0;
  private deflectToastCooldownMs = 0;
  private lockedDoorToastCooldownMs = 0;
  private spinReadyPlayed = false;
  private latchedNpcId: string | null = null;
  private latchedReadableId: string | null = null;
  private latchedSwitchKey: string | null = null;
  private readonly npcAutoTalkCooldowns = new Map<string, number>();
  private portalCooldownMs = 0;
  private spallationBlindAlpha = 0;
  private onMapChangeCallback: ((mapId: string) => void) | null = null;
  private onOpenShopCallback: ((payload: ShopOpenPayload) => void) | null = null;
  private onOpenFerryCallback: ((fromDockId: FerryDockId) => void) | null = null;
  private onTransitAnimationCallback: ((payload: TransitPayload, onComplete: () => void) => void) | null = null;
  private onVictoryCallback: (() => void) | null = null;
  private onGamepadUiInputCallback: ((input: InputState) => void) | null = null;
  private onGamepadStatusCallback: ((name: string | null) => void) | null = null;
  private onInteractPromptChangeCallback: ((prompt: string | null, compact: boolean) => void) | null = null;
  private lastEmittedInteractPrompt: string | null = null;
  private lastEmittedCompact = false;

  private rafId: number | null = null;
  private lastFrameTimeMs = 0;
  private accumulatorSec = 0;
  private elapsedSec = 0;
  private uiElapsedSec = 0;
  private fps = 60;
  private fpsFrames = 0;
  private fpsSampleMs = 0;

  private viewportCssWidth = 800;
  private viewportCssHeight = 600;
  private compactMode = false;
  private safeInsets: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  private readonly onResizeBound: () => void;
  private readonly onModalKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onModalPointerDownBound: (e: PointerEvent) => void;

  constructor(canvas: HTMLCanvasElement, initialMapId: string = DEFAULT_START_MAP_ID) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D rendering context');
    }
    this.ctx = ctx;
    preloadSpriteAssets();
    this.input = new InputManager(canvas, INPUT_CONFIG);
    this.input.onGamepadStatus((name) => {
      if (name) {
        this.pushToast('Controller Connected', name, '#38bdf8', 3200);
      } else {
        this.pushToast('Controller Disconnected', 'Switched to keyboard / touch controls', '#94a3b8', 2400);
      }
      this.onGamepadStatusCallback?.(name);
    });
    this.onResizeBound = this.handleResize.bind(this);
    this.onModalKeyDownBound = this.handleModalKeyDown.bind(this);
    this.onModalPointerDownBound = this.handleModalPointerDown.bind(this);

    this.resetWorld('male', initialMapId);
    this.handleResize();
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onModalKeyDownBound);
    canvas.addEventListener('pointerdown', this.onModalPointerDownBound);
  }

  onMapChange(cb: (mapId: string) => void): void {
    this.onMapChangeCallback = cb;
  }

  onOpenShop(cb: (payload: ShopOpenPayload) => void): void {
    this.onOpenShopCallback = cb;
  }

  onOpenFerry(cb: (fromDockId: FerryDockId) => void): void {
    this.onOpenFerryCallback = cb;
  }

  onTransitAnimation(cb: (payload: TransitPayload, onComplete: () => void) => void): void {
    this.onTransitAnimationCallback = cb;
  }

  onVictory(cb: () => void): void {
    this.onVictoryCallback = cb;
  }

  setVictoryScreenOpen(open: boolean): void {
    this.victoryScreenOpen = open;
    if (open) {
      this.sfx.setFootstepLoop(null);
      this.music.playTrack('title');
    } else if (this.map) {
      this.music.playForMap(this.map.data.id, this.map.data.theme);
    }
  }

  onGamepadUiInput(cb: (input: InputState) => void): void {
    this.onGamepadUiInputCallback = cb;
  }

  onGamepadStatus(cb: (name: string | null) => void): void {
    this.onGamepadStatusCallback = cb;
  }

  onInteractPromptChange(cb: (prompt: string | null, compact: boolean) => void): void {
    this.onInteractPromptChangeCallback = cb;
  }

  triggerInteract(): void {
    this.input.triggerInteract();
  }

  getConnectedGamepadName(): string | null {
    return this.input.getConnectedGamepadName();
  }

  isWebUsbAvailable(): boolean {
    return this.input.isWebUsbAvailable();
  }

  async connectXbox360Usb(): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
    const res = await this.input.connectXbox360Usb();
    if (!res.ok) {
      this.pushToast('Xbox 360 USB', res.error, '#f87171', 3400);
    }
    return res;
  }

  setShopScreenOpen(open: boolean): void {
    this.shopScreenOpen = open;
    if (open) {
      this.player.spinChargeMs = 0;
      this.spinReadyPlayed = false;
      this.sfx.setFootstepLoop(null);
    }
  }

  setFerryScreenOpen(open: boolean): void {
    this.ferryScreenOpen = open;
    if (open) {
      this.player.spinChargeMs = 0;
      this.spinReadyPlayed = false;
      this.sfx.setFootstepLoop(null);
    }
  }

  travelToFerryDock(destDockId: FerryDockId): void {
    const dest = getFerryDockById(destDockId);
    const arrive = () => {
      this.sfx.play('portal_transition');
      this.loadMap(dest.mapId, {
        tileX: dest.landingTileX,
        tileY: dest.landingTileY,
        z: 0,
        facing: dest.landingFacing,
      });
      this.pushToast(
        `River Ferry — ${dest.name}`,
        `Landed at [${dest.coord}] (${dest.bank === 'west' ? 'West' : 'East'} Bank).`,
        '#38bdf8',
        2800,
      );
    };

    if (this.onTransitAnimationCallback) {
      this.setFerryScreenOpen(true);
      this.onTransitAnimationCallback(
        {
          kind: 'boat',
          title: `Sailing to ${dest.name}`,
          routeLabel: `Destination: [${dest.coord}] • ${dest.bank === 'west' ? 'West Bank' : 'East Bank'}`,
          direction: dest.bank === 'east' ? 'east' : 'west',
        },
        () => {
          this.setFerryScreenOpen(false);
          arrive();
        },
      );
    } else {
      arrive();
    }
  }

  getCarriedFoodCount(): number {
    return getTotalFoodCount(this.playerState);
  }

  purchaseFoodItem(foodId: string): BuyFoodResult {
    const res = buyFoodItem(this.playerState, foodId, 1);
    if (res.ok) {
      this.sfx.play('shop_buy_refuel');
      this.spawnFloatingText(
        this.player.x,
        this.player.y,
        this.player.z,
        `-${res.cost} G • ${res.item.name}`,
        '#4ade80',
      );
    }
    return res;
  }

  purchaseRefuelStay(cost: number): RefuelStayResult {
    const res = payForRefuelStay(this.playerState, cost);
    if (res.ok) {
      this.sfx.play('shop_buy_refuel');
      if (res.hpRestored > 0) {
        this.sfx.play('heal_life');
      }
      this.spawnFloatingText(
        this.player.x,
        this.player.y,
        this.player.z,
        `RESTED! -${res.cost} G`,
        '#2dd4bf',
      );
    }
    return res;
  }

  purchaseRailgunRecharge(cost: number): RailgunRechargeResult {
    const res = payForRailgunRecharge(this.playerState, cost);
    if (res.ok) {
      this.sfx.play('shop_buy_refuel');
      this.sfx.play('lattice_relay_ping');
      this.spawnFloatingText(
        this.player.x,
        this.player.y,
        this.player.z,
        `RAILGUN 100%! -${res.cost} G`,
        '#fb923c',
      );
    }
    return res;
  }

  eatFoodFromInventory(foodId: string): EatFoodResult {
    const res = eatFoodItem(this.playerState, foodId);
    if (res.ok) {
      this.sfx.play('heal_life');
      this.spawnFloatingText(
        this.player.x,
        this.player.y,
        this.player.z,
        `+${res.healedAmount} HP`,
        '#4ade80',
      );
    }
    return res;
  }

  quickEatBestFood(): EatFoodResult {
    const res = eatBestFoodInBattle(this.playerState);
    if (res.ok) {
      this.sfx.play('heal_life');
      this.spawnFloatingText(
        this.player.x,
        this.player.y,
        this.player.z,
        `+${res.healedAmount} HP (${res.item.name})`,
        '#4ade80',
      );
    } else if (res.reason === 'full_hp') {
      this.spawnFloatingText(this.player.x, this.player.y, this.player.z, 'HP FULL', '#94a3b8');
    } else if (res.reason === 'not_owned') {
      this.pushToast('No Rations Carried', 'Buy food at any settlement Field Kitchen', '#fbbf24', 2400);
    }
    return res;
  }

  getCurrentMapId(): string {
    return this.currentMapId;
  }

  start(): void {
    if (this.rafId !== null) return;
    this.lastFrameTimeMs = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onModalKeyDownBound);
    this.canvas.removeEventListener('pointerdown', this.onModalPointerDownBound);
    this.input.destroy();
    this.music.destroy();
    this.sfx.destroy();
  }

  toggleMusicMute(): boolean {
    return this.music.toggleMute();
  }

  isMusicMuted(): boolean {
    return this.music.isMuted();
  }

  getMusicVolume(): number {
    return this.music.getVolume();
  }

  setMusicVolume(vol: number): void {
    this.music.setVolume(vol);
  }

  toggleSfxMute(): boolean {
    const muted = this.sfx.toggleMute();
    if (!muted) {
      this.sfx.play('weapon_switch');
    }
    return muted;
  }

  isSfxMuted(): boolean {
    return this.sfx.isMuted();
  }

  getSfxVolume(): number {
    return this.sfx.getVolume();
  }

  setSfxVolume(vol: number): void {
    this.sfx.setVolume(vol);
  }

  playSfxPreview(): void {
    this.sfx.play('pickup_common');
  }

  hasActiveSession(): boolean {
    return this.sessionStarted;
  }

  setTitleScreenOpen(open: boolean): void {
    this.titleScreenOpen = open;
    if (open) {
      this.player.spinChargeMs = 0;
      this.spinReadyPlayed = false;
      this.sfx.setFootstepLoop(null);
      this.music.playTrack('title');
    } else {
      this.sessionStarted = true;
      if (this.bossMusicActive) {
        this.music.playTrack('boss_fight');
      } else {
        this.music.playForMap(this.map.data.id, this.map.data.theme);
      }
    }
  }

  startNewGame(avatar: 'male' | 'female' = this.playerState?.avatar ?? 'male'): void {
    this.sessionStarted = true;
    this.resetWorld(avatar, DEFAULT_START_MAP_ID);
  }

  resetWorld(
    avatar: 'male' | 'female' = this.playerState?.avatar ?? 'male',
    mapId: string = DEFAULT_START_MAP_ID,
  ): void {
    this.playerState = createInitialPlayerState(avatar);
    this.dungeonState = createInitialDungeonState(mapId);
    this.openedChestIds.clear();
    this.collectedKeyIds.clear();
    this.collectedSalvageIds.clear();
    this.exploration.reset();
    this.toasts = [];
    this.loadMap(mapId);
  }

  /**
   * Loads a map while preserving PlayerState, DungeonLocalState, opened chests,
   * and collected keys/salvage across region transitions.
   */
  loadMap(
    mapId: string,
    spawnOverride?: { tileX: number; tileY: number; z: Elevation; facing: Direction },
  ): void {
    const mapDef = createMapById(mapId);
    this.currentMapId = mapDef.id;
    this.map = new TileMap(mapDef);
    ensureDungeonProgress(this.dungeonState, mapDef.dungeonId);

    const sp = spawnOverride ?? mapDef.playerSpawn;
    const spawnPos = this.map.tileCenter(sp.tileX, sp.tileY);

    this.player = {
      x: spawnPos.x,
      y: spawnPos.y,
      vx: 0,
      vy: 0,
      z: sp.z,
      facing: sp.facing,
      radius: 9,
      hop: createIdleHop(),
      attack: {
        active: false,
        kind: 'slash',
        phase: 'idle',
        timerMs: 0,
        facing: sp.facing,
        hitEnemyIds: new Set<string>(),
      },
      iFramesMs: 350,
      hitStunMs: 0,
      knockbackVx: 0,
      knockbackVy: 0,
      grappleCooldownMs: 0,
      grappleReel: null,
      pitFall: null,
      safeAnchor: { x: spawnPos.x, y: spawnPos.y, z: sp.z },
      beamCooldownMs: 0,
      railgunCooldownMs: 0,
      spinChargeMs: 0,
      spinCooldownMs: 0,
      animTime: 0,
      moving: false,
    };

    const currentDungeonProg = this.dungeonState[mapDef.dungeonId];

    this.enemies = mapDef.enemySpawns
      // Keep defeated mini-bosses and main bosses permanently cleared when re-entering or reloading
      .filter((es) => {
        if (es.isMiniBoss && currentDungeonProg?.miniBossDefeated) return false;
        if (BOSS_PRIZES[es.id] && currentDungeonProg?.mainBossDefeated) return false;
        return true;
      })
      .map((es) => {
        const pos = this.map.tileCenter(es.tileX, es.tileY);
        const maxHp = es.hp ?? 20;
        return {
          id: es.id,
          name: es.name ?? 'Shard Stalker',
          archetype: es.archetype ?? 'stalker',
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          z: es.z,
          facing: 'down',
          radius: es.isMiniBoss ? 12 : 10,
          hp: maxHp,
          maxHp,
          attack: es.attack ?? 6,
          defense: es.defense ?? 1,
          xpReward: es.xpReward ?? 18,
          speed: es.speed ?? 62,
          spawnX: pos.x,
          spawnY: pos.y,
          patrolRadiusPx: es.patrolRadiusPx ?? 48,
          patrolTargetX: pos.x,
          patrolTargetY: pos.y,
          patrolWaitMs: 300,
          aiState: 'patrol',
          stateTimerMs: 0,
          lungeDirX: 0,
          lungeDirY: 0,
          hitFlashMs: 0,
          hitStunMs: 0,
          knockbackVx: 0,
          knockbackVy: 0,
          ordnanceCooldownMs: 1100 + Math.round(Math.random() * 900),
          hop: createIdleHop(),
          animTime: Math.random() * 4,
          isMiniBoss: es.isMiniBoss,
          isMainBoss: es.isMainBoss,
          isFlying: es.isFlying,
          weaponDrop: es.weaponDrop,
          vulnerableWeaponIds: es.vulnerableWeaponIds,
          immunityHint: es.immunityHint,
          miniBossArtifact: es.miniBossArtifact,
        };
      });

    this.npcs = (mapDef.npcs ?? []).map((ns) => {
      const pos = this.map.tileCenter(ns.tileX, ns.tileY);
      const patrolRadiusPx = ns.patrolRadiusPx ?? 0;
      const speed = ns.speed ?? (patrolRadiusPx > 0 ? 26 : 0);
      return {
        id: ns.id,
        name: ns.name,
        role: ns.role,
        interactionMode: resolveNpcInteractionMode(ns.role, ns.interactionMode),
        x: pos.x,
        y: pos.y,
        z: ns.z,
        facing: ns.facing ?? 'down',
        radius: 9,
        hop: createIdleHop(),
        spawnX: pos.x,
        spawnY: pos.y,
        patrolRadiusPx,
        patrolTargetX: pos.x,
        patrolTargetY: pos.y,
        patrolWaitMs: 600 + Math.random() * 1400,
        speed,
        moving: false,
        animTime: Math.random() * 6,
        villageId: ns.villageId,
        dialogue: ns.dialogue,
        flagId: ns.flagId,
        dockId: ns.dockId,
        railSegmentId: ns.railSegmentId,
        bountyQuest: ns.bountyQuest,
      };
    });

    this.readables = (mapDef.readables ?? []).map((rs) => {
      const pos = this.map.tileCenter(rs.tileX, rs.tileY);
      return {
        id: rs.id,
        loreId: rs.loreId,
        kind: rs.kind,
        x: pos.x,
        y: pos.y,
        z: rs.z,
        storesInInventory: rs.storesInInventory,
      };
    });

    const keyDrops: DropEntity[] = mapDef.keySpawns
      .filter((ks) => !this.collectedKeyIds.has(ks.id))
      .map((ks) => {
        const pos = this.map.tileCenter(ks.tileX, ks.tileY);
        return {
          id: ks.id,
          kind: 'dungeonKey',
          x: pos.x,
          y: pos.y,
          z: ks.z,
          amount: 1,
          dungeonId: ks.dungeonId,
          spawnAnimMs: 0,
          bobPhase: 0,
          collected: false,
        };
      });

    const salvageDrops: DropEntity[] = (mapDef.salvageSpawns ?? [])
      .filter((ss) => !this.collectedSalvageIds.has(ss.id))
      .map((ss) => {
        const pos = this.map.tileCenter(ss.tileX, ss.tileY);
        return {
          id: ss.id,
          kind: 'salvage',
          x: pos.x,
          y: pos.y,
          z: ss.z,
          amount: ss.amount,
          salvageId: ss.salvageId,
          label: ss.name,
          spawnAnimMs: 0,
          bobPhase: Math.random() * Math.PI * 2,
          collected: false,
        };
      });

    this.drops = [...keyDrops, ...salvageDrops];

    this.chests = mapDef.chestSpawns.map((cs) => {
      const pos = this.map.tileCenter(cs.tileX, cs.tileY);
      return {
        id: cs.id,
        x: pos.x,
        y: pos.y,
        z: cs.z,
        opened: this.openedChestIds.has(cs.id),
        reward: cs.reward,
      };
    });

    this.projectiles = [];
    this.enemyOrdnance = [];
    this.floatingTexts = [];
    this.activeModal = null;
    this.activeMarquee = null;
    this.lockedDoorToastCooldownMs = 0;
    this.latchedNpcId = null;
    this.latchedReadableId = null;
    this.npcAutoTalkCooldowns.clear();
    this.portalCooldownMs = 600;
    this.spallationBlindAlpha = 0;
    this.miniBossEngaged = false;
    this.bossMusicActive = false;
    this.ambientSpawnTimerMs = 0;
    this.lowNaniteToastCooldownMs = 0;
    this.spinReadyPlayed = false;
    this.sfx.setFootstepLoop(null);

    // Register fog-of-war entry and reveal starting sightline around spawn
    this.exploration.markMapEntered(mapDef.id, mapDef.width, mapDef.height, mapDef.gridCoord);
    const revealRadius = mapDef.gridCoord
      ? OVERWORLD_REVEAL_RADIUS_TILES
      : DUNGEON_REVEAL_RADIUS_TILES;
    this.exploration.revealAround(mapDef.id, mapDef.width, mapDef.height, sp.tileX, sp.tileY, revealRadius);

    this.dungeonTitleBanner = null;
    if (DUNGEON_MAP_IDS.has(mapDef.id)) {
      this.dungeonTitleBanner = createDungeonTitleBanner(mapDef, `banner_${nextUiId++}`);
    } else {
      this.pushToast(mapDef.name, mapDef.subtitle, '#f59e0b', 3800);
    }
    if (!this.titleScreenOpen) {
      this.music.playForMap(mapDef.id, mapDef.theme);
    }
    this.onMapChangeCallback?.(mapDef.id);
  }

  setPauseScreenOpen(open: boolean): void {
    this.pauseScreenOpen = open;
    if (open) {
      this.sfx.setFootstepLoop(null);
    }
  }

  selectActiveWeapon(weaponId: string) {
    const res = selectOwnedWeapon(this.playerState, weaponId);
    if (res.ok) {
      this.sfx.play('weapon_switch');
      this.pushToast(
        `Active Weapon: ${res.item.name}`,
        res.item.weaponKind === 'particle_beam'
          ? `Particle Beam • Consumes ${res.item.naniteCost ?? 8}% nanites/shot`
          : `Melee Blade • ATK +${res.item.attackBonus}`,
        '#38bdf8',
        2600,
      );
    }
    return res;
  }

  isPauseScreenOpen(): boolean {
    return this.pauseScreenOpen;
  }

  getPauseSnapshot() {
    const { tx, ty } = this.map.worldToTile(this.player.x, this.player.y);
    return {
      mapDef: this.map.data,
      playerState: this.playerState,
      playerTileX: tx,
      playerTileY: ty,
      playerZ: this.player.z,
      dungeonState: this.dungeonState,
      exploration: this.exploration,
      drops: this.drops,
      chests: this.chests,
      npcs: this.npcs,
      uiTimeSec: this.uiElapsedSec,
    };
  }

  getSaveSlotSummaries(): Array<{ slot: number; summary: SaveSlotSummary | null }> {
    return listSaveSlotSummaries();
  }

  saveGameToSlot(slot: number): boolean {
    const result = writeSaveSlot(slot, {
      savedMapId: this.currentMapId,
      savedMapName: this.map.data.name,
      playerState: this.playerState,
      dungeonState: this.dungeonState,
      openedChestIds: this.openedChestIds,
      collectedKeyIds: this.collectedKeyIds,
      collectedSalvageIds: this.collectedSalvageIds,
      exploration: this.exploration.serialize(),
    });
    if (!result.ok) {
      this.pushToast(`Save Failed (Slot ${slot})`, result.error, '#f87171', 2600);
      return false;
    }
    this.sfx.play('save_ledger');
    this.pushToast(
      `Saved to Slot ${slot}`,
      `Respawn point: ${result.data.summary.restoreLabel}`,
      '#4ade80',
      2800,
    );
    return true;
  }

  loadGameFromSlot(slot: number): boolean {
    const data = readSaveSlot(slot);
    if (!data) {
      this.pushToast(`Slot ${slot} Empty`, 'No valid save snapshot found', '#f87171', 2200);
      return false;
    }

    this.playerState = data.playerState;
    this.dungeonState = data.dungeonState;
    this.openedChestIds.clear();
    for (const id of data.openedChestIds) this.openedChestIds.add(id);
    this.collectedKeyIds.clear();
    for (const id of data.collectedKeyIds) this.collectedKeyIds.add(id);
    this.collectedSalvageIds.clear();
    for (const id of data.collectedSalvageIds) this.collectedSalvageIds.add(id);
    this.exploration.deserialize(data.exploration);

    const restore = resolveRestoreLocation(data.summary.savedMapId);
    this.sessionStarted = true;
    this.toasts = [];
    this.activeModal = null;
    this.activeMarquee = null;
    this.loadMap(restore.mapId);
    this.sfx.play('save_ledger');
    this.pushToast(
      `Loaded Slot ${slot} (LV ${this.playerState.level})`,
      `Respawned at ${restore.label}`,
      '#38bdf8',
      3200,
    );
    return true;
  }

  clearSaveSlot(slot: number): boolean {
    const ok = deleteSaveSlot(slot);
    if (ok) {
      this.pushToast(`Cleared Save Slot ${slot}`, 'Slot is now empty', '#94a3b8', 2000);
    }
    return ok;
  }

  toggleAvatar(): 'male' | 'female' {
    const next = this.playerState.avatar === 'male' ? 'female' : 'male';
    this.playerState.avatar = next;
    this.pushToast(
      `Avatar: ${next === 'male' ? 'Male' : 'Female'}`,
      'Identical base stats across avatars',
      next === 'female' ? '#a78bfa' : '#38bdf8',
      2200,
    );
    return next;
  }

  toggleTouchDebug(): boolean {
    INPUT_CONFIG.debugOverlay = !INPUT_CONFIG.debugOverlay;
    this.pushToast(
      `Touch Debug Overlay: ${INPUT_CONFIG.debugOverlay ? 'ON' : 'OFF'}`,
      INPUT_CONFIG.debugOverlay
        ? 'Mouse & touch drags visualized (Left: D-Pad, Right: Thumb Rocker)'
        : 'Zero visual clutter mode restored',
      '#facc15',
      2600,
    );
    return INPUT_CONFIG.debugOverlay;
  }

  toggleRareDropBoost(): boolean {
    this.rareDropBoosted = !this.rareDropBoosted;
    this.dropTable = this.rareDropBoosted ? BOOSTED_DROP_TABLE : DEFAULT_DROP_TABLE;
    this.pushToast(
      `Rare Drops: ${this.rareDropBoosted ? 'TEST BOOSTED' : 'NORMAL'}`,
      this.rareDropBoosted
        ? 'Meteor 55% / Astral Orb 45% for testing'
        : 'Default low-probability Meteor & Astral Orb rates',
      '#c084fc',
      2600,
    );
    return this.rareDropBoosted;
  }

  getAvatar(): 'male' | 'female' {
    return this.playerState.avatar;
  }

  isTouchDebugEnabled(): boolean {
    return INPUT_CONFIG.debugOverlay;
  }

  isRareDropBoosted(): boolean {
    return this.rareDropBoosted;
  }

  getDrawerStatsText(): string {
    const p = this.playerState;
    const atk = getEffectiveAttack(p);
    const def = getEffectiveDefense(p);
    const keys = this.dungeonState[this.map.data.dungeonId]?.keysHeld ?? 0;
    const wpn = p.equipment.weapon ? p.equipment.weapon.name : 'None';
    const tools = p.keyTools.length;
    const grid = this.map.data.gridCoord;
    const rows = ['A', 'B', 'C', 'D', 'E', 'F'];
    const gridRows = rows
      .map((r) =>
        Array.from({ length: 8 }, (_, c) => {
          const code = `${r}${c}`;
          return code === grid ? `[${code}]` : ` ${code}`;
        }).join(''),
      )
      .join('\n');

    return [
      `${this.map.data.name}`,
      import.meta.env.DEV
        ? `LV ${p.level} (${p.avatar}) • Z = ${this.player.z} • ${this.fps} FPS`
        : `LV ${p.level} (${p.avatar})`,
      `ATK ${atk}  DEF ${def}  XP ${p.xp}/${p.xpToNext}`,
      `WPN: ${wpn}  RIGS: ${tools}`,
      `G:${p.gold}  KEY:${keys}  MET:${p.rareDrops.meteors}  ORB:${p.rareDrops.astralOrbs}`,
      `FUEL:${p.naniteFuel}%  FOES:${this.enemies.length}`,
      ...(grid ? ['TERRESLA 8x6 ATLAS:', gridRows] : []),
    ].join('\n');
  }

  private handleResize(): void {
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    this.viewportCssWidth = Math.max(320, window.innerWidth);
    this.viewportCssHeight = Math.max(240, window.innerHeight);

    const isCoarsePointer =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    this.compactMode =
      this.viewportCssWidth < 640 || this.viewportCssHeight < 500 || isCoarsePointer;

    this.safeInsets = readSafeAreaInsets();

    this.canvas.width = Math.round(this.viewportCssWidth * dpr);
    this.canvas.height = Math.round(this.viewportCssHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  private readonly frame = (nowMs: number): void => {
    const rawDtSec = Math.max(0, (nowMs - this.lastFrameTimeMs) / 1000);
    this.lastFrameTimeMs = nowMs;

    this.fpsFrames += 1;
    this.fpsSampleMs += rawDtSec * 1000;
    if (this.fpsSampleMs >= 500) {
      this.fps = Math.round((this.fpsFrames * 1000) / this.fpsSampleMs);
      this.fpsFrames = 0;
      this.fpsSampleMs = 0;
    }

    this.accumulatorSec += Math.min(rawDtSec, MAX_FRAME_DT);
    while (this.accumulatorSec >= FIXED_DT) {
      this.stepSimulation(FIXED_DT);
      this.accumulatorSec -= FIXED_DT;
    }

    this.renderFrame();
    this.rafId = requestAnimationFrame(this.frame);
  };

  private stepSimulation(dt: number): void {
    const dtMs = dt * 1000;
    this.uiElapsedSec += dt;

    // Poll input every tick so modal dismisses & gamepad UI navigation work cleanly
    const inputState = this.input.poll(dtMs);

    // Forward discrete gamepad UI/menu events to Title Screen / Pause Screen / Shop Modal
    if (
      inputState.navUp ||
      inputState.navDown ||
      inputState.navLeft ||
      inputState.navRight ||
      inputState.startPressed ||
      inputState.backPressed ||
      inputState.lbPressed ||
      inputState.rbPressed ||
      ((this.titleScreenOpen ||
        this.pauseScreenOpen ||
        this.shopScreenOpen ||
        this.ferryScreenOpen ||
        this.victoryScreenOpen) &&
        (inputState.attackPressed || inputState.itemPressed || inputState.interactPressed))
    ) {
      this.onGamepadUiInputCallback?.(inputState);
    }

    // TITLE SCREEN / ZELDA PAUSE SCREEN / SHOP / FERRY / VICTORY CUTSCENE: freeze entire world simulation cleanly
    if (
      this.titleScreenOpen ||
      this.pauseScreenOpen ||
      this.shopScreenOpen ||
      this.ferryScreenOpen ||
      this.victoryScreenOpen
    ) {
      this.sfx.setFootstepLoop(null);
      return;
    }

    // MODAL PAUSE: Freeze all world action (player, enemies, projectiles, hazards, timers)
    if (this.activeModal !== null) {
      this.sfx.setFootstepLoop(null);
      this.activeModal.openAgeMs += dtMs;
      const canAct = this.activeModal.openAgeMs >= MODAL_DISMISS_GUARD_MS;
      if (canAct) {
        const action =
          this.modalActionRequested !== 'none'
            ? this.modalActionRequested
            : inputState.lbPressed || inputState.navLeft
              ? 'prev'
              : inputState.itemPressed
                ? 'close'
                : inputState.rbPressed ||
                    inputState.navRight ||
                    inputState.interactPressed ||
                    inputState.attackPressed
                  ? 'next'
                  : 'none';

        if (action === 'close') {
          this.activeModal = null;
        } else if (action === 'prev') {
          const prevIdx = this.activeModal.pageIndex;
          this.activeModal.pageIndex = Math.max(0, this.activeModal.pageIndex - 1);
          if (this.activeModal.pageIndex !== prevIdx) {
            this.sfx.play('lore_archive_page');
          }
          this.activeModal.openAgeMs = 120;
        } else if (action === 'next') {
          if (this.activeModal.pageIndex < this.activeModal.pages.length - 1) {
            this.activeModal.pageIndex += 1;
            this.sfx.play('lore_archive_page');
            this.activeModal.openAgeMs = 120;
          } else {
            this.activeModal = null;
          }
        }
      }
      this.modalActionRequested = 'none';
      return;
    }
    this.modalActionRequested = 'none';

    this.elapsedSec += dt;

    if (this.activeMarquee) {
      this.activeMarquee.ageMs += dtMs;
      if (this.activeMarquee.ageMs >= this.activeMarquee.lifetimeMs) {
        this.activeMarquee = null;
      }
    }

    if (this.dungeonTitleBanner) {
      this.dungeonTitleBanner.ageMs += dtMs;
      const totalMs =
        this.dungeonTitleBanner.fadeInMs +
        this.dungeonTitleBanner.holdMs +
        this.dungeonTitleBanner.fadeOutMs;
      if (this.dungeonTitleBanner.ageMs >= totalMs) {
        this.dungeonTitleBanner = null;
      }
    }

    if (this.lockedDoorToastCooldownMs > 0) {
      this.lockedDoorToastCooldownMs = Math.max(0, this.lockedDoorToastCooldownMs - dtMs);
    }
    for (const [npcId, remaining] of this.npcAutoTalkCooldowns) {
      const next = remaining - dtMs;
      if (next <= 0) {
        this.npcAutoTalkCooldowns.delete(npcId);
      } else {
        this.npcAutoTalkCooldowns.set(npcId, next);
      }
    }
    if (this.portalCooldownMs > 0) {
      this.portalCooldownMs = Math.max(0, this.portalCooldownMs - dtMs);
    }
    if (this.lowNaniteToastCooldownMs > 0) {
      this.lowNaniteToastCooldownMs = Math.max(0, this.lowNaniteToastCooldownMs - dtMs);
    }
    if (this.deflectToastCooldownMs > 0) {
      this.deflectToastCooldownMs = Math.max(0, this.deflectToastCooldownMs - dtMs);
    }

    this.updatePlayer(inputState, dt, dtMs);

    // Portal transitions (walk directly onto glowing portal tile or overworld road border)
    if (this.portalCooldownMs <= 0 && !this.player.hop.active) {
      const portal = this.map.findPortalAt(this.player.x, this.player.y, this.player.z);
      if (portal) {
        if (portal.lethalUnlessSwitchId) {
          const checkDungeonId = portal.lethalDungeonId ?? this.map.data.dungeonId;
          const disarmed = this.map.isSwitchTriggered(
            portal.lethalUnlessSwitchId,
            checkDungeonId,
            this.dungeonState,
          );
          if (!disarmed) {
            this.portalCooldownMs = 1500;
            this.sfx.play('hazard_quench_spike');
            this.sfx.play('player_defeat');
            this.playerState.stats.hp = 0;
            this.spawnFloatingText(this.player.x, this.player.y, this.player.z, 'SCUTTLE DETONATION!', '#ef4444');
            this.pushToast(
              'FATAL: Scuttle Charge Detonated!',
              portal.lethalReason ??
                'You breached the armed Focal Core before disarming the Scuttle Charge in the Sub-Array!',
              '#ef4444',
              5600,
            );
            this.respawnPlayer();
            return;
          }
        }
        if (portal.requiredKeyTool && !this.playerState.keyTools.includes(portal.requiredKeyTool)) {
          this.portalCooldownMs = 1500;
          this.sfx.play('door_locked');
          this.pushToast('Access Blocked', `Requires ${portal.requiredKeyTool}`, '#f87171', 2800);
        } else {
          if (!portal.isBorder) {
            this.sfx.play('portal_transition');
          }
          const { tx, ty } = this.map.worldToTile(this.player.x, this.player.y);
          let destX = portal.targetTileX;
          let destY = portal.targetTileY;
          // Preserve lateral lane alignment seamlessly across 4-tile overworld borders
          if (portal.preserveAxis === 'x') {
            const offset = Math.max(0, Math.min((portal.width ?? 1) - 1, tx - portal.tileX));
            destX = portal.tileX + offset;
          } else if (portal.preserveAxis === 'y') {
            const offset = Math.max(0, Math.min((portal.height ?? 1) - 1, ty - portal.tileY));
            destY = portal.tileY + offset;
          }

          this.loadMap(portal.targetMapId, {
            tileX: destX,
            tileY: destY,
            z: portal.targetZ,
            facing: portal.targetFacing,
          });
          return;
        }
      }
    }

    // Five Failure Mode hazards (INV-FAIL-01..05)
    const hazardRes = updateHazardsOnPlayer(
      this.map.data.hazards ?? [],
      this.player,
      this.playerState,
      this.map,
      this.dungeonState,
      this.elapsedSec,
      dt,
      (damage, label, color, kind) => {
        if (kind === 'dielectric_arc') {
          this.sfx.play('hazard_dielectric_arc');
        } else if (kind === 'eddy_hotspot') {
          this.sfx.play('hazard_quench_spike');
        } else if (kind === 'spallation_vent') {
          this.sfx.play('hazard_spallation');
        } else if (kind === 'hysteresis_pylon') {
          this.sfx.play('hazard_hysteresis');
        }
        this.playerState.stats.hp = Math.max(0, this.playerState.stats.hp - damage);
        this.player.iFramesMs = COMBAT_CONFIG.playerIFramesMs;
        this.spawnFloatingText(this.player.x, this.player.y, this.player.z, `${label} -${damage}`, color);
        if (this.playerState.stats.hp <= 0) {
          this.respawnPlayer();
        }
      },
    );
    // Smoothly fade spallation snow veil
    this.spallationBlindAlpha += (hazardRes.spallationBlindAlpha - this.spallationBlindAlpha) * 0.14;

    const callbacks: CombatCallbacks = {
      onEnemyDamaged: (enemy, damage) => {
        this.sfx.play('enemy_hit');
        this.spawnFloatingText(enemy.x, enemy.y, enemy.z, `-${damage}`, '#fef08a');
      },
      onEnemyKilled: (enemy) => {
        this.handleEnemyKilled(enemy);
      },
      onEnemyPitFall: (enemy) => {
        // Award XP & spawn drops at the player's safe ledge so loot is never lost in the shaft!
        const savedX = enemy.x;
        const savedY = enemy.y;
        enemy.x = this.player.x;
        enemy.y = this.player.y;
        this.handleEnemyKilled(enemy);
        this.spawnFloatingText(savedX, savedY - 6, enemy.z, 'RING OUT!', '#38bdf8');
      },
      onEnemyDeflected: (enemy, hint) => {
        this.sfx.play('door_locked');
        this.spawnFloatingText(enemy.x, enemy.y - 6, enemy.z, 'DEFLECTED!', '#f59e0b');
        if (hint && this.deflectToastCooldownMs <= 0) {
          this.deflectToastCooldownMs = 2800;
          this.pushToast(`${enemy.name}: Armor Held`, hint, '#f59e0b', 3800);
        }
      },
      onSwitchHit: (switchMeta, tx, ty) => {
        const swCenter = this.map.tileCenter(tx, ty);
        if (switchMeta.toggleable) {
          const isNowOn = toggleDungeonSwitch(this.dungeonState, switchMeta.dungeonId, switchMeta.switchId);
          this.sfx.play('breaker_switch');
          this.spawnFloatingText(
            swCenter.x,
            swCenter.y,
            this.player.z,
            `${switchMeta.label}: ${isNowOn ? 'ON' : 'OFF'}`,
            isNowOn ? '#4ade80' : '#fb923c',
          );
        } else if (triggerDungeonSwitch(this.dungeonState, switchMeta.dungeonId, switchMeta.switchId)) {
          this.sfx.play('breaker_switch');
          this.spawnFloatingText(swCenter.x, swCenter.y, this.player.z, 'BREAKER TRIPPED!', '#4ade80');
          this.activeMarquee = {
            id: `marquee_${nextUiId++}`,
            speaker: 'Busbar Breaker',
            text: switchMeta.label,
            accentColor: '#4ade80',
            ageMs: 0,
            lifetimeMs: 3600,
          };
        }
      },
      onGrappleLatch: (targetX, targetY, anchorX, anchorY, z) => {
        this.sfx.play('ledge_hop');
        this.player.grappleReel = {
          active: true,
          startX: this.player.x,
          startY: this.player.y,
          targetX,
          targetY,
          anchorX,
          anchorY,
          z,
        };
        this.player.spinChargeMs = 0;
        this.spinReadyPlayed = false;
      },
      onPlayerDamaged: (damage, damageKind) => {
        if (damageKind === 'beam') {
          this.sfx.play('player_hit_beam');
        } else if (damageKind === 'bite') {
          this.sfx.play('player_hit_bite');
        } else {
          this.sfx.play('player_hit_touch');
        }
        this.spawnFloatingText(this.player.x, this.player.y, this.player.z, `-${damage}`, '#f87171');
        if (this.playerState.stats.hp <= 0) {
          this.respawnPlayer();
        }
      },
      onDropCollected: (drop) => {
        this.collectDrop(drop);
      },
    };

    updatePlayerAttack(this.player, this.playerState, this.enemies, dtMs, callbacks);
    updateProjectiles(
      this.projectiles,
      this.player,
      this.enemies,
      this.drops,
      this.map,
      this.dungeonState,
      dt,
      callbacks,
      this.playerState.keyTools,
    );
    updateEnemies(
      this.enemies,
      this.player,
      this.playerState,
      this.map,
      this.dungeonState,
      dt,
      dtMs,
      callbacks,
      this.enemyOrdnance,
    );
    updateEnemyOrdnance(this.enemyOrdnance, this.player, this.playerState, dtMs, callbacks);

    this.updateNpcs(dt, dtMs);
    this.updateDropsChestsAndNpcs(inputState, dtMs);
    this.updateMiniBossAndAmbientSpawns(dtMs);
    this.cleanupDeadEntities(dtMs);

    const inputState_playerPos = this.map.worldToTile(this.player.x, this.player.y);
    const revealRadius = this.map.data.gridCoord
      ? OVERWORLD_REVEAL_RADIUS_TILES
      : DUNGEON_REVEAL_RADIUS_TILES;
    this.exploration.revealAround(
      this.map.data.id,
      this.map.data.width,
      this.map.data.height,
      inputState_playerPos.tx,
      inputState_playerPos.ty,
      revealRadius,
    );

    this.camera.update(
      this.player.x,
      this.player.y,
      this.map.pixelWidth,
      this.map.pixelHeight,
      this.viewportCssWidth,
      this.viewportCssHeight,
    );
  }

  private updatePlayer(input: InputState, dt: number, dtMs: number): void {
    const p = this.player;
    p.animTime += dt;

    if (p.iFramesMs > 0) p.iFramesMs = Math.max(0, p.iFramesMs - dtMs);
    if (p.grappleCooldownMs > 0) {
      p.grappleCooldownMs = Math.max(0, p.grappleCooldownMs - dtMs);
    }
    if (p.beamCooldownMs > 0) {
      p.beamCooldownMs = Math.max(0, p.beamCooldownMs - dtMs);
    }
    if (p.railgunCooldownMs > 0) {
      p.railgunCooldownMs = Math.max(0, p.railgunCooldownMs - dtMs);
    }
    if (p.spinCooldownMs > 0) {
      p.spinCooldownMs = Math.max(0, p.spinCooldownMs - dtMs);
    }

    // Active Z-level pit fall recovery animation
    if (p.pitFall?.active) {
      p.moving = false;
      p.spinChargeMs = 0;
      this.spinReadyPlayed = false;
      this.sfx.setFootstepLoop(null);
      p.pitFall.elapsed += dt;
      if (p.pitFall.elapsed >= p.pitFall.duration) {
        const fallDmg = Math.max(
          COMBAT_CONFIG.pitFallMinDamage,
          Math.round(this.playerState.stats.maxHp * COMBAT_CONFIG.pitFallDamageRatio),
        );
        this.playerState.stats.hp = Math.max(0, this.playerState.stats.hp - fallDmg);
        const rx = p.pitFall.respawnX;
        const ry = p.pitFall.respawnY;
        const rz = p.pitFall.respawnZ;
        p.pitFall = null;
        p.vx = 0;
        p.vy = 0;
        p.knockbackVx = 0;
        p.knockbackVy = 0;
        p.hitStunMs = 0;
        if (this.playerState.stats.hp <= 0) {
          this.respawnPlayer();
        } else {
          p.x = rx;
          p.y = ry;
          p.z = rz;
          p.iFramesMs = COMBAT_CONFIG.pitFallRecoveryIFramesMs;
          this.sfx.play('player_hit_touch');
          this.spawnFloatingText(p.x, p.y - 8, p.z, `-${fallDmg} HP`, '#f87171');
        }
      }
      return;
    }

    // Active Magnetic Grapple-Reel pull across an open pit/gap
    if (p.grappleReel?.active) {
      p.moving = false;
      this.sfx.setFootstepLoop(null);
      const dx = p.grappleReel.targetX - p.x;
      const dy = p.grappleReel.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = COMBAT_CONFIG.grappleReelPlayerSpeed * dt;
      if (dist <= step + 2) {
        p.x = p.grappleReel.targetX;
        p.y = p.grappleReel.targetY;
        p.z = p.grappleReel.z;
        p.grappleReel = null;
        p.safeAnchor = { x: p.x, y: p.y, z: p.z };
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
      return;
    }

    if (p.hop.active) {
      p.moving = false;
      p.spinChargeMs = 0;
      this.spinReadyPlayed = false;
      this.sfx.setFootstepLoop(null);
      updateLedgeHop(p, dt);
      return;
    }

    if (p.hitStunMs > 0) {
      p.hitStunMs = Math.max(0, p.hitStunMs - dtMs);
      p.spinChargeMs = 0;
      this.spinReadyPlayed = false;
      this.sfx.setFootstepLoop(null);
      moveEntityWithCollision(
        p,
        p.knockbackVx * dt,
        p.knockbackVy * dt,
        this.map,
        this.dungeonState,
        this.playerState.keyTools,
        true,
      );
      p.knockbackVx *= 0.85;
      p.knockbackVy *= 0.85;
      p.moving = false;
      if (this.map.isOverPit(p.x, p.y, p.z)) {
        this.triggerPlayerPitFall();
      }
      return;
    }

    const hasMove = input.moveX !== 0 || input.moveY !== 0;
    p.moving = hasMove;

    const isChargingSpin = p.spinChargeMs > 0;
    if (hasMove && !p.attack.active && !isChargingSpin) {
      p.facing = resolveCardinalFacing(input.moveX, input.moveY, p.facing);
    }

    if (hasMove && !p.attack.active && !isChargingSpin) {
      const hopTarget = this.map.checkLedgeHop(
        p.x,
        p.y,
        p.z,
        input.moveX,
        input.moveY,
        this.dungeonState,
        this.playerState.keyTools,
      );
      if (hopTarget) {
        this.sfx.setFootstepLoop(null);
        this.sfx.play('ledge_hop');
        startLedgeHop(p, hopTarget);
        return;
      }
    }

    const speedFactor = p.attack.active
      ? p.attack.kind === 'spin'
        ? 0.45
        : 0.35
      : isChargingSpin
        ? COMBAT_CONFIG.spinChargeMoveSpeedFactor
        : 1;
    const speed = this.playerState.stats.speed * speedFactor;
    p.vx = input.moveX * speed;
    p.vy = input.moveY * speed;

    const prevX = p.x;
    const prevY = p.y;
    const moveRes = moveEntityWithCollision(
      p,
      p.vx * dt,
      p.vy * dt,
      this.map,
      this.dungeonState,
      this.playerState.keyTools,
      true,
    );

    if (this.map.isOverPit(p.x, p.y, p.z)) {
      this.triggerPlayerPitFall();
      return;
    } else if (
      this.map.canOccupy(p.x, p.y, p.radius, p.z, this.dungeonState, this.playerState.keyTools, false)
    ) {
      p.safeAnchor = { x: p.x, y: p.y, z: p.z };
    }

    const movedStep = Math.hypot(p.x - prevX, p.y - prevY) > 0.15;
    if (hasMove && movedStep && !p.attack.active) {
      this.sfx.setFootstepLoop(
        resolveFootstepSurfaceForMap(this.map.data.id, this.map.data.theme),
      );
    } else {
      this.sfx.setFootstepLoop(null);
    }

    if (input.attackPressed) {
      const activeWeapon = this.playerState.equipment.weapon;
      if (activeWeapon?.weaponKind === 'railgun') {
        const res = fireRailgun(p, this.playerState, this.projectiles);
        if (res === 'fired') {
          this.sfx.play('particle_beam_fire');
        } else if (res === 'insufficient_charge') {
          this.sfx.play('low_nanites');
          this.spawnFloatingText(p.x, p.y, p.z, 'CELL DEPLETED!', '#fb923c');
          if (this.lowNaniteToastCooldownMs <= 0) {
            this.lowNaniteToastCooldownMs = 2400;
            this.pushToast(
              'Railgun Capacitor Depleted',
              'Pay for a High-Voltage Recharge at a Refuel Station or print a Capacitor Cell.',
              '#fb923c',
              3400,
            );
          }
          if (startMeleeAttack(p)) {
            this.sfx.play('melee_swing');
          }
        }
      } else if (activeWeapon?.weaponKind === 'particle_beam') {
        const res = fireParticleBeam(p, this.playerState, this.projectiles);
        if (res === 'fired') {
          this.sfx.play('particle_beam_fire');
        } else if (res === 'insufficient_nanites') {
          this.sfx.play('low_nanites');
          this.spawnFloatingText(p.x, p.y, p.z, 'NO NANITES!', '#f87171');
          if (this.lowNaniteToastCooldownMs <= 0) {
            this.lowNaniteToastCooldownMs = 2400;
            this.pushToast(
              'Insufficient Nanite Fuel',
              'Refill canisters at a Fuel Vendor or switch to a Melee Blade in Inventory [I]',
              '#f87171',
              3200,
            );
          }
          // Emergency close-range bash fallback so player is never softlocked mid-fight
          if (startMeleeAttack(p)) {
            this.sfx.play('melee_swing');
          }
        }
      } else if (startMeleeAttack(p)) {
        this.sfx.play('melee_swing');
      }
    }

    const spinStatus = updateSpinCharge(p, this.playerState, input.attackHeld, dtMs);
    if (spinStatus === 'ready') {
      if (!this.spinReadyPlayed) {
        this.spinReadyPlayed = true;
        this.sfx.play('spin_charge_ready');
      }
    } else if (spinStatus === 'released_spin') {
      this.spinReadyPlayed = false;
      this.sfx.play('spin_cleave');
      this.spawnFloatingText(p.x, p.y - 10, p.z, 'SPIN CLEAVE!', '#38bdf8');
    } else {
      this.spinReadyPlayed = false;
    }

    if (input.itemPressed) {
      p.spinChargeMs = 0;
      this.spinReadyPlayed = false;
      if (launchGrappleReel(p, this.playerState, this.projectiles)) {
        this.sfx.play('grapple_fire');
      }
    }
    if (input.eatPressed) {
      this.quickEatBestFood();
    }

    const nearbyDoor = this.map.findNearbyLockedDoor(
      p.x,
      p.y,
      p.z,
      p.facing,
      this.dungeonState,
      this.playerState.keyTools,
    );
    if (nearbyDoor) {
      const bumping = hasMove && (moveRes.blockedX || moveRes.blockedY);
      if (input.interactPressed || bumping) {
        if (nearbyDoor.requiredKeyTool) {
          if (input.interactPressed || this.lockedDoorToastCooldownMs <= 0) {
            this.lockedDoorToastCooldownMs = 2600;
            this.sfx.play('door_locked');
            const reqName = nearbyDoor.requiredKeyToolName ?? nearbyDoor.requiredKeyTool;
            if (input.interactPressed) {
              this.activeModal = {
                speaker: 'Containment Access Bulkhead',
                roleLabel: 'Access Denied',
                pages: [
                  `High-security containment seal locked.\nRequires permanent phase access key: ${reqName}.\nComplete the earlier Terresla underworlds and fabricate this key at a Staging Village Matter Printer before returning.`,
                ],
                pageIndex: 0,
                accentColor: '#ef4444',
                openAgeMs: 0,
              };
            } else {
              this.pushToast(
                'Containment Bulkhead Sealed',
                `Requires ${reqName} (complete earlier phases first)`,
                '#ef4444',
                3600,
              );
            }
          }
        } else if (nearbyDoor.requiresMiniBossDefeated) {
          if (input.interactPressed || this.lockedDoorToastCooldownMs <= 0) {
            this.lockedDoorToastCooldownMs = 2200;
            this.sfx.play('door_locked');
            this.pushToast(
              'Mini-Boss Gate Sealed',
              'Defeat the area Mini-Boss to advance (retreat back to the entrance stays open)',
              '#f59e0b',
              3200,
            );
          }
        } else if (nearbyDoor.requiredSwitchCombo) {
          if (input.interactPressed || this.lockedDoorToastCooldownMs <= 0) {
            this.lockedDoorToastCooldownMs = 2200;
            this.sfx.play('door_locked');
            const combo = nearbyDoor.requiredSwitchCombo;
            const prog = this.dungeonState[nearbyDoor.dungeonId];
            const status = combo.switchIds
              .map((id, i) => `${i + 1}:${prog?.triggeredSwitches.includes(id) ? 'ON' : 'OFF'}`)
              .join(' ');
            this.pushToast(
              '5-Switch Combination Lock',
              `${combo.hint ?? 'Set the 5 switches to the exact ON/OFF pattern.'} [${status}]`,
              '#38bdf8',
              3800,
            );
          }
        } else if (nearbyDoor.requiredSwitchId) {
          if (input.interactPressed || this.lockedDoorToastCooldownMs <= 0) {
            this.lockedDoorToastCooldownMs = 2200;
            this.sfx.play('door_locked');
            this.pushToast(
              'Sealed Blast Bulkhead',
              'Find and flip the Busbar Breaker Switch in this dungeon to unseal.',
              '#38bdf8',
              3200,
            );
          }
        } else {
          const result = tryUnlockDoor(this.dungeonState, nearbyDoor.dungeonId, nearbyDoor.doorId);
          if (result === 'unlocked') {
            this.sfx.play('door_unlock');
            const doorPos = this.map.tileCenter(nearbyDoor.tileX, nearbyDoor.tileY);
            this.spawnFloatingText(doorPos.x, doorPos.y, nearbyDoor.z, 'UNLOCKED!', '#fde047');
            this.pushToast(
              'Door Unlocked',
              `Consumed 1 key scoped to "${nearbyDoor.dungeonId}"`,
              '#facc15',
              3200,
            );
          } else if (
            result === 'no_key' &&
            (input.interactPressed || this.lockedDoorToastCooldownMs <= 0)
          ) {
            this.lockedDoorToastCooldownMs = 2200;
            this.sfx.play('door_locked');
            this.pushToast(
              'Locked Dungeon Door',
              `Requires a key scoped to "${nearbyDoor.dungeonId}"`,
              '#f87171',
              3000,
            );
          }
        }
      }
    }

    // Industrial Breaker Switch activation (supports both one-way breakers and toggleable combination switches)
    const nearbySwitch = this.map.findNearbySwitch(p.x, p.y, p.z);
    if (!nearbySwitch) {
      this.latchedSwitchKey = null;
    } else if (nearbySwitch.toggleable) {
      const swKey = `${nearbySwitch.dungeonId}:${nearbySwitch.switchId}`;
      const swCenter = this.map.tileCenter(nearbySwitch.tileX, nearbySwitch.tileY);
      const steppingOn = Math.hypot(swCenter.x - p.x, swCenter.y - p.y) <= 13;
      const shouldToggle =
        input.interactPressed || (steppingOn && this.latchedSwitchKey !== swKey);
      if (shouldToggle) {
        this.latchedSwitchKey = swKey;
        const isNowOn = toggleDungeonSwitch(
          this.dungeonState,
          nearbySwitch.dungeonId,
          nearbySwitch.switchId,
        );
        this.sfx.play('breaker_switch');
        this.spawnFloatingText(
          swCenter.x,
          swCenter.y,
          nearbySwitch.z,
          isNowOn ? 'ON' : 'OFF',
          isNowOn ? '#4ade80' : '#fb923c',
        );
        this.activeMarquee = {
          id: `marquee_${nextUiId++}`,
          speaker: nearbySwitch.label,
          text: `${nearbySwitch.label} set to ${isNowOn ? 'ON (CLOSED)' : 'OFF (OPEN)'}.`,
          accentColor: isNowOn ? '#4ade80' : '#fb923c',
          ageMs: 0,
          lifetimeMs: 3200,
        };
      }
    } else if (
      !this.map.isSwitchTriggered(nearbySwitch.switchId, nearbySwitch.dungeonId, this.dungeonState)
    ) {
      const swCenter = this.map.tileCenter(nearbySwitch.tileX, nearbySwitch.tileY);
      const steppingOn = Math.hypot(swCenter.x - p.x, swCenter.y - p.y) <= 14;
      if (input.interactPressed || steppingOn) {
        if (triggerDungeonSwitch(this.dungeonState, nearbySwitch.dungeonId, nearbySwitch.switchId)) {
          this.sfx.play('breaker_switch');
          this.spawnFloatingText(swCenter.x, swCenter.y, nearbySwitch.z, 'BREAKER TRIPPED!', '#4ade80');
          this.activeMarquee = {
            id: `marquee_${nextUiId++}`,
            speaker: 'Busbar Breaker',
            text: nearbySwitch.label,
            accentColor: '#4ade80',
            ageMs: 0,
            lifetimeMs: 5200,
          };
        }
      }
    }
  }

  private updateDropsChestsAndNpcs(input: InputState, dtMs: number): void {
    const p = this.player;

    for (const drop of this.drops) {
      if (drop.collected) continue;
      if (drop.spawnAnimMs > 0) {
        drop.spawnAnimMs = Math.max(0, drop.spawnAnimMs - dtMs);
      }
      if (drop.z !== p.z || p.hop.active) continue;

      const dist = Math.hypot(drop.x - p.x, drop.y - p.y);
      if (dist <= p.radius + 10) {
        this.collectDrop(drop);
      }
    }

    for (const chest of this.chests) {
      if (chest.opened || chest.z !== p.z || p.hop.active) continue;
      const dist = Math.hypot(chest.x - p.x, chest.y - p.y);
      if (dist <= 18 || (input.interactPressed && dist <= 28)) {
        this.openChest(chest);
      }
    }

    // Clear same-touch NPC latch once the player steps clearly away (hysteresis prevents repeat on same touch)
    if (this.latchedNpcId !== null) {
      const latched = this.npcs.find((n) => n.id === this.latchedNpcId);
      if (
        !latched ||
        latched.z !== p.z ||
        p.hop.active ||
        Math.hypot(latched.x - p.x, latched.y - p.y) > NPC_RELEASE_RADIUS_PX
      ) {
        this.latchedNpcId = null;
      }
    }

    // NPC / Village Station interaction:
    // - Activation button (E / Gamepad X) talks immediately on command, bypassing latch & cooldown
    // - Auto-talk on touch fires once per distinct touch and respects a per-NPC cooldown
    const nearbyNpc = this.findNearbyNpc();
    if (nearbyNpc) {
      const dist = Math.hypot(nearbyNpc.x - p.x, nearbyNpc.y - p.y);
      if (input.interactPressed) {
        this.interactWithNpc(nearbyNpc);
        this.latchedNpcId = nearbyNpc.id;
        this.npcAutoTalkCooldowns.set(nearbyNpc.id, NPC_AUTO_TALK_COOLDOWN_MS);
      } else if (dist <= NPC_TOUCH_RADIUS_PX && this.latchedNpcId !== nearbyNpc.id) {
        this.latchedNpcId = nearbyNpc.id;
        if ((this.npcAutoTalkCooldowns.get(nearbyNpc.id) ?? 0) <= 0) {
          this.interactWithNpc(nearbyNpc);
          this.npcAutoTalkCooldowns.set(nearbyNpc.id, NPC_AUTO_TALK_COOLDOWN_MS);
        }
      }
    }
    // Readable World Objects (Father's Diary, Lore Books, Field Notes, Signs):
    // - Collectible readables (`storesInInventory: true`) are permanently archived in PlayerState.readLoreIds
    // - Informational NPCs NEVER store in inventory and must be met in person
    if (this.latchedReadableId !== null) {
      const latched = this.readables.find((r) => r.id === this.latchedReadableId);
      if (
        !latched ||
        latched.z !== p.z ||
        p.hop.active ||
        Math.hypot(latched.x - p.x, latched.y - p.y) > NPC_RELEASE_RADIUS_PX
      ) {
        this.latchedReadableId = null;
      }
    }

    const nearbyReadable = this.findNearbyReadable();
    if (nearbyReadable) {
      const dist = Math.hypot(nearbyReadable.x - p.x, nearbyReadable.y - p.y);
      if (input.interactPressed) {
        this.readWorldItem(nearbyReadable);
        this.latchedReadableId = nearbyReadable.id;
      } else if (dist <= NPC_TOUCH_RADIUS_PX && this.latchedReadableId !== nearbyReadable.id) {
        this.latchedReadableId = nearbyReadable.id;
        this.readWorldItem(nearbyReadable);
      }
    }
  }

  private findNearbyReadable(): ReadableEntity | null {
    const p = this.player;
    if (p.hop.active) return null;
    for (const r of this.readables) {
      if (r.z !== p.z) continue;
      if (Math.hypot(r.x - p.x, r.y - p.y) <= 28) {
        return r;
      }
    }
    return null;
  }

  private readWorldItem(readable: ReadableEntity): void {
    const doc = getLocalizedLore(readable.loreId);
    const kindLabel = t(`kind.${readable.kind}`);
    const newlyArchived = readable.storesInInventory
      ? archiveReadableLore(this.playerState, readable.loreId)
      : false;

    const accentByKind: Record<ReadableEntity['kind'], string> = {
      diary: '#f87171',
      book: '#38bdf8',
      log: '#2dd4bf',
      note: '#facc15',
      sign: '#f59e0b',
    };

    if (newlyArchived) {
      this.spawnFloatingText(readable.x, readable.y, readable.z, 'ARCHIVED!', '#4ade80');
    }
    this.sfx.play('lore_archive_page');

    this.activeModal = {
      speaker: doc.title,
      roleLabel: kindLabel,
      pages: doc.pages,
      pageIndex: 0,
      accentColor: accentByKind[readable.kind],
      openAgeMs: 0,
      archivedBanner: readable.storesInInventory
        ? newlyArchived
          ? t('modal.archivedNotice')
          : undefined
        : undefined,
    };
  }

  private findNearbyNpc(): NpcEntity | null {
    const p = this.player;
    if (p.hop.active) return null;
    for (const npc of this.npcs) {
      if (npc.z !== p.z) continue;
      if (Math.hypot(npc.x - p.x, npc.y - p.y) <= 28) {
        return npc;
      }
    }
    return null;
  }

  private updateNpcs(dt: number, dtMs: number): void {
    for (const npc of this.npcs) {
      npc.animTime += dt;
      if (npc.patrolRadiusPx <= 0 || npc.speed <= 0) {
        npc.moving = false;
        continue;
      }

      // Stop and face the player when they walk up to chat
      const toPlayerX = this.player.x - npc.x;
      const toPlayerY = this.player.y - npc.y;
      const distToPlayer = Math.hypot(toPlayerX, toPlayerY);
      if (npc.z === this.player.z && distToPlayer <= 48) {
        npc.moving = false;
        npc.facing = resolveCardinalFacing(toPlayerX, toPlayerY, npc.facing);
        npc.patrolWaitMs = Math.max(npc.patrolWaitMs, 900);
        continue;
      }

      if (npc.patrolWaitMs > 0) {
        npc.patrolWaitMs -= dtMs;
        npc.moving = false;
        continue;
      }

      const dx = npc.patrolTargetX - npc.x;
      const dy = npc.patrolTargetY - npc.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 4) {
        npc.moving = false;
        npc.patrolWaitMs = 1200 + Math.random() * 1900;
        const angle = Math.random() * Math.PI * 2;
        const r = 18 + Math.random() * Math.max(12, npc.patrolRadiusPx - 18);
        npc.patrolTargetX = npc.spawnX + Math.cos(angle) * r;
        npc.patrolTargetY = npc.spawnY + Math.sin(angle) * r;
        continue;
      }

      const dirX = dx / dist;
      const dirY = dy / dist;
      npc.facing = resolveCardinalFacing(dirX, dirY, npc.facing);
      npc.moving = true;

      const res = moveEntityWithCollision(
        npc,
        dirX * npc.speed * dt,
        dirY * npc.speed * dt,
        this.map,
        this.dungeonState,
        this.playerState.keyTools,
        false,
      );
      if (res.blockedX || res.blockedY) {
        npc.moving = false;
        npc.patrolWaitMs = 900 + Math.random() * 1200;
        const angle = Math.random() * Math.PI * 2;
        const r = 16 + Math.random() * Math.max(12, npc.patrolRadiusPx - 16);
        npc.patrolTargetX = npc.spawnX + Math.cos(angle) * r;
        npc.patrolTargetY = npc.spawnY + Math.sin(angle) * r;
      }
    }
  }

  private triggerPlayerPitFall(): void {
    const p = this.player;
    if (p.pitFall?.active) return;
    const anchor = p.safeAnchor ?? {
      x: this.map.tileCenter(this.map.data.playerSpawn.tileX, this.map.data.playerSpawn.tileY).x,
      y: this.map.tileCenter(this.map.data.playerSpawn.tileX, this.map.data.playerSpawn.tileY).y,
      z: this.map.data.playerSpawn.z,
    };
    p.pitFall = {
      active: true,
      elapsed: 0,
      duration: COMBAT_CONFIG.pitFallDurationSec,
      fallX: p.x,
      fallY: p.y,
      z: p.z,
      respawnX: anchor.x,
      respawnY: anchor.y,
      respawnZ: anchor.z,
    };
    p.spinChargeMs = 0;
    this.spinReadyPlayed = false;
    this.sfx.setFootstepLoop(null);
    this.sfx.play('ledge_hop');
    this.spawnFloatingText(p.x, p.y - 6, p.z, 'SHAFT FALL!', '#fb923c');
  }

  private interactWithNpc(npc: NpcEntity): void {
    // Turn toward the player when spoken to
    if (npc.role === 'npc') {
      npc.facing = resolveCardinalFacing(
        this.player.x - npc.x,
        this.player.y - npc.y,
        npc.facing,
      );
    }
    const openOrStream = (
      roleLabel: string,
      body: string,
      accentColor: string,
    ): void => {
      if (npc.interactionMode === 'modal') {
        this.activeModal = {
          speaker: npc.name,
          roleLabel,
          pages: [body],
          pageIndex: 0,
          accentColor,
          openAgeMs: 0,
        };
      } else {
        // Scale marquee duration comfortably to text length so players can read without pausing
        const durationMs = Math.max(4200, Math.min(9000, 2600 + body.length * 48));
        this.activeMarquee = {
          id: `marquee_${nextUiId++}`,
          speaker: npc.name,
          text: body,
          accentColor,
          ageMs: 0,
          lifetimeMs: durationMs,
        };
      }
    };

    switch (npc.role) {
      case 'home_bed': {
        const res = restInHomeBed(this.playerState);
        if (res.ok) {
          this.sfx.play('heal_life');
          this.spawnFloatingText(
            this.player.x,
            this.player.y,
            this.player.z,
            `+${res.hpRestored} HP (FREE REST)`,
            '#4ade80',
          );
          openOrStream('Your Bed', npc.dialogue, '#4ade80');
        } else {
          openOrStream(
            'Your Bed',
            'Your HP is already full. (Rest here anytime for free HP — visit a Fuel Vendor for nanite canisters.)',
            '#94a3b8',
          );
        }
        break;
      }

      case 'field_kitchen': {
        const areaMobLevel = getAreaMobLevel(this.map.data, this.enemies);
        const menu = getKitchenMenuForArea(areaMobLevel);
        const refuelCost = getRefuelStayCost(this.map.data, this.enemies);
        if (this.onOpenShopCallback) {
          this.onOpenShopCallback({
            kind: 'kitchen',
            npcName: npc.name,
            npcDialogue: npc.dialogue,
            areaName: this.map.data.name,
            areaMobLevel,
            refuelCost,
            menu,
          });
        } else {
          openOrStream('Field Kitchen', npc.dialogue, '#4ade80');
        }
        break;
      }

      case 'fuel_vendor': {
        const areaMobLevel = getAreaMobLevel(this.map.data, this.enemies);
        const refuelCost = getRefuelStayCost(this.map.data, this.enemies);
        const railgunRechargeCost = getRailgunRechargeCost(this.map.data, this.enemies);
        if (this.onOpenShopCallback) {
          this.onOpenShopCallback({
            kind: 'refuel',
            npcName: npc.name,
            npcDialogue: npc.dialogue,
            areaName: this.map.data.name,
            areaMobLevel,
            refuelCost,
            railgunRechargeCost,
            menu: [],
          });
        } else {
          openOrStream(
            'Refuel & Bunk Station',
            `${npc.dialogue}\nStay & Refuel Rate: ${refuelCost} G (Area Threat Lv ${areaMobLevel}).`,
            '#2dd4bf',
          );
        }
        break;
      }

      case 'orb_factory': {
        const res = synthesizeAstralOrb(this.playerState);
        if (res.ok) {
          this.sfx.play('matter_printer_craft');
          this.spawnFloatingText(this.player.x, this.player.y, this.player.z, '+1 ASTRAL ORB!', '#c084fc');
          openOrStream(
            'Orb Factory — Synthesized!',
            `Compressed ${res.meteorsSpent}× Meteors + ${res.nanitesSpent}% Nanites into 1× Astral Orb (Now carrying ${res.totalOrbs} Orbs).`,
            '#c084fc',
          );
        } else if (res.reason === 'insufficient_meteors') {
          openOrStream(
            'Orb Factory (5 Meteors → 1 Orb)',
            `${npc.dialogue}\nNeed 5× Meteors (have ${this.playerState.rareDrops.meteors}) + 15% Nanite Fuel.`,
            '#c084fc',
          );
        } else {
          openOrStream(
            'Orb Factory — Low Nanites',
            `Need 15% Nanite Fuel (have ${Math.round(this.playerState.naniteFuel)}%) to run the crystal press.`,
            '#f87171',
          );
        }
        break;
      }

      case 'boat_dock': {
        const dockId: FerryDockId = npc.dockId ?? 'west';
        const boatRepaired = this.playerState.worldFlags.includes('boat_repaired');
        if (dockId === 'west' && !boatRepaired) {
          const rep = tryWorldRepair(this.playerState, 'boat_repaired', { nanites: 60, orbs: 1 });
          if (rep.ok) {
            this.sfx.play('matter_printer_craft');
            this.sfx.play('lattice_relay_ping');
            this.npcAutoTalkCooldowns.delete(npc.id);
            this.pushToast('Ferry Skiff Repaired!', 'You can now sail to the East River Dock [D4] — interact again to cross!', '#38bdf8', 4600);
            openOrStream(
              'Ferry Skiff Repaired!',
              'Hull sealed with nanites and an Astral Orb! Interact again to open the Ferry Route Chart and sail to the working East River Dock [D4].',
              '#38bdf8',
            );
          } else {
            openOrStream(
              'Damaged Ferry Skiff',
              `${npc.dialogue}\nRequires: 60% Nanites (have ${Math.round(this.playerState.naniteFuel)}%) + 1× Astral Orb (have ${this.playerState.rareDrops.astralOrbs}).`,
              '#fb923c',
            );
          }
          break;
        }
        if (
          (dockId === 'south' || dockId === 'south_west') &&
          npc.flagId &&
          !this.playerState.worldFlags.includes(npc.flagId)
        ) {
          const rep = tryWorldRepair(this.playerState, npc.flagId, { nanites: 40, meteors: 1 });
          if (rep.ok) {
            this.sfx.play('matter_printer_craft');
            this.npcAutoTalkCooldowns.delete(npc.id);
            this.pushToast('Southern Crossing Repaired!', 'Both [E4] docks are now linked to the East River Dock [D4] — interact again to cross!', '#38bdf8', 4200);
            openOrStream('Dock Repaired!', 'Pilings welded! Interact again to open the Ferry Route Chart and sail to any working dock.', '#38bdf8');
          } else {
            openOrStream(
              npc.name,
              `${npc.dialogue}\nRequires: 40% Nanites (have ${Math.round(this.playerState.naniteFuel)}%) + 1× Meteor (have ${this.playerState.rareDrops.meteors}).`,
              '#fb923c',
            );
          }
          break;
        }
        if (this.onOpenFerryCallback) {
          this.onOpenFerryCallback(dockId);
        } else {
          const destinations = getAvailableFerryDestinations(dockId, this.playerState.worldFlags);
          if (destinations.length > 0) {
            this.travelToFerryDock(destinations[0].id);
          }
        }
        break;
      }

      case 'rail_crew': {
        if (npc.railSegmentId) {
          const rep = tryWorldRepair(this.playerState, npc.railSegmentId, { orbs: 1, nanites: 30 });
          if (rep.ok) {
            this.sfx.play('matter_printer_craft');
            this.sfx.play('lattice_relay_ping');
            const doneCount = ['rail_seg_1', 'rail_seg_2', 'rail_seg_3'].filter((f) =>
              this.playerState.worldFlags.includes(f),
            ).length;
            this.pushToast(
              `Rail Segment Repaired (${doneCount}/3)!`,
              doneCount === 3
                ? 'Locksmouth ↔ Cinderstep Rail Express is now ONLINE!'
                : 'Repair remaining rail segments along row B to unlock express transit.',
              '#4ade80',
              4500,
            );
            openOrStream(
              npc.name,
              `Track welded and inductive rail bed energized (${doneCount}/3 segments complete).`,
              '#4ade80',
            );
          } else if (rep.reason === 'already_done') {
            openOrStream(npc.name, 'This rail segment is welded and powered!', '#4ade80');
          } else {
            openOrStream(
              npc.name,
              `${npc.dialogue}\nRequires: 1× Astral Orb (have ${this.playerState.rareDrops.astralOrbs}) + 30% Nanites (have ${Math.round(this.playerState.naniteFuel)}%).`,
              '#fb923c',
            );
          }
          break;
        }
        // Railhead Depot Hauler: check if all 3 segments are repaired for fast transport!
        const allRailDone = ['rail_seg_1', 'rail_seg_2', 'rail_seg_3'].every((f) =>
          this.playerState.worldFlags.includes(f),
        );
        if (!allRailDone) {
          const doneCount = ['rail_seg_1', 'rail_seg_2', 'rail_seg_3'].filter((f) =>
            this.playerState.worldFlags.includes(f),
          ).length;
          openOrStream(
            npc.name,
            `${npc.dialogue}\nProgress: ${doneCount}/3 track segments repaired ([B2], [B4], [B5]).`,
            '#fb923c',
          );
        } else {
          const goingEast = this.map.data.id === 'ow_B1';
          const arriveByRail = () => {
            this.sfx.play('portal_transition');
            if (goingEast) {
              this.loadMap('ow_A5', { tileX: 12, tileY: 22, z: 0, facing: 'right' });
              this.pushToast('Rail Express → Cinderstep [A5]', 'Arrived at the Volcano Foothills!', '#4ade80', 3400);
            } else {
              this.loadMap('ow_B1', { tileX: 12, tileY: 5, z: 0, facing: 'down' });
              this.pushToast('Rail Express → Locksmouth [B1]', "Arrived at Stratoa's entrance!", '#4ade80', 3400);
            }
          };

          if (this.onTransitAnimationCallback) {
            this.setFerryScreenOpen(true);
            this.onTransitAnimationCallback(
              {
                kind: 'train',
                title: goingEast ? 'Express to Cinderstep Outpost' : 'Express to Locksmouth Village',
                routeLabel: goingEast
                  ? 'Locksmouth [B1]  ━━▶  Cinderstep [A5]'
                  : 'Cinderstep [A5]  ◀━━  Locksmouth [B1]',
                direction: goingEast ? 'east' : 'west',
              },
              () => {
                this.setFerryScreenOpen(false);
                arriveByRail();
              },
            );
          } else {
            arriveByRail();
          }
        }
        break;
      }

      case 'survey_tower': {
        const towerId = npc.flagId ?? npc.id;
        if (this.playerState.surveyTowersPinged.includes(towerId)) {
          openOrStream(
            npc.name,
            `Beacon online (${this.playerState.surveyTowersPinged.length}/6 Colonial Survey Towers active). Surrounding 3×3 sectors mapped.`,
            '#38bdf8',
          );
          break;
        }
        this.playerState.surveyTowersPinged.push(towerId);
        this.sfx.play('lattice_relay_ping');
        // Reveal 3x3 surrounding overworld sectors on the World Map!
        const curSpec = getSectorById(this.map.data.id);
        if (curSpec) {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nb = getSectorAt(curSpec.col + dc, curSpec.row + dr);
              if (nb) {
                this.exploration.revealEntireMap(nb.id, SECTOR_W, SECTOR_H);
              }
            }
          }
        }
        const count = this.playerState.surveyTowersPinged.length;
        this.playerState.gold += 80;
        const orbBonus = count % 2 === 0 ? 1 : 0;
        if (orbBonus > 0) {
          this.playerState.rareDrops.astralOrbs += orbBonus;
        }
        this.spawnFloatingText(this.player.x, this.player.y, this.player.z, '3×3 SECTORS MAPPED!', '#38bdf8');
        this.pushToast(
          `Survey Tower Activated (${count}/6)`,
          `+80 G${orbBonus > 0 ? ' + 1× Astral Orb!' : ''} • 3×3 World Map Fog Cleared!`,
          '#38bdf8',
          4600,
        );
        openOrStream(
          `${npc.name} — Beacon Online!`,
          `Telemetry uploaded (${count}/6 towers). Revealed all 3×3 surrounding sectors on your World Map [M].\nVaren Bounty: +80 G${orbBonus > 0 ? ' + 1× Astral Orb' : ''}.`,
          '#38bdf8',
        );
        break;
      }

      case 'bounty_giver': {
        if (!npc.bountyQuest) {
          openOrStream(npc.name, npc.dialogue, '#facc15');
          break;
        }
        const res = tryClaimBountyQuest(this.playerState, npc.bountyQuest);
        if (res.ok) {
          this.sfx.play('pickup_rare');
          this.spawnFloatingText(this.player.x, this.player.y, this.player.z, 'BOUNTY CLAIMED!', '#fde047');
          openOrStream(
            `Bounty Complete: ${npc.bountyQuest.title}`,
            `Reward claimed: ${res.rewardOrbs > 0 ? `+${res.rewardOrbs}× Astral Orb ` : ''}${res.rewardMeteors > 0 ? `+${res.rewardMeteors}× Meteor ` : ''}+${res.rewardGold} G!`,
            '#fde047',
          );
        } else if (res.reason === 'already_completed') {
          openOrStream(npc.name, `Contract "${npc.bountyQuest.title}" already completed — good hunting out there!`, '#4ade80');
        } else {
          openOrStream(
            `${npc.name} — Bounty Contract`,
            `${npc.dialogue}\nProgress: ${res.currentKills} / ${res.targetCount} defeated.`,
            '#facc15',
          );
        }
        break;
      }

      case 'grazer_animal': {
        if (npc.flagId && !this.playerState.worldFlags.includes(npc.flagId)) {
          this.playerState.worldFlags.push(npc.flagId);
          this.playerState.gold += 15;
          this.sfx.play('pickup_common');
          const found = ['grazer_1', 'grazer_2', 'grazer_3', 'grazer_4', 'grazer_5'].filter((f) =>
            this.playerState.worldFlags.includes(f),
          ).length;
          if (found === 5 && !this.playerState.completedQuests.includes('quest_breadbasket_grazers')) {
            this.playerState.completedQuests.push('quest_breadbasket_grazers');
            this.playerState.rareDrops.astralOrbs += 1;
            this.playerState.gold += 150;
            this.sfx.play('pickup_rare');
            this.pushToast('All 5 Amber-Back Grazers Returned!', 'Rancher Mylo awarded +1× Astral Orb & +150 G!', '#4ade80', 4800);
          } else {
            this.pushToast(`Amber-Back Grazer Tagged (${found}/5)`, '+15 G — heading home to Breadbasket Farm!', '#4ade80', 3200);
          }
          openOrStream(npc.name, `${npc.dialogue} (${found}/5 found)`, '#4ade80');
        } else {
          openOrStream(npc.name, npc.dialogue, '#4ade80');
        }
        break;
      }

      case 'matter_printer': {
        if (!npc.villageId) {
          openOrStream('Matter Printer', npc.dialogue, '#38bdf8');
          break;
        }
        // Nanite Factory catalytic vat requires 1x Astral Orb to prime once per staging village!
        const vatFlag = `vat_fueled_${npc.villageId}`;
        if (!this.playerState.worldFlags.includes(vatFlag)) {
          const fuelRes = tryWorldRepair(this.playerState, vatFlag, { orbs: 1 });
          if (fuelRes.ok) {
            this.sfx.play('matter_printer_craft');
            this.pushToast('Nanite Factory Primed!', `${npc.name} catalytic vat fueled with 1× Astral Orb!`, '#38bdf8', 3600);
            openOrStream('Matter Printer — Vat Primed!', 'Catalytic vat charged with 1× Astral Orb. Interact again to fabricate schematics.', '#38bdf8');
          } else {
            openOrStream(
              'Matter Printer — Vat Dry',
              'This Nanite Factory needs 1× Astral Orb to fuel its catalytic vat before printing. Synthesize an Orb from 5× Meteors at Breadbasket or Weir\'s Edge Orb Factory, or claim an NPC Bounty!',
              '#fb923c',
            );
          }
          break;
        }
        const recipes = getRecipesForVillage(npc.villageId);
        // Always prioritize permanent progression unlocks over consumables
        const craftable =
          recipes.find((r) => r.isPermanentUnlock && canPrintRecipe(this.playerState, r)) ??
          recipes.find((r) => canPrintRecipe(this.playerState, r));
        if (craftable && tryPrintRecipe(this.playerState, craftable)) {
          this.sfx.play('matter_printer_craft');
          this.spawnFloatingText(this.player.x, this.player.y, this.player.z, 'PRINTED!', '#38bdf8');
          openOrStream(
            'Matter Printer — Fabricated!',
            `Printed ${craftable.name}.\n${craftable.functionDesc}`,
            '#38bdf8',
          );
        } else {
          const lines = recipes.map((r) => {
            const owned = r.isPermanentUnlock && this.playerState.keyTools.includes(r.id);
            if (owned) return `• ${r.name} [OWNED]`;
            const parts: string[] = [];
            if (r.meteors > 0) parts.push(`${r.meteors}x Meteor`);
            if (r.astralOrbs > 0) parts.push(`${r.astralOrbs}x Astral Orb`);
            parts.push(`${r.salvageAmount}x ${r.salvageName}`);
            return `• ${r.name}: ${parts.join(' + ')}`;
          });
          openOrStream('Matter Printer Schematics', lines.join('\n'), '#38bdf8');
        }
        break;
      }

      case 'relay_console': {
        if (this.playerState.keyTools.includes('aperture_grade_housing')) {
          this.sfx.play('lattice_relay_ping');
          if (this.onVictoryCallback) {
            this.onVictoryCallback();
          } else {
            openOrStream(
              'Dead Drop — Primary Lattice Relay',
              'Aperture-Grade Housing locked. Micro-aperture stabilized through live spallation snow and flux slip.\nTerresla beacon transmitted — current galactic astrometry downloaded. Sealing colony stasis pods for sub-light burn.',
              '#fde047',
            );
          }
        } else {
          this.sfx.play('door_locked');
          openOrStream(
            'Dead Drop — Relay Offline',
            'Primary Lattice Dish requires an Aperture-Grade Housing before attempting pinhole sync.\nCollect High-Purity Quartis in Quartis Depths and print the housing at Karstwatch (The Last Fab).',
            '#f87171',
          );
        }
        break;
      }

      case 'npc':
      default:
        openOrStream('Terresla Colonist', npc.dialogue, '#f59e0b');
        break;
    }
  }

  private handleModalKeyDown(e: KeyboardEvent): void {
    if (!this.activeModal || this.activeModal.openAgeMs < MODAL_DISMISS_GUARD_MS) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      this.modalActionRequested = 'close';
    } else if (e.code === 'Enter' || e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      this.modalActionRequested = 'next';
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      this.modalActionRequested = 'prev';
    }
  }

  private handleModalPointerDown(e: PointerEvent): void {
    if (!this.activeModal || this.activeModal.openAgeMs < MODAL_DISMISS_GUARD_MS) return;
    // On multi-page readables, tapping left half turns back a page; tapping right half advances/closes
    if (this.activeModal.pages.length > 1 && e.clientX < window.innerWidth * 0.35) {
      this.modalActionRequested = 'prev';
    } else {
      this.modalActionRequested = 'next';
    }
  }

  private handleEnemyKilled(enemy: EnemyEntity): void {
    this.sfx.play('enemy_kill');
    recordEnemyKill(this.playerState, enemy.archetype);
    const xpResult = awardXp(this.playerState, enemy.xpReward);
    this.spawnFloatingText(enemy.x, enemy.y - 8, enemy.z, `+${enemy.xpReward} XP`, '#38bdf8');

    if (xpResult.leveledUp) {
      this.sfx.play('level_up');
      this.spawnFloatingText(this.player.x, this.player.y - 14, this.player.z, `LEVEL ${xpResult.newLevel}!`, '#4ade80');
      this.pushToast(
        `Level Up! Reached LV ${xpResult.newLevel}`,
        `HP ${this.playerState.stats.maxHp} • ATK ${this.playerState.stats.attack} • DEF ${this.playerState.stats.defense}`,
        '#4ade80',
        3600,
      );
    }

    // Mini-boss defeat: unseal forward progress gate, award artifact & drop guaranteed weapon!
    if (enemy.isMiniBoss) {
      this.sfx.play('lattice_relay_ping');
      const prog = ensureDungeonProgress(this.dungeonState, this.map.data.dungeonId);
      prog.miniBossDefeated = true;
      this.miniBossEngaged = false;
      awardDungeonArtifact(
        this.dungeonState,
        this.map.data.dungeonId,
        enemy.miniBossArtifact ?? 'Vanguard Emitter Core',
        false,
      );

      this.pushToast(
        `Mini-Boss Defeated: ${enemy.name}!`,
        'Forward progress gate unsealed!',
        '#facc15',
        4200,
      );

      if (enemy.weaponDrop) {
        this.drops.push({
          id: `drop_weapon_${enemy.id}`,
          kind: 'equipment',
          x: enemy.x,
          y: enemy.y,
          z: enemy.z,
          amount: 1,
          equipmentItem: enemy.weaponDrop,
          label: enemy.weaponDrop.name,
          spawnAnimMs: 320,
          bobPhase: 0,
          collected: false,
        });
      }
    }

    const effectiveDropTable =
      !this.rareDropBoosted && this.map.data.dropTableOverride === 'bolide_scar'
        ? BOLIDE_SCAR_DROP_TABLE
        : this.dropTable;
    const newDrops = rollEnemyDrops(enemy.x, enemy.y, enemy.z, effectiveDropTable);
    this.drops.push(...newDrops);

    // Check if this enemy drops a canonical Dungeon Boss Prize / Artifact
    const bossPrize = BOSS_PRIZES[enemy.id];
    if (bossPrize && awardDungeonArtifact(this.dungeonState, bossPrize.dungeonId, bossPrize.artifact, true)) {
      this.sfx.play('pickup_rare');
      this.spawnFloatingText(enemy.x, enemy.y - 18, enemy.z, 'ARTIFACT!', '#fde047');
      this.pushToast(
        `Boss Artifact Claimed: ${bossPrize.artifact}`,
        `Recorded in ${this.map.data.name} Dungeon Inventory`,
        '#facc15',
        4500,
      );
    }
  }

  private collectDrop(drop: DropEntity): void {
    if (drop.collected) return;
    drop.collected = true;

    switch (drop.kind) {
      case 'gold':
        this.sfx.play('pickup_common');
        this.playerState.gold += drop.amount;
        this.spawnFloatingText(drop.x, drop.y, drop.z, `+${drop.amount} G`, '#facc15');
        break;

      case 'meteor':
        this.sfx.play('pickup_rare');
        this.playerState.rareDrops.meteors += drop.amount;
        this.spawnFloatingText(drop.x, drop.y, drop.z, 'METEOR!', '#fb923c');
        this.pushToast(
          'Rare Drop: Meteor!',
          `Meteors collected: ${this.playerState.rareDrops.meteors}`,
          '#f97316',
          3600,
        );
        break;

      case 'astralOrb':
        this.sfx.play('pickup_rare');
        this.playerState.rareDrops.astralOrbs += drop.amount;
        this.spawnFloatingText(drop.x, drop.y, drop.z, 'ASTRAL ORB!', '#c084fc');
        this.pushToast(
          'Ultra-Rare Drop: Astral Orb!',
          `Astral Orbs collected: ${this.playerState.rareDrops.astralOrbs}`,
          '#a855f7',
          4000,
        );
        break;

      case 'dungeonKey': {
        this.sfx.play('pickup_rare');
        this.collectedKeyIds.add(drop.id);
        const homeDungeon = drop.dungeonId ?? this.map.data.dungeonId;
        const count = addDungeonKey(this.dungeonState, homeDungeon);
        this.spawnFloatingText(drop.x, drop.y, drop.z, '+1 KEY', '#fde047');
        this.pushToast(
          'Dungeon Key Acquired!',
          `Scoped strictly to "${homeDungeon}" (Keys Held: ${count})`,
          '#fbbf24',
          3800,
        );
        break;
      }

      case 'salvage': {
        this.sfx.play('pickup_common');
        this.collectedSalvageIds.add(drop.id);
        const sid = drop.salvageId ?? drop.id;
        const total = addSalvage(this.playerState, sid, drop.amount);
        const name = drop.label ?? sid;
        this.spawnFloatingText(drop.x, drop.y, drop.z, `+${drop.amount} ${name}`, '#2dd4bf');
        this.pushToast(
          `Salvage Acquired: ${name}`,
          `Stored for Matter Printer (Held: ${total})`,
          '#2dd4bf',
          3600,
        );
        break;
      }

      case 'equipment': {
        const item = drop.equipmentItem;
        if (!item) break;
        this.sfx.play('pickup_rare');
        addOwnedEquipment(this.playerState, item);
        const equipped = equipItem(this.playerState, item);
        this.spawnFloatingText(drop.x, drop.y, drop.z, item.name, '#38bdf8');
        this.pushToast(
          `Weapon Acquired: ${item.name}!`,
          equipped
            ? `Equipped! ATK +${item.attackBonus}${item.naniteCost ? ` • ${item.naniteCost}% nanites/shot` : ''}`
            : `Stored in Inventory [I] — requires Level ${item.minLevel} to equip`,
          '#38bdf8',
          4600,
        );
        break;
      }
    }
  }

  /**
   * Tracks Mini-Boss engagement and ambient enemy spawning:
   * - Engaging a Mini-Boss immediately halts ALL new ambient spawns
   * - Any existing enemies already present during the approach remain alive & active
   */
  private updateMiniBossAndAmbientSpawns(dtMs: number): void {
    const miniBoss = this.enemies.find((e) => e.hp > 0 && e.isMiniBoss);
    if (miniBoss) {
      const engagedNow =
        miniBoss.aiState !== 'patrol' ||
        miniBoss.hp < miniBoss.maxHp ||
        (miniBoss.z === this.player.z &&
          Math.hypot(miniBoss.x - this.player.x, miniBoss.y - this.player.y) <=
            COMBAT_CONFIG.enemyAggroRangePx);
      if (engagedNow && !this.miniBossEngaged) {
        this.miniBossEngaged = true;
        this.pushToast(
          `Mini-Boss Engaged: ${miniBoss.name}`,
          'Ambient reinforcements halted! Retreat south to the exit if needed.',
          '#f59e0b',
          3800,
        );
      }
    } else {
      this.miniBossEngaged = false;
    }

    // Switch to boss-fight.mp3 when engaged with any Mini-Boss or Main Area Boss,
    // and smoothly crossfade back to the map's normal theme once defeated or disengaged.
    const anyBossEngaged = this.enemies.some((e) => {
      if (e.hp <= 0) return false;
      const isBoss = Boolean(e.isMiniBoss || BOSS_PRIZES[e.id]);
      if (!isBoss) return false;
      const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
      return (
        e.aiState !== 'patrol' ||
        (e.hp < e.maxHp && dist <= COMBAT_CONFIG.enemyAggroRangePx * 1.8) ||
        (e.z === this.player.z && dist <= COMBAT_CONFIG.enemyAggroRangePx)
      );
    });

    if (anyBossEngaged && !this.bossMusicActive) {
      this.bossMusicActive = true;
      this.music.playTrack('boss_fight');
    } else if (!anyBossEngaged && this.bossMusicActive) {
      this.bossMusicActive = false;
      this.music.playForMap(this.map.data.id, this.map.data.theme);
    }

    // Do NOT spawn new enemies while engaged with a Mini-Boss!
    if (this.miniBossEngaged) return;

    const cfg = this.map.data.ambientSpawns;
    if (!cfg || cfg.points.length === 0) return;

    this.ambientSpawnTimerMs += dtMs;
    if (this.ambientSpawnTimerMs < cfg.intervalMs) return;
    this.ambientSpawnTimerMs = 0;

    if (this.enemies.length >= cfg.maxActive) return;

    // Pick a spawn point away from the player
    const candidates = cfg.points.filter((pt) => {
      const pos = this.map.tileCenter(pt.tileX, pt.tileY);
      return Math.hypot(pos.x - this.player.x, pos.y - this.player.y) > 96;
    });
    if (candidates.length === 0) return;

    const chosen = candidates[this.nextAmbientEnemyId % candidates.length];
    const pos = this.map.tileCenter(chosen.tileX, chosen.tileY);
    const tpl = cfg.template;

    this.enemies.push({
      id: `ambient_${this.map.data.id}_${this.nextAmbientEnemyId++}`,
      name: tpl.name,
      archetype: tpl.archetype,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      z: chosen.z,
      facing: 'down',
      radius: 10,
      hp: tpl.hp,
      maxHp: tpl.hp,
      attack: tpl.attack,
      defense: tpl.defense ?? 1,
      xpReward: tpl.xpReward,
      speed: tpl.speed ?? 62,
      spawnX: pos.x,
      spawnY: pos.y,
      patrolRadiusPx: tpl.patrolRadiusPx ?? 60,
      patrolTargetX: pos.x,
      patrolTargetY: pos.y,
      patrolWaitMs: 250,
      aiState: 'patrol',
      stateTimerMs: 0,
      lungeDirX: 0,
      lungeDirY: 0,
      hitFlashMs: 0,
      hitStunMs: 0,
      knockbackVx: 0,
      knockbackVy: 0,
      hop: createIdleHop(),
      animTime: 0,
    });
  }

  private openChest(chest: ChestEntity): void {
    chest.opened = true;
    this.openedChestIds.add(chest.id);
    this.sfx.play('chest_open');
    const reward = chest.reward;

    if (reward.kind === 'equipment') {
      const equipped = equipItem(this.playerState, reward.item);
      this.spawnFloatingText(chest.x, chest.y, chest.z, reward.item.name, '#38bdf8');
      this.pushToast(
        `Chest Opened: ${reward.item.name}`,
        equipped
          ? `Equipped! ATK +${reward.item.attackBonus} DEF +${reward.item.defenseBonus}`
          : `Requires LV ${reward.item.minLevel} to equip`,
        '#38bdf8',
        4000,
      );
    } else if (reward.kind === 'astralOrb') {
      this.playerState.rareDrops.astralOrbs += reward.amount;
      this.spawnFloatingText(chest.x, chest.y, chest.z, `+${reward.amount} ASTRAL ORB`, '#c084fc');
      this.pushToast(
        `Chest Opened: ${reward.amount}x Astral Orb!`,
        `Total Astral Orbs: ${this.playerState.rareDrops.astralOrbs}`,
        '#a855f7',
        4000,
      );
    } else if (reward.kind === 'meteor') {
      this.playerState.rareDrops.meteors += reward.amount;
      this.spawnFloatingText(chest.x, chest.y, chest.z, `+${reward.amount} METEOR`, '#fb923c');
      this.pushToast(
        `Chest Opened: ${reward.amount}x Meteor!`,
        `Total Meteors: ${this.playerState.rareDrops.meteors}`,
        '#f97316',
        3600,
      );
    } else if (reward.kind === 'salvage') {
      const total = addSalvage(this.playerState, reward.salvageId, reward.amount);
      this.spawnFloatingText(chest.x, chest.y, chest.z, `+${reward.amount} ${reward.name}`, '#2dd4bf');
      this.pushToast(
        `Salvage Cache: ${reward.name}`,
        `Held: ${total} (use at Staging Village Matter Printer)`,
        '#2dd4bf',
        3800,
      );
    }
  }

  private respawnPlayer(): void {
    this.sfx.setFootstepLoop(null);
    this.sfx.play('player_defeat');
    this.playerState.stats.hp = this.playerState.stats.maxHp;
    this.loadMap('village_charterdown', {
      tileX: 16,
      tileY: 14,
      z: 0,
      facing: 'down',
    });
    this.player.iFramesMs = 1200;
    this.player.hitStunMs = 0;
    this.player.spinChargeMs = 0;
    this.player.spinCooldownMs = 0;

    this.pushToast(
      'Defeated — Returned to Town',
      'Respawned in the center of Charterdown Square with full HP',
      '#f87171',
      3400,
    );
  }

  private cleanupDeadEntities(dtMs: number): void {
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    this.projectiles = this.projectiles.filter((p) => p.alive);
    this.drops = this.drops.filter((d) => !d.collected);

    for (const ft of this.floatingTexts) {
      ft.ageMs += dtMs;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.ageMs < ft.lifetimeMs);

    for (const t of this.toasts) {
      t.ageMs += dtMs;
    }
    this.toasts = this.toasts.filter((t) => t.ageMs < t.lifetimeMs);
  }

  private spawnFloatingText(
    x: number,
    y: number,
    z: 0 | 1 | 2,
    text: string,
    color: string,
  ): void {
    this.floatingTexts.push({
      id: `ft_${nextUiId++}`,
      x,
      y,
      z,
      text,
      color,
      ageMs: 0,
      lifetimeMs: 850,
    });
  }

  private pushToast(
    title: string,
    subtitle: string | undefined,
    accentColor: string,
    lifetimeMs = 3200,
  ): void {
    // Refresh existing active toast with the same title instead of stacking duplicate dialog boxes
    const existing = this.toasts.find((t) => t.title === title);
    if (existing) {
      existing.subtitle = subtitle;
      existing.accentColor = accentColor;
      existing.ageMs = 0;
      existing.lifetimeMs = lifetimeMs;
      return;
    }
    this.toasts.push({
      id: `toast_${nextUiId++}`,
      title,
      subtitle,
      accentColor,
      ageMs: 0,
      lifetimeMs,
    });
  }

  private getCurrentInteractPrompt(): string | null {
    const p = this.player;

    const nearbyReadable = this.findNearbyReadable();
    if (nearbyReadable) {
      const doc = getLocalizedLore(nearbyReadable.loreId);
      return t('prompt.read', { kind: t(`kind.${nearbyReadable.kind}`), title: doc.title });
    }

    const nearbyNpc = this.findNearbyNpc();
    if (nearbyNpc) {
      const action =
        nearbyNpc.role === 'matter_printer'
          ? 'Use Matter Printer'
          : nearbyNpc.role === 'orb_factory'
            ? 'Orb Factory (5 Meteors → 1 Orb)'
            : nearbyNpc.role === 'boat_dock'
              ? 'River Ferry / Repair'
              : nearbyNpc.role === 'rail_crew'
                ? 'Colonial Railroad'
                : nearbyNpc.role === 'survey_tower'
                  ? 'Ping Survey Tower (3×3 Map)'
                  : nearbyNpc.role === 'bounty_giver'
                    ? 'Bounty Contract'
                    : nearbyNpc.role === 'grazer_animal'
                      ? 'Tag / Inspect Grazer'
                      : nearbyNpc.role === 'home_bed'
                        ? 'Rest (Free Full HP)'
                        : nearbyNpc.role === 'field_kitchen'
                          ? 'Field Kitchen (Buy Rations)'
                          : nearbyNpc.role === 'fuel_vendor'
                            ? 'Refuel & Bunk Station'
                            : nearbyNpc.role === 'relay_console'
                              ? 'Activate Lattice Relay'
                              : 'Talk';
      return `[E] ${nearbyNpc.name} — ${action}`;
    }

    const nearbySwitch = this.map.findNearbySwitch(p.x, p.y, p.z);
    if (
      nearbySwitch &&
      (nearbySwitch.toggleable ||
        !this.map.isSwitchTriggered(nearbySwitch.switchId, nearbySwitch.dungeonId, this.dungeonState))
    ) {
      return `[E] Flip Switch: ${nearbySwitch.label}`;
    }

    const nearbyDoor = this.map.findNearbyLockedDoor(
      p.x,
      p.y,
      p.z,
      p.facing,
      this.dungeonState,
      this.playerState.keyTools,
    );
    if (nearbyDoor) {
      if (nearbyDoor.requiredKeyTool) {
        const reqName = nearbyDoor.requiredKeyToolName ?? nearbyDoor.requiredKeyTool;
        return `Sealed Bulkhead — Requires ${reqName} [E]`;
      }
      if (nearbyDoor.requiresMiniBossDefeated) {
        return `Mini-Boss Gate — Defeat Area Mini-Boss to Advance`;
      }
      if (nearbyDoor.requiredSwitchId) {
        return `Sealed Bulkhead — Flip Busbar Breaker Switch`;
      }
      const keys = this.dungeonState[nearbyDoor.dungeonId]?.keysHeld ?? 0;
      return keys > 0
        ? `[E] Unlock Door (Uses 1 Key • Held: ${keys})`
        : `Locked Door — Needs "${nearbyDoor.dungeonId}" Key`;
    }

    const { tx, ty } = this.map.worldToTile(p.x, p.y);
    const cell = this.map.getTile(tx, ty, p.z);
    if (cell.kind === 'ledge') {
      return `One-Way Ledge — Move Down to Hop to z = ${p.z - 1}`;
    }

    for (const chest of this.chests) {
      if (!chest.opened && chest.z === p.z && Math.hypot(chest.x - p.x, chest.y - p.y) <= TILE_SIZE) {
        return `[E] Open Cache Chest`;
      }
    }

    // Hint nearby portal label when standing adjacent
    for (const portal of this.map.data.portals ?? []) {
      if (portal.z !== p.z) continue;
      const cx = (portal.tileX + (portal.width ?? 1) / 2) * TILE_SIZE;
      const cy = (portal.tileY + (portal.height ?? 1) / 2) * TILE_SIZE;
      if (Math.hypot(cx - p.x, cy - p.y) <= TILE_SIZE * 1.5) {
        return `Step on Pad: ${portal.label}`;
      }
    }

    return null;
  }

  private renderFrame(): void {
    this.renderer.renderWorld(this.ctx, this.viewportCssWidth, this.viewportCssHeight, {
      map: this.map,
      camera: this.camera,
      player: this.player,
      playerState: this.playerState,
      dungeonState: this.dungeonState,
      enemies: this.enemies,
      npcs: this.npcs,
      readables: this.readables,
      projectiles: this.projectiles,
      enemyOrdnance: this.enemyOrdnance,
      drops: this.drops,
      chests: this.chests,
      floatingTexts: this.floatingTexts,
      spallationBlindAlpha: this.spallationBlindAlpha,
      timeSec: this.elapsedSec,
    });

    const modalOrMenuOpen =
      this.titleScreenOpen ||
      this.pauseScreenOpen ||
      this.shopScreenOpen ||
      this.ferryScreenOpen ||
      this.victoryScreenOpen ||
      this.activeModal !== null ||
      this.activeMarquee !== null;
    const rawPrompt = modalOrMenuOpen ? null : this.getCurrentInteractPrompt();
    const displayPrompt = formatInteractPrompt(rawPrompt, this.compactMode);

    if (
      this.onInteractPromptChangeCallback &&
      (displayPrompt !== this.lastEmittedInteractPrompt ||
        this.compactMode !== this.lastEmittedCompact)
    ) {
      this.lastEmittedInteractPrompt = displayPrompt;
      this.lastEmittedCompact = this.compactMode;
      this.onInteractPromptChangeCallback(displayPrompt, this.compactMode);
    }

    this.hud.render(this.ctx, this.viewportCssWidth, this.viewportCssHeight, {
      playerState: this.playerState,
      playerZ: this.player.z,
      dungeonId: this.map.data.dungeonId,
      dungeonState: this.dungeonState,
      enemiesRemaining: this.enemies.length,
      toasts: this.toasts,
      dungeonTitleBanner: this.dungeonTitleBanner,
      activeModal: this.activeModal,
      activeMarquee: this.activeMarquee,
      uiTimeSec: this.uiElapsedSec,
      interactPrompt: displayPrompt,
      hideCanvasInteractPrompt: Boolean(this.onInteractPromptChangeCallback),
      touchDebug: this.input.getTouchDebugState(),
      inputConfig: INPUT_CONFIG,
      fps: this.fps,
      compactMode: this.compactMode,
      safeInsets: this.safeInsets,
    });
  }
}

let safeAreaProbe: HTMLDivElement | null = null;

function readSafeAreaInsets(): SafeAreaInsets {
  if (typeof document === 'undefined' || !document.body) {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  if (!safeAreaProbe) {
    safeAreaProbe = document.createElement('div');
    safeAreaProbe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) ' +
      'env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
    document.body.appendChild(safeAreaProbe);
  }
  const style = getComputedStyle(safeAreaProbe);
  const parse = (val: string): number => {
    const n = Number.parseFloat(val);
    return Number.isFinite(n) ? n : 0;
  };
  return {
    top: parse(style.paddingTop),
    right: parse(style.paddingRight),
    bottom: parse(style.paddingBottom),
    left: parse(style.paddingLeft),
  };
}
