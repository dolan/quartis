/// <reference types="vite/client" />
import type { RegionTheme } from '../types/world.ts';

export type SfxId =
  | 'melee_swing'
  | 'step_aquatis'
  | 'enemy_hit'
  | 'player_hit_beam'
  | 'player_hit_bite'
  | 'player_hit_touch'
  | 'heal_life'
  | 'level_up'
  | 'spin_cleave'
  | 'spin_charge_ready'
  | 'particle_beam_fire'
  | 'low_nanites'
  | 'boomerang_throw'
  | 'enemy_kill'
  | 'ledge_hop'
  | 'step_overworld'
  | 'step_dungeon_stone'
  | 'portal_transition'
  | 'hazard_dielectric_arc'
  | 'hazard_quench_spike'
  | 'hazard_spallation'
  | 'hazard_hysteresis'
  | 'breaker_switch'
  | 'door_unlock'
  | 'door_locked'
  | 'chest_open'
  | 'pickup_common'
  | 'pickup_rare'
  | 'matter_printer_craft'
  | 'shop_buy_refuel'
  | 'lore_archive_page'
  | 'player_defeat'
  | 'save_ledger'
  | 'weapon_switch'
  | 'lattice_relay_ping';

export type FootstepSurface = 'aquatis' | 'overworld' | 'stone';

export const SFX_FILES: Record<SfxId, string> = {
  melee_swing: 'assets/sfx/melee-swing.mp3',
  step_aquatis: 'assets/sfx/step-aquatis.mp3',
  enemy_hit: 'assets/sfx/enemy-hit.mp3',
  player_hit_beam: 'assets/sfx/player-hit-beam.mp3',
  player_hit_bite: 'assets/sfx/player-hit-bite.mp3',
  player_hit_touch: 'assets/sfx/player-hit-touch.mp3',
  heal_life: 'assets/sfx/heal-life.mp3',
  level_up: 'assets/sfx/level-up.mp3',
  spin_cleave: 'assets/sfx/spin-cleave.mp3',
  spin_charge_ready: 'assets/sfx/spin-charge-ready.mp3',
  particle_beam_fire: 'assets/sfx/particle-beam-fire.mp3',
  low_nanites: 'assets/sfx/low-nanites.mp3',
  boomerang_throw: 'assets/sfx/boomerang-throw.mp3',
  enemy_kill: 'assets/sfx/enemy-kill.mp3',
  ledge_hop: 'assets/sfx/ledge-hop.mp3',
  step_overworld: 'assets/sfx/step-overworld.mp3',
  step_dungeon_stone: 'assets/sfx/step-dungeon-stone.mp3',
  portal_transition: 'assets/sfx/portal-transition.mp3',
  hazard_dielectric_arc: 'assets/sfx/hazard-dielectric-arc.mp3',
  hazard_quench_spike: 'assets/sfx/hazard-quench-spike.mp3',
  hazard_spallation: 'assets/sfx/hazard-spallation.mp3',
  hazard_hysteresis: 'assets/sfx/hazard-hysteresis.mp3',
  breaker_switch: 'assets/sfx/breaker-switch.mp3',
  door_unlock: 'assets/sfx/door-unlock.mp3',
  door_locked: 'assets/sfx/door-locked.mp3',
  chest_open: 'assets/sfx/chest-open.mp3',
  pickup_common: 'assets/sfx/pickup-common.mp3',
  pickup_rare: 'assets/sfx/pickup-rare.mp3',
  matter_printer_craft: 'assets/sfx/matter-printer-craft.mp3',
  shop_buy_refuel: 'assets/sfx/shop-buy-refuel.mp3',
  lore_archive_page: 'assets/sfx/lore-archive-page.mp3',
  player_defeat: 'assets/sfx/player-defeat.mp3',
  save_ledger: 'assets/sfx/save-ledger.mp3',
  weapon_switch: 'assets/sfx/weapon-switch.mp3',
  lattice_relay_ping: 'assets/sfx/lattice-relay-ping.mp3',
};

const FOOTSTEP_SFX: Record<FootstepSurface, SfxId> = {
  aquatis: 'step_aquatis',
  overworld: 'step_overworld',
  stone: 'step_dungeon_stone',
};

