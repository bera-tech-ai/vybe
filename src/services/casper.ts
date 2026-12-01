// Casper API (ytv) integration — the media provider for VYBE.
// Verified live 2026-12-01: search, suggestions, related, MP3 (128/320),
// MP4 (360/720) all return real data/files. No keys required.

const BASE = 'https://ytv.xcasper.space';

export interface MediaItem {
  id: string;
  title: string;
  channel: string;
  duration: string;
  durationSeconds: number;
  views: string;
  published: string;
  thumbnail: string;
}

interface RawResult {
  id?: string;
  type?: string;
  title?: string;
  channel?: string;
  duration?: string;
  duration_seconds?: number;
  views?: string;
  published?: string;
  thumbnail?: string;
}

function mapResult(r: RawResult): MediaItem | null {
  if (!r.id || !r.title) return null;
  return {
    id: r.id,
    title: r.title,
    channel: r.channel ?? '',
    duration: r.duration ?? '',
    durationSeconds: r.duration_seconds ?? 0,
    views: r.views ?? '',
    published: r.published ?? '',
    thumbnail:
      r.thumbnail ??
      `https://i.ytimg.com/vi/${r.id}/hqdefault.jpg`,
  };
}

async function getJson(path: string): Promise<any> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'User-Agent': 'VYBE/1.0 Android' },
  });
  if (!res.ok) throw new Error(`Provider error ${res.status}`);
  return res.json();
}

export async function searchMedia(query: string): Promise<MediaItem[]> {
  const data = await getJson(
    `/api/search?q=${encodeURIComponent(query)}&type=video`,
  );
  const results: RawResult[] = Array.isArray(data?.results) ? data.results : [];
  return results
    .filter(r => (r.type ?? 'video') === 'video')
    .map(mapResult)
    .filter((x): x is MediaItem => x !== null);
}

export async function suggestions(query: string): Promise<string[]> {
  if (!query.trim()) return [];
  const data = await getJson(
    `/api/suggestions?q=${encodeURIComponent(query)}`,
  );
  const list: Array<{ text?: string }> = Array.isArray(data?.suggestions)
    ? data.suggestions
    : [];
  return list.map(s => s.text ?? '').filter(Boolean);
}

export async function relatedMedia(videoId: string): Promise<MediaItem[]> {
  const data = await getJson(
    `/api/next?videoId=${encodeURIComponent(videoId)}`,
  );
  const pools: RawResult[] = [
    ...(Array.isArray(data?.results) ? data.results : []),
    ...(Array.isArray(data?.items) ? data.items : []),
    ...(Array.isArray(data?.related) ? data.related : []),
  ];
  return pools
    .map(mapResult)
    .filter((x): x is MediaItem => x !== null && x.id !== videoId);
}

export type Mp3Quality = 128 | 320;
export type Mp4Quality = 360 | 720;

// Only qualities verified against the live provider are offered.
export const MP3_QUALITIES: Mp3Quality[] = [128, 320];
export const MP4_QUALITIES: Mp4Quality[] = [360, 720];

export function downloadUrl(
  id: string,
  format: 'mp3' | 'mp4',
  quality: Mp3Quality | Mp4Quality,
): string {
  return format === 'mp3'
    ? `${BASE}/api/download/${id}?format=mp3&bitrate=${quality}`
    : `${BASE}/api/download/${id}?format=mp4&quality=${quality}`;
}

export function safeFileName(title: string, ext: string): string {
  const clean = title
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .trim();
  return `${clean || 'vybe'}.${ext}`;
}
