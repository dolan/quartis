/// <reference types="vite/client" />
import type { RegionTheme } from '../types/world.ts';

export type AreaMusicTrack =
  | 'title'
  | 'terrelsa'
  | 'coastal'
  | 'mountains'
  | 'rocky_plains'
  | 'safe_town'
  | 'boss_fight'
  | 'stratoa'
  | 'aquatis'
  | 'magmasa'
  | 'quartis';

const TRACK_FILES: Record<AreaMusicTrack, string> = {
  title: 'assets/music/quartis-theme-song.mp3',
  terrelsa: 'assets/music/terrelsa.mp3',
  coastal: 'assets/music/coastal.mp3',
  mountains: 'assets/music/mountains.mp3',
  rocky_plains: 'assets/music/rocky-plains.mp3',
  safe_town: 'assets/music/safe-town.mp3',
  boss_fight: 'assets/music/boss-fight.mp3',
  stratoa: 'assets/music/stratoa.mp3',
  aquatis: 'assets/music/aquatis.mp3',
  magmasa: 'assets/music/magmasa.mp3',
  quartis: 'assets/music/quartis.mp3',
};

const MUTE_STORAGE_KEY = 'quartis.music.muted';
const VOLUME_STORAGE_KEY = 'quartis.music.volume';
const DEFAULT_VOLUME = 0.45;
const FADE_DURATION_MS = 650;
const FADE_STEP_MS = 40;

