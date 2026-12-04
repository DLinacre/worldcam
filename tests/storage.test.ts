import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearRecentlyViewed,
  loadFavourites,
  loadRecentlyViewed,
  loadThemePreference,
  recordRecentlyViewed,
  saveThemePreference,
  toggleFavouriteId,
} from '@/lib/storage';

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
});