/** Per-cue gain mix & optional pitch jitter so combat and ambience sit cleanly together. */
const SFX_MIX: Record<SfxId, { gain: number; jitter?: number; minIntervalMs?: number }> = {
  melee_swing: { gain: 0.72, jitter: 0.06, minIntervalMs: 70 },
  step_aquatis: { gain: 0.42 },
  step_overworld: { gain: 0.36 },
  step_dungeon_stone: { gain: 0.4 },
  enemy_hit: { gain: 0.78, jitter: 0.07, minIntervalMs: 55 },
  player_hit_beam: { gain: 0.85, jitter: 0.04, minIntervalMs: 120 },
  player_hit_bite: { gain: 0.85, jitter: 0.05, minIntervalMs: 120 },
  player_hit_touch: { gain: 0.82, jitter: 0.05, minIntervalMs: 120 },
  heal_life: { gain: 0.78, minIntervalMs: 150 },
  level_up: { gain: 0.9, minIntervalMs: 400 },
  spin_cleave: { gain: 0.88, minIntervalMs: 200 },
  spin_charge_ready: { gain: 0.65, minIntervalMs: 250 },
  particle_beam_fire: { gain: 0.76, jitter: 0.04, minIntervalMs: 80 },
  low_nanites: { gain: 0.72, minIntervalMs: 320 },
  boomerang_throw: { gain: 0.68, jitter: 0.05, minIntervalMs: 120 },
  enemy_kill: { gain: 0.82, jitter: 0.06, minIntervalMs: 70 },
  ledge_hop: { gain: 0.7, minIntervalMs: 180 },
  portal_transition: { gain: 0.65, minIntervalMs: 350 },
  hazard_dielectric_arc: { gain: 0.82, minIntervalMs: 220 },
  hazard_quench_spike: { gain: 0.82, minIntervalMs: 220 },
  hazard_spallation: { gain: 0.78, minIntervalMs: 260 },
  hazard_hysteresis: { gain: 0.76, minIntervalMs: 260 },
  breaker_switch: { gain: 0.88, minIntervalMs: 250 },
  door_unlock: { gain: 0.86, minIntervalMs: 250 },
  door_locked: { gain: 0.65, minIntervalMs: 450 },
  chest_open: { gain: 0.84, minIntervalMs: 250 },
  pickup_common: { gain: 0.64, jitter: 0.08, minIntervalMs: 45 },
  pickup_rare: { gain: 0.88, minIntervalMs: 200 },
  matter_printer_craft: { gain: 0.86, minIntervalMs: 300 },
  shop_buy_refuel: { gain: 0.76, minIntervalMs: 180 },
  lore_archive_page: { gain: 0.62, jitter: 0.04, minIntervalMs: 110 },
  player_defeat: { gain: 0.9, minIntervalMs: 600 },
  save_ledger: { gain: 0.78, minIntervalMs: 250 },
  weapon_switch: { gain: 0.7, minIntervalMs: 120 },
  lattice_relay_ping: { gain: 0.9, minIntervalMs: 400 },
};

const PRELOAD_CORE_SFX: readonly SfxId[] = [
  'melee_swing',
  'enemy_hit',
  'enemy_kill',
  'player_hit_touch',
  'player_hit_bite',
  'player_hit_beam',
  'step_overworld',
  'step_dungeon_stone',
  'step_aquatis',
  'pickup_common',
  'pickup_rare',
  'heal_life',
  'level_up',
];

const SFX_MUTE_STORAGE_KEY = 'quartis.sfx.muted';
const SFX_VOLUME_STORAGE_KEY = 'quartis.sfx.volume';
const DEFAULT_SFX_VOLUME = 0.7;