function musicAssetUrl(relativePath: string): string {
  const rawBase =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : './';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${base}${relativePath.replace(/^\/+/, '')}`;
}

/**
 * Resolves the area background music track for a given map ID and theme.
 * Note: `quartis-theme-song.mp3` is intentionally reserved for the future title screen.
 */
export function resolveMusicTrackForMap(mapId: string, theme?: RegionTheme): AreaMusicTrack {
  // 1. Dungeons & their annexes
  if (mapId.startsWith('stratoa') || theme === 'stratoa') return 'stratoa';
  if (mapId.startsWith('aquatis') || theme === 'aquatis') return 'aquatis';
  if (mapId.startsWith('magmasa') || theme === 'magmasa') return 'magmasa';
  if (
    mapId.startsWith('quartis') ||
    mapId.startsWith('dead_drop') ||
    theme === 'quartis' ||
    (theme === 'dead_drop' && !mapId.startsWith('ow_'))
  ) {
    return 'quartis';
  }
  // 2. Safe villages & building interiors
  if (
    theme === 'terresla_village' ||
    theme === 'interior' ||
    mapId.startsWith('village_') ||
    mapId.startsWith('int_')
  ) {
    return 'safe_town';
  }
  // 3. Contiguous Terresla Overworld macro-regions:
  // - Eastern watery wetlands & Aquatis coastline -> coastal.mp3
  if (theme === 'terresla_wetland') {
    return 'coastal';
  }
  // - Northern volcanic rim, The Flank mountains & Dead Drop highlands -> mountains.mp3
  if (theme === 'terresla_mountain' || theme === 'terresla_volcanic' || theme === 'dead_drop') {
    return 'mountains';
  }
  // - Southern & central rocky badlands and karst plains -> rocky-plains.mp3
  if (theme === 'terresla_badlands' || theme === 'terresla_karst') {
    return 'rocky_plains';
  }
  // - Central Amber Grasslands & Canopy Forests -> terrelsa.mp3
  return 'terrelsa';
}

function readStoredMuted(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeStoredMuted(muted: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
    }
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

function readStoredVolume(): number {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_VOLUME;
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (!raw) return DEFAULT_VOLUME;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_VOLUME;
    return Math.max(0, Math.min(1, parsed));
  } catch {
    return DEFAULT_VOLUME;
  }
}

function writeStoredVolume(vol: number): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(Math.max(0, Math.min(1, vol))));
    }
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

/**
 * Zero-dependency HTML5 Audio region music controller with:
 * - Seamless continuity across same-region map transitions (e.g. Terresla sectors & villages)
 * - Smooth crossfade when entering a different underworld
 * - Automatic first-gesture autoplay unlock for Desktop, iOS Safari & Android Chrome
 * - Persistent mute toggle & safe headless Node no-op fallback
 */
export class MusicManager {
  private currentTrack: AreaMusicTrack | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private fadingAudio: HTMLAudioElement | null = null;
  private fadeTimerId: number | null = null;
  private muted: boolean = readStoredMuted();
  private unlocked = false;
  private volume = readStoredVolume();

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
    this.clearFadeTimer();
    this.stopAudio(this.activeAudio);
    this.stopAudio(this.fadingAudio);
    this.activeAudio = null;
    this.fadingAudio = null;
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.onFirstGestureBound);
      window.removeEventListener('keydown', this.onFirstGestureBound);
      window.removeEventListener('touchstart', this.onFirstGestureBound);
    }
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
    if (this.activeAudio && !this.muted && this.fadeTimerId === null) {
      this.activeAudio.volume = clamped;
    }
  }

  getCurrentTrack(): AreaMusicTrack | null {
    return this.currentTrack;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    writeStoredMuted(muted);

    if (muted) {
      this.clearFadeTimer();
      this.stopAudio(this.fadingAudio);
      this.fadingAudio = null;
      if (this.activeAudio) {
        this.activeAudio.pause();
      }
      return;
    }

    // Unmuting counts as user interaction; resume or start current track
    this.unlocked = true;
    if (this.activeAudio) {
      this.activeAudio.volume = this.volume;
      void this.activeAudio.play().catch(() => {});
    } else if (this.currentTrack) {
      this.startTrack(this.currentTrack, false);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playTrack(nextTrack: AreaMusicTrack): void {
    if (nextTrack === this.currentTrack) {
      // Same theme: keep playing seamlessly without restarting
      if (!this.muted && this.unlocked && this.activeAudio && this.activeAudio.paused) {
        void this.activeAudio.play().catch(() => {});
      }
      return;
    }

    const hadPrevious = this.currentTrack !== null;
    this.currentTrack = nextTrack;
    this.startTrack(nextTrack, hadPrevious);
  }

  playForMap(mapId: string, theme?: RegionTheme): void {
    this.playTrack(resolveMusicTrackForMap(mapId, theme));
  }

  private handleFirstGesture(): void {
    if (this.unlocked) return;
    this.unlocked = true;

    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.onFirstGestureBound);
      window.removeEventListener('keydown', this.onFirstGestureBound);
      window.removeEventListener('touchstart', this.onFirstGestureBound);
    }

    if (this.muted || !this.currentTrack) return;

    if (this.activeAudio) {
      if (this.activeAudio.paused) {
        this.activeAudio.volume = this.volume;
        void this.activeAudio.play().catch(() => {});
      }
    } else {
      this.startTrack(this.currentTrack, false);
    }
  }

  private startTrack(track: AreaMusicTrack, crossfade: boolean): void {
    if (typeof Audio === 'undefined') return;

    this.clearFadeTimer();
    this.stopAudio(this.fadingAudio);
    this.fadingAudio = null;

    const url = musicAssetUrl(TRACK_FILES[track]);
    const nextAudio = new Audio(url);
    nextAudio.loop = true;
    nextAudio.preload = 'auto';

    if (this.muted) {
      this.stopAudio(this.activeAudio);
      this.activeAudio = nextAudio;
      nextAudio.volume = this.volume;
      return;
    }

    const prevAudio = this.activeAudio;
    this.activeAudio = nextAudio;

    if (crossfade && prevAudio && !prevAudio.paused) {
      this.fadingAudio = prevAudio;
      nextAudio.volume = 0;
      void nextAudio.play().catch(() => {});

      const steps = Math.max(1, Math.round(FADE_DURATION_MS / FADE_STEP_MS));
      const startPrevVol = prevAudio.volume;
      let step = 0;

      this.fadeTimerId = window.setInterval(() => {
        step += 1;
        const t = Math.min(1, step / steps);
        if (this.fadingAudio) {
          this.fadingAudio.volume = Math.max(0, startPrevVol * (1 - t));
        }
        if (this.activeAudio === nextAudio) {
          nextAudio.volume = Math.min(this.volume, this.volume * t);
        }
        if (t >= 1) {
          this.clearFadeTimer();
          this.stopAudio(this.fadingAudio);
          this.fadingAudio = null;
        }
      }, FADE_STEP_MS);
    } else {
      this.stopAudio(prevAudio);
      nextAudio.volume = this.volume;
      void nextAudio.play().catch(() => {});
    }
  }

  private clearFadeTimer(): void {
    if (this.fadeTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.fadeTimerId);
      this.fadeTimerId = null;
    }
  }

  private stopAudio(audio: HTMLAudioElement | null): void {
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // Ignore media teardown errors
    }
  }
}
