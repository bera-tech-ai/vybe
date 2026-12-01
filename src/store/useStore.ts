import { create } from 'zustand';
import type { MediaItem } from '../services/casper';
import { darkPalette, lightPalette, type ThemeMode } from '../theme';
import * as db from '../services/db';

export interface DownloadRecord {
  key: string; // videoId + format + quality
  item: MediaItem;
  format: 'mp3' | 'mp4';
  quality: number;
  path: string;
  size: number;
  downloadedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  createdAt: number;
  items: MediaItem[];
}

interface VybeState {
  themeMode: ThemeMode;
  toggleTheme: () => void;
  setThemeMode: (m: ThemeMode) => void;

  defaultMp3Quality: 128 | 320;
  defaultMp4Quality: 360 | 720;
  wifiOnly: boolean;
  setDefaultMp3Quality: (q: 128 | 320) => void;
  setDefaultMp4Quality: (q: 360 | 720) => void;
  setWifiOnly: (v: boolean) => void;

  playlists: Playlist[];
  createPlaylist: (name: string) => string;
  deletePlaylist: (id: string) => void;
  renamePlaylist: (id: string, name: string) => void;
  addToPlaylist: (playlistId: string, item: MediaItem) => void;
  removeFromPlaylist: (playlistId: string, videoId: string) => void;

  favorites: Record<string, MediaItem>;
  toggleFavorite: (item: MediaItem) => void;

  recentSearches: string[];
  addRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;

  recentlyPlayed: MediaItem[];
  markPlayed: (item: MediaItem) => void;

  downloads: DownloadRecord[];
  addDownload: (rec: DownloadRecord) => void;
  removeDownload: (key: string) => void;

  hydrate: (data: {
    favorites: MediaItem[];
    recentSearches: string[];
    recentlyPlayed: MediaItem[];
    themeMode: ThemeMode;
    playlists: Playlist[];
    defaultMp3Quality: 128 | 320;
    defaultMp4Quality: 360 | 720;
    wifiOnly: boolean;
  }) => void;
}

export const useStore = create<VybeState>((set, get) => ({
  themeMode: 'dark',
  toggleTheme: () => {
    const next = get().themeMode === 'dark' ? 'light' : 'dark';
    set({ themeMode: next });
    db.putSetting('themeMode', next).catch(() => undefined);
  },
  setThemeMode: m => set({ themeMode: m }),

  defaultMp3Quality: 320,
  defaultMp4Quality: 720,
  wifiOnly: false,
  setDefaultMp3Quality: q => {
    set({ defaultMp3Quality: q });
    db.putSetting('defaultMp3Quality', String(q)).catch(() => undefined);
  },
  setDefaultMp4Quality: q => {
    set({ defaultMp4Quality: q });
    db.putSetting('defaultMp4Quality', String(q)).catch(() => undefined);
  },
  setWifiOnly: v => {
    set({ wifiOnly: v });
    db.putSetting('wifiOnly', v ? '1' : '0').catch(() => undefined);
  },

  playlists: [],
  createPlaylist: name => {
    const id = `pl-${Date.now()}`;
    const pl: Playlist = { id, name, createdAt: Date.now(), items: [] };
    set(s => ({ playlists: [pl, ...s.playlists] }));
    db.createPlaylistRow(id, name).catch(() => undefined);
    return id;
  },
  deletePlaylist: id => {
    set(s => ({ playlists: s.playlists.filter(p => p.id !== id) }));
    db.deletePlaylistRow(id).catch(() => undefined);
  },
  renamePlaylist: (id, name) => {
    set(s => ({
      playlists: s.playlists.map(p => (p.id === id ? { ...p, name } : p)),
    }));
    db.renamePlaylistRow(id, name).catch(() => undefined);
  },
  addToPlaylist: (playlistId, item) => {
    let position = 0;
    set(s => ({
      playlists: s.playlists.map(p => {
        if (p.id !== playlistId) return p;
        if (p.items.some(i => i.id === item.id)) return p;
        position = p.items.length;
        return { ...p, items: [...p.items, item] };
      }),
    }));
    db.addPlaylistItemRow(playlistId, item, position).catch(() => undefined);
  },
  removeFromPlaylist: (playlistId, videoId) => {
    set(s => ({
      playlists: s.playlists.map(p =>
        p.id === playlistId
          ? { ...p, items: p.items.filter(i => i.id !== videoId) }
          : p,
      ),
    }));
    db.removePlaylistItemRow(playlistId, videoId).catch(() => undefined);
  },

  favorites: {},
  toggleFavorite: item => {
    const exists = !!get().favorites[item.id];
    set(s => {
      const next = { ...s.favorites };
      if (exists) delete next[item.id];
      else next[item.id] = item;
      return { favorites: next };
    });
    (exists ? db.removeFavorite(item.id) : db.putFavorite(item)).catch(
      () => undefined,
    );
  },

  recentSearches: [],
  addRecentSearch: q => {
    set(s => ({
      recentSearches: [
        q,
        ...s.recentSearches.filter(x => x.toLowerCase() !== q.toLowerCase()),
      ].slice(0, 10),
    }));
    db.putRecentSearch(q).catch(() => undefined);
  },
  clearRecentSearches: () => {
    set({ recentSearches: [] });
    db.clearRecentSearchesDb().catch(() => undefined);
  },

  recentlyPlayed: [],
  markPlayed: item => {
    set(s => ({
      recentlyPlayed: [
        item,
        ...s.recentlyPlayed.filter(x => x.id !== item.id),
      ].slice(0, 20),
    }));
    db.putRecentlyPlayed(item).catch(() => undefined);
  },

  downloads: [],
  addDownload: rec =>
    set(s => ({
      downloads: [rec, ...s.downloads.filter(d => d.key !== rec.key)],
    })),
  removeDownload: key =>
    set(s => ({ downloads: s.downloads.filter(d => d.key !== key) })),

  hydrate: data =>
    set({
      favorites: Object.fromEntries(data.favorites.map(f => [f.id, f])),
      recentSearches: data.recentSearches,
      recentlyPlayed: data.recentlyPlayed,
      themeMode: data.themeMode,
      playlists: data.playlists,
      defaultMp3Quality: data.defaultMp3Quality,
      defaultMp4Quality: data.defaultMp4Quality,
      wifiOnly: data.wifiOnly,
    }),
}));

export function usePalette() {
  const mode = useStore(s => s.themeMode);
  return mode === 'dark' ? darkPalette : lightPalette;
}

// Load all persisted state into the store. Called once at app start.
export async function hydrateFromDb(): Promise<void> {
  try {
    await db.initDb();
    const [
      favorites,
      recentSearches,
      recentlyPlayed,
      theme,
      playlists,
      mp3q,
      mp4q,
      wifi,
    ] = await Promise.all([
      db.loadFavorites(),
      db.loadRecentSearches(),
      db.loadRecentlyPlayed(),
      db.getSetting('themeMode'),
      db.loadPlaylists(),
      db.getSetting('defaultMp3Quality'),
      db.getSetting('defaultMp4Quality'),
      db.getSetting('wifiOnly'),
    ]);
    useStore.getState().hydrate({
      favorites,
      recentSearches,
      recentlyPlayed,
      themeMode: theme === 'light' ? 'light' : 'dark',
      playlists,
      defaultMp3Quality: mp3q === '128' ? 128 : 320,
      defaultMp4Quality: mp4q === '360' ? 360 : 720,
      wifiOnly: wifi === '1',
    });
  } catch {
    // First run or DB unavailable: in-memory defaults still work.
  }
}
