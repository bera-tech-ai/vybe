import ReactNativeBlobUtil from 'react-native-blob-util';

export const DOWNLOADS_DIR = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/VYBE`;

export async function ensureDownloadsDir(): Promise<void> {
  const exists = await ReactNativeBlobUtil.fs.isDir(DOWNLOADS_DIR);
  if (!exists) await ReactNativeBlobUtil.fs.mkdir(DOWNLOADS_DIR);
}

export async function fileSize(path: string): Promise<number> {
  try {
    const stat = await ReactNativeBlobUtil.fs.stat(path);
    return Number(stat.size) || 0;
  } catch {
    return 0;
  }
}

export function formatBytes(n: number): string {
  if (!n || n <= 0) return '0 MB';
  const mb = n / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${(n / 1024).toFixed(0)} KB`;
}

export function formatSpeed(bps: number): string {
  if (!bps || bps <= 0) return '';
  return `${formatBytes(Math.round(bps))}/s`;
}

export function formatEta(sec: number | null): string {
  if (sec === null || !isFinite(sec) || sec < 0) return '';
  if (sec < 60) return `${Math.ceil(sec)}s left`;
  const m = Math.floor(sec / 60);
  const s = Math.ceil(sec % 60);
  return `${m}m ${s}s left`;
}