function sfxAssetUrl(relativePath: string): string {
  const rawBase =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : './';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${base}${relativePath.replace(/^\/+/, '')}`;
}

/**
 * Resolves the appropriate walking footstep loop for a map/region.
 * Aquatis uses cavernous wet-concrete echo footsteps; other dungeons, villages,
 * and interiors use stone/basalt boots; Terresla frontiers use dirt & grass.
 */
export function resolveFootstepSurfaceForMap(
  mapId: string,
  theme?: RegionTheme,
): FootstepSurface {
  if (mapId === 'aquatis' || theme === 'aquatis') {
    return 'aquatis';
  }
  if (
    mapId === 'stratoa' ||
    mapId === 'magmasa' ||
    mapId === 'quartis' ||
    mapId === 'quartis_depths' ||
    mapId === 'dead_drop' ||
    mapId.startsWith('village_') ||
    mapId.startsWith('int_') ||
    theme === 'stratoa' ||
    theme === 'magmasa' ||
    theme === 'quartis' ||
    theme === 'dead_drop' ||
    theme === 'terresla_village' ||
    theme === 'interior' ||
    theme === 'terresla_mountain' ||
    theme === 'terresla_karst' ||
    theme === 'test_courtyard'
  ) {
    return 'stone';
  }
  return 'overworld';
}

function readStoredMuted(): boolean {
  try {
    return (
      typeof localStorage !== 'undefined' && localStorage.getItem(SFX_MUTE_STORAGE_KEY) === 'true'
    );
  } catch {
    return false;
  }
}

function writeStoredMuted(muted: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SFX_MUTE_STORAGE_KEY, String(muted));
    }
  } catch {
    // Ignore storage errors
  }
}

function readStoredVolume(): number {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_SFX_VOLUME;
    const raw = localStorage.getItem(SFX_VOLUME_STORAGE_KEY);
    if (!raw) return DEFAULT_SFX_VOLUME;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_SFX_VOLUME;
    return Math.max(0, Math.min(1, parsed));
  } catch {
    return DEFAULT_SFX_VOLUME;
  }
}

function writeStoredVolume(vol: number): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SFX_VOLUME_STORAGE_KEY, String(Math.max(0, Math.min(1, vol))));
    }
  } catch {
    // Ignore storage errors
  }
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Zero-dependency Web Audio API sound effects manager with:
 * - Decoded AudioBuffer caching for zero-latency polyphonic one-shots
 * - Seamless looping footstep track with smooth fade-in/out on start/stop
 * - Automatic first-gesture AudioContext unlock & safe headless Node no-op fallback
 * - Persistent SFX mute & volume controls
 */
export class SfxManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private readonly buffers = new Map<SfxId, AudioBuffer>();
  private readonly pendingLoads = new Map<SfxId, Promise<AudioBuffer | null>>();
  private readonly lastPlayedAtMs = new Map<SfxId, number>();

  private muted: boolean = readStoredMuted();
  private volume: number = readStoredVolume();
  private unlocked = false;

  // Seamless looping footstep state
  private desiredFootstepSurface: FootstepSurface | null = null;
  private activeFootstepSurface: FootstepSurface | null = null;
  private footstepSource: AudioBufferSourceNode | null = null;
  private footstepGain: GainNode | null = null;
  private footstepRequestToken = 0;

  private readonly onFirstGestureBound: () => void;

  constructor() {
    this.onFirstGestureBound = this.handleFirstGesture.bind(this);
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.onFirstGestureBound, { passive: true });
      window.addEventListener('keydown', this.onFirstGestureBound, { passive: true });
      window.addEventListener('touchstart', this.onFirstGestureBound, { passive: true });
    }
  }

  destroy(): void {
    this.stopFootstepsImmediate();
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.onFirstGestureBound);
      window.removeEventListener('keydown', this.onFirstGestureBound);
      window.removeEventListener('touchstart', this.onFirstGestureBound);
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
    this.buffers.clear();
    this.pendingLoads.clear();
  }

  isMuted(): boolean {
    return this.muted;
  }

  getVolume(): number {
    return this.volume;
  }

  setVolume(nextVolume: number): void {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    this.volume = clamped;
    writeStoredVolume(clamped);
    this.syncMasterGain();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    writeStoredMuted(muted);
    this.syncMasterGain();
    if (muted) {
      this.stopFootstepsImmediate();
    } else {
      this.unlocked = true;
      this.ensureContext();
      if (this.desiredFootstepSurface) {
        const surf = this.desiredFootstepSurface;
        this.activeFootstepSurface = null;
        this.startFootstepLoop(surf);
      }
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Plays a one-shot SFX with polyphony, per-cue mix balance, subtle pitch jitter,
   * and optional spam throttling.
   */
  play(id: SfxId, volumeMultiplier = 1): void {
    if (this.muted || this.volume <= 0) return;
    if (typeof window === 'undefined') return;

    const mix = SFX_MIX[id];
    const now = performance.now();
    if (mix.minIntervalMs) {
      const prev = this.lastPlayedAtMs.get(id) ?? -Infinity;
      if (now - prev < mix.minIntervalMs) return;
    }
    this.lastPlayedAtMs.set(id, now);

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      this.playHtmlAudioFallback(id, mix.gain * volumeMultiplier);
      return;
    }

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const cached = this.buffers.get(id);
    if (cached) {
      this.playBuffer(ctx, cached, mix.gain * volumeMultiplier, mix.jitter ?? 0);
      return;
    }

    void this.loadBuffer(id).then((buffer) => {
      if (!buffer || this.muted || !this.ctx || !this.masterGain) return;
      // Avoid delayed playback if the fetch took too long for fast combat cues
      if (performance.now() - now > 450) return;
      this.playBuffer(this.ctx, buffer, mix.gain * volumeMultiplier, mix.jitter ?? 0);
    });
  }

  /**
   * Updates the continuous walking footstep loop. Pass `null` when the player stops,
   * hops, or opens a modal/pause/title screen.
   */
  setFootstepLoop(surface: FootstepSurface | null): void {
    this.desiredFootstepSurface = surface;

    if (!surface || this.muted || this.volume <= 0 || !this.unlocked) {
      if (this.activeFootstepSurface !== null || this.footstepSource !== null) {
        this.fadeOutFootsteps();
      }
      return;
    }

    if (surface === this.activeFootstepSurface && this.footstepSource) {
      return;
    }

    this.startFootstepLoop(surface);
  }

  private handleFirstGesture(): void {
    if (this.unlocked) return;
    this.unlocked = true;

    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.onFirstGestureBound);
      window.removeEventListener('keydown', this.onFirstGestureBound);
      window.removeEventListener('touchstart', this.onFirstGestureBound);
    }

    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    // Warm up core SFX buffers in the background so first hits/swings have zero latency
    for (const id of PRELOAD_CORE_SFX) {
      void this.loadBuffer(id);
    }

    if (this.desiredFootstepSurface && !this.muted) {
      this.startFootstepLoop(this.desiredFootstepSurface);
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      return this.ctx;
    } catch {
      return null;
    }
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted ? 0 : this.volume;
    try {
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    } catch {
      this.masterGain.gain.value = target;
    }
  }

  private async loadBuffer(id: SfxId): Promise<AudioBuffer | null> {
    const existing = this.buffers.get(id);
    if (existing) return existing;

    const inflight = this.pendingLoads.get(id);
    if (inflight) return inflight;

    const ctx = this.ensureContext();
    if (!ctx || typeof fetch === 'undefined') return null;

    const promise = (async (): Promise<AudioBuffer | null> => {
      try {
        const resp = await fetch(sfxAssetUrl(SFX_FILES[id]));
        if (!resp.ok) return null;
        const arr = await resp.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        this.buffers.set(id, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.pendingLoads.delete(id);
      }
    })();

    this.pendingLoads.set(id, promise);
    return promise;
  }

  private playBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    gainLevel: number,
    jitter: number,
  ): void {
    if (!this.masterGain) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      if (jitter > 0) {
        src.playbackRate.value = 1 + (Math.random() * 2 - 1) * jitter;
      }

      const gain = ctx.createGain();
      gain.gain.value = Math.max(0, Math.min(1.25, gainLevel));

      src.connect(gain);
      gain.connect(this.masterGain);
      src.start();
    } catch {
      // Ignore Web Audio teardown/context errors
    }
  }

  private startFootstepLoop(surface: FootstepSurface): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const sfxId = FOOTSTEP_SFX[surface];
    const token = ++this.footstepRequestToken;
    this.stopFootstepsImmediate();
    this.activeFootstepSurface = surface;

    const startWithBuffer = (buffer: AudioBuffer) => {
      if (
        token !== this.footstepRequestToken ||
        this.desiredFootstepSurface !== surface ||
        this.muted ||
        !this.ctx ||
        !this.masterGain
      ) {
        return;
      }
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;

        const gain = this.ctx.createGain();
        const targetGain = SFX_MIX[sfxId].gain;
        const now = this.ctx.currentTime;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(targetGain, now + 0.06);

        src.connect(gain);
        gain.connect(this.masterGain);
        src.start();

        this.footstepSource = src;
        this.footstepGain = gain;
      } catch {
        // Ignore playback errors
      }
    };

    const cached = this.buffers.get(sfxId);
    if (cached) {
      startWithBuffer(cached);
    } else {
      void this.loadBuffer(sfxId).then((buf) => {
        if (buf) startWithBuffer(buf);
      });
    }
  }

  private fadeOutFootsteps(): void {
    this.footstepRequestToken += 1;
    this.activeFootstepSurface = null;
    const src = this.footstepSource;
    const gain = this.footstepGain;
    this.footstepSource = null;
    this.footstepGain = null;

    if (!src || !gain || !this.ctx) {
      try {
        src?.stop();
      } catch {
        // ignore
      }
      return;
    }

    try {
      const now = this.ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.08);
      src.stop(now + 0.09);
    } catch {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
  }

  private stopFootstepsImmediate(): void {
    this.activeFootstepSurface = null;
    const src = this.footstepSource;
    this.footstepSource = null;
    this.footstepGain = null;
    if (src) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
  }

  private playHtmlAudioFallback(id: SfxId, gainLevel: number): void {
    if (typeof Audio === 'undefined') return;
    try {
      const a = new Audio(sfxAssetUrl(SFX_FILES[id]));
      a.volume = Math.max(0, Math.min(1, gainLevel * this.volume));
      void a.play().catch(() => {});
    } catch {
      // Ignore audio errors
    }
  }
}
