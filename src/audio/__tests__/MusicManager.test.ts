import { describe, expect, it } from 'vitest';
import { MusicManager, resolveMusicTrackForMap } from '../MusicManager.ts';

describe('Area Music Routing & MusicManager', () => {
  it('routes Terresla overworld macro-regions to contiguous themes and safe villages/interiors to safe-town.mp3', () => {
    expect(resolveMusicTrackForMap('ow_D2', 'terresla_grassland')).toBe('terrelsa');
    expect(resolveMusicTrackForMap('ow_C1', 'terresla_forest')).toBe('terrelsa');
    expect(resolveMusicTrackForMap('ow_C5', 'terresla_wetland')).toBe('coastal');
    expect(resolveMusicTrackForMap('ow_A2', 'terresla_mountain')).toBe('mountains');
    expect(resolveMusicTrackForMap('ow_A5', 'terresla_volcanic')).toBe('mountains');
    expect(resolveMusicTrackForMap('ow_A7', 'dead_drop')).toBe('mountains');
    expect(resolveMusicTrackForMap('ow_E3', 'terresla_badlands')).toBe('rocky_plains');
    expect(resolveMusicTrackForMap('ow_F6', 'terresla_karst')).toBe('rocky_plains');
    expect(resolveMusicTrackForMap('village_charterdown', 'terresla_village')).toBe('safe_town');
    expect(resolveMusicTrackForMap('int_player_quarters', 'interior')).toBe('safe_town');
    expect(resolveMusicTrackForMap('village_locksmouth', 'terresla_village')).toBe('safe_town');
  });

  it('routes each underworld to its dedicated theme and never wires up quartis-theme-song', () => {
    expect(resolveMusicTrackForMap('stratoa', 'stratoa')).toBe('stratoa');
    expect(resolveMusicTrackForMap('aquatis', 'aquatis')).toBe('aquatis');
    expect(resolveMusicTrackForMap('magmasa', 'magmasa')).toBe('magmasa');
    expect(resolveMusicTrackForMap('quartis', 'quartis')).toBe('quartis');
    expect(resolveMusicTrackForMap('dead_drop', 'dead_drop')).toBe('quartis');
  });

  it('tracks current region safely in headless environments and supports title, boss_fight, volume & mute toggle', () => {
    const mm = new MusicManager();
    mm.playTrack('title');
    expect(mm.getCurrentTrack()).toBe('title');

    mm.playForMap('village_charterdown', 'terresla_village');
    expect(mm.getCurrentTrack()).toBe('safe_town');

    mm.playForMap('stratoa', 'stratoa');
    expect(mm.getCurrentTrack()).toBe('stratoa');

    mm.playTrack('boss_fight');
    expect(mm.getCurrentTrack()).toBe('boss_fight');

    mm.setVolume(0.75);
    expect(mm.getVolume()).toBeCloseTo(0.75, 5);
    mm.setVolume(1.5);
    expect(mm.getVolume()).toBe(1);

    const initialMuted = mm.isMuted();
    expect(mm.toggleMute()).toBe(!initialMuted);
    expect(mm.toggleMute()).toBe(initialMuted);

    mm.destroy();
  });
});
