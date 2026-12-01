// SQLite persistence (op-sqlite). All durable VYBE state lives here:
// downloads, favorites, recent searches, recently played, settings.
// The zustand store is the runtime mirror; this is the source of truth
// across restarts.
import { open, type DB } from '@op-engineering/op-sqlite';
import type { MediaItem } from './casper';

let db: DB | null = null;

function getDb(): DB {
  if (!db) db = open({ name: 'vybe.db' });
  return db;
}

async function run(sql: string, params: any[] = []): Promise<void> {
  await getDb().execute(sql, params);
}

async function all(sql: string, params: any[] = []): Promise<any[]> {
  const res: any = await getDb().execute(sql, params);
  const rows = res?.rows;
  if (!rows) return [];
  return rows._array ?? rows;
}

export async function initDb(): Promise<void> {
  await run(`CREATE TABLE IF NOT EXISTS downloads (
    key TEXT PRIMARY KEY, video_id TEXT, title TEXT, channel TEXT,
    thumbnail TEXT, duration TEXT, format TEXT, quality INTEGER,
    path TEXT, size INTEGER DEFAULT 0, total INTEGER DEFAULT 0,
    status TEXT, created_at INTEGER
  )`);
  await run(`CREATE TABLE IF NOT EXISTS favorites (
    video_id TEXT PRIMARY KEY, title TEXT, channel TEXT, thumbnail TEXT,
    duration TEXT, duration_seconds INTEGER DEFAULT 0, views TEXT, published TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS recent_searches (
    q TEXT PRIMARY KEY, ts INTEGER
  )`);
  await run(`CREATE TABLE IF NOT EXISTS recently_played (
    video_id TEXT PRIMARY KEY, title TEXT, channel TEXT, thumbnail TEXT,
    duration TEXT, duration_seconds INTEGER DEFAULT 0, views TEXT,
    published TEXT, ts INTEGER
  )`);
  await run(`CREATE TABLE IF NOT EXISTS settings (
    k TEXT PRIMARY KEY, v TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS playlists (
    id TEXT PRIMARY KEY, name TEXT, created_at INTEGER
  )`);
  await run(`CREATE TABLE IF NOT EXISTS playlist_items (
    playlist_id TEXT, video_id TEXT, position INTEGER,
    title TEXT, channel TEXT, thumbnail TEXT, duration TEXT,
    duration_seconds INTEGER DEFAULT 0, views TEXT, published TEXT,
    PRIMARY KEY (playlist_id, video_id)
  )`);
}

const MEDIA_COLS =
  'video_id, title, channel, thumbnail, duration, duration_seconds, views, published';

function mediaParams(item: MediaItem): any[] {
  return [
    item.id, item.title, item.channel, item.thumbnail, item.duration,
    item.durationSeconds, item.views, item.published,
  ];
}

function rowToMedia(r: any): MediaItem {
  return {
    id: r.video_id,
    title: r.title ?? '',
    channel: r.channel ?? '',
    thumbnail: r.thumbnail ?? '',
    duration: r.duration ?? '',
    durationSeconds: r.duration_seconds ?? 0,
    views: r.views ?? '',
    published: r.published ?? '',
  };
}

// ---- downloads ----
export interface DownloadRow {
  key: string;
  item: MediaItem;
  format: 'mp3' | 'mp4';
  quality: number;
  path: string;
  size: number;
  total: number;
  status: string;
  createdAt: number;
}

export async function upsertDownloadRow(t: DownloadRow): Promise<void> {
  await run(
    `INSERT INTO downloads (key, video_id, title, channel, thumbnail, duration,
      format, quality, path, size, total, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET size=excluded.size, total=excluded.total,
      status=excluded.status, path=excluded.path, title=excluded.title`,
    [
      t.key, t.item.id, t.item.title, t.item.channel, t.item.thumbnail,
      t.item.duration, t.format, t.quality, t.path, t.size, t.total,
      t.status, t.createdAt,
    ],
  );
}

export async function deleteDownloadRow(key: string): Promise<void> {
  await run('DELETE FROM downloads WHERE key = ?', [key]);
}

