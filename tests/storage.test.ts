import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearRecentlyViewed,
  loadFavourites,
  loadRecentlyViewed,
  loadRegionPreference,
  loadThemePreference,
  recordRecentlyViewed,
  saveRegionPreference,
  saveThemePreference,
  toggleFavouriteId,
} from '@/lib/storage';
import { computeNextRefreshDelayMs } from '@/lib/media-refresh';
import { describeYouTubePlayerError, extractYouTubeVideoId } from '@/lib/youtube';

describe('Browser localStorage Persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('adds and removes favourite camera IDs cleanly', () => {
    expect(loadFavourites()).toEqual([]);
    const afterAdd = toggleFavouriteId([], 'us-nps-oldfaithful');
    expect(afterAdd).toEqual(['us-nps-oldfaithful']);
    expect(loadFavourites()).toEqual(['us-nps-oldfaithful']);

    const afterRemove = toggleFavouriteId(afterAdd, 'us-nps-oldfaithful');
    expect(afterRemove).toEqual([]);
    expect(loadFavourites()).toEqual([]);
  });

  it('records recently viewed cameras without duplicates and clears history', () => {
    let list = recordRecentlyViewed([], 'cam-1');
    list = recordRecentlyViewed(list, 'cam-2');
    list = recordRecentlyViewed(list, 'cam-1');
    expect(list.map((e) => e.id)).toEqual(['cam-1', 'cam-2']);
    expect(loadRecentlyViewed().map((e) => e.id)).toEqual(['cam-1', 'cam-2']);

    clearRecentlyViewed();
    expect(loadRecentlyViewed()).toEqual([]);
  });

  it('persists dark and light theme preferences with dark default', () => {
    expect(loadThemePreference()).toBe('dark');
    saveThemePreference('light');
    expect(loadThemePreference()).toBe('light');
  });

  it('returns null for first-time region preference and persists user region choices without overwriting', () => {
    expect(loadRegionPreference()).toBeNull();

    saveRegionPreference({ preset: 'world' });
    expect(loadRegionPreference()?.preset).toBe('world');

    saveRegionPreference({ preset: 'yorkshire' });
    expect(loadRegionPreference()?.preset).toBe('yorkshire');
  });

  it('parses YouTube embed/watch IDs, describes error codes, and computes exponential refresh backoff', () => {
    expect(
      extractYouTubeVideoId('https://www.youtube-nocookie.com/embed/o8fTmQErIko')
    ).toBe('o8fTmQErIko');
    expect(
      extractYouTubeVideoId('https://www.youtube.com/watch?v=y2wUAK1yvQE&feature=share')
    ).toBe('y2wUAK1yvQE');
    expect(extractYouTubeVideoId('https://g1.ipcamlive.com/player/player.php')).toBeNull();

    expect(describeYouTubePlayerError(100)).toMatch(/removed|private/i);
    expect(describeYouTubePlayerError(101)).toMatch(/disabled third-party embedded playback/i);
    expect(describeYouTubePlayerError(150)).toMatch(/disabled third-party embedded playback/i);

    expect(computeNextRefreshDelayMs(300, 0)).toBe(300_000);
    expect(computeNextRefreshDelayMs(60, 1)).toBe(120_000);
    expect(computeNextRefreshDelayMs(60, 2)).toBe(240_000);
    expect(computeNextRefreshDelayMs(300, 5)).toBe(900_000);
  });
});