export async function loadDownloadRows(): Promise<DownloadRow[]> {
  const rows = await all('SELECT * FROM downloads ORDER BY created_at DESC');
  return rows.map(r => ({
    key: r.key,
    item: rowToMedia({
      video_id: r.video_id, title: r.title, channel: r.channel,
      thumbnail: r.thumbnail, duration: r.duration, duration_seconds: 0,
      views: '', published: '',
    }),
    format: r.format,
    quality: r.quality,
    path: r.path,
    size: r.size ?? 0,
    total: r.total ?? 0,
    status: r.status,
    createdAt: r.created_at,
  }));
}

// ---- favorites ----
export async function loadFavorites(): Promise<MediaItem[]> {
  const rows = await all(`SELECT ${MEDIA_COLS} FROM favorites`);
  return rows.map(rowToMedia);
}
export async function putFavorite(item: MediaItem): Promise<void> {
  await run(
    `INSERT OR REPLACE INTO favorites (${MEDIA_COLS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    mediaParams(item),
  );
}
export async function removeFavorite(id: string): Promise<void> {
  await run('DELETE FROM favorites WHERE video_id = ?', [id]);
}

// ---- recent searches ----
export async function loadRecentSearches(): Promise<string[]> {
  const rows = await all('SELECT q FROM recent_searches ORDER BY ts DESC LIMIT 10');
  return rows.map(r => r.q as string);
}
export async function putRecentSearch(q: string): Promise<void> {
  await run('INSERT OR REPLACE INTO recent_searches (q, ts) VALUES (?, ?)', [
    q, Date.now(),
  ]);
}
export async function clearRecentSearchesDb(): Promise<void> {
  await run('DELETE FROM recent_searches');
}

// ---- recently played ----
export async function loadRecentlyPlayed(): Promise<MediaItem[]> {
  const rows = await all(
    `SELECT ${MEDIA_COLS} FROM recently_played ORDER BY ts DESC LIMIT 20`,
  );
  return rows.map(rowToMedia);
}
export async function putRecentlyPlayed(item: MediaItem): Promise<void> {
  await run(
    `INSERT OR REPLACE INTO recently_played (${MEDIA_COLS}, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [...mediaParams(item), Date.now()],
  );
}

// ---- settings ----
export async function getSetting(k: string): Promise<string | null> {
  const rows = await all('SELECT v FROM settings WHERE k = ?', [k]);
  return rows.length ? (rows[0].v as string) : null;
}
export async function putSetting(k: string, v: string): Promise<void> {
  await run('INSERT OR REPLACE INTO settings (k, v) VALUES (?, ?)', [k, v]);
}

// ---- playlists ----
export interface PlaylistRow {
  id: string;
  name: string;
  createdAt: number;
  items: MediaItem[];
}

export async function loadPlaylists(): Promise<PlaylistRow[]> {
  const pls = await all('SELECT * FROM playlists ORDER BY created_at DESC');
  const out: PlaylistRow[] = [];
  for (const p of pls) {
    const items = await all(
      `SELECT ${MEDIA_COLS} FROM playlist_items WHERE playlist_id = ? ORDER BY position ASC`,
      [p.id],
    );
    out.push({
      id: p.id,
      name: p.name ?? 'Playlist',
      createdAt: p.created_at ?? 0,
      items: items.map(rowToMedia),
    });
  }
  return out;
}

export async function createPlaylistRow(
  id: string,
  name: string,
): Promise<void> {
  await run('INSERT INTO playlists (id, name, created_at) VALUES (?, ?, ?)', [
    id, name, Date.now(),
  ]);
}

export async function renamePlaylistRow(
  id: string,
  name: string,
): Promise<void> {
  await run('UPDATE playlists SET name = ? WHERE id = ?', [name, id]);
}

export async function deletePlaylistRow(id: string): Promise<void> {
  await run('DELETE FROM playlist_items WHERE playlist_id = ?', [id]);
  await run('DELETE FROM playlists WHERE id = ?', [id]);
}

export async function addPlaylistItemRow(
  playlistId: string,
  item: MediaItem,
  position: number,
): Promise<void> {
  await run(
    `INSERT OR REPLACE INTO playlist_items (playlist_id, ${MEDIA_COLS}, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [playlistId, ...mediaParams(item), position],
  );
}

export async function removePlaylistItemRow(
  playlistId: string,
  videoId: string,
): Promise<void> {
  await run(
    'DELETE FROM playlist_items WHERE playlist_id = ? AND video_id = ?',
    [playlistId, videoId],
  );
}
