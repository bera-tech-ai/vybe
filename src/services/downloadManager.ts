// VYBE download manager — Stage 2.
// Real queue with concurrency, pause/resume (HTTP Range + append),
// SQLite persistence, live speed/ETA, and notifications via Notifee.
// Resume honesty: if the provider ignores the Range header (HTTP 200
// instead of 206) the partial file would corrupt, so the manager
// detects it, discards the partial, and restarts that file cleanly.
import { create } from 'zustand';
import ReactNativeBlobUtil from 'react-native-blob-util';
import notifee, { AndroidImportance } from '@notifee/react-native';
import NetInfo from '@react-native-community/netinfo';
import { downloadUrl, safeFileName, type MediaItem } from './casper';
import { DOWNLOADS_DIR, ensureDownloadsDir, fileSize } from './files';
import {
  deleteDownloadRow,
  loadDownloadRows,
  upsertDownloadRow,
  type DownloadRow,
} from './db';
import { useStore, type DownloadRecord } from '../store/useStore';

export type TaskStatus =
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'failed';

export interface DownloadTask {
  key: string;
  item: MediaItem;
  format: 'mp3' | 'mp4';
  quality: number;
  path: string;
  status: TaskStatus;
  received: number;
  total: number;
  speedBps: number;
  etaSec: number | null;
  error?: string;
  createdAt: number;
}

interface ManagerState {
  tasks: Record<string, DownloadTask>;
  order: string[];
  upsert: (t: DownloadTask) => void;
  remove: (key: string) => void;
}

export const useDownloads = create<ManagerState>(set => ({
  tasks: {},
  order: [],
  upsert: t =>
    set(s => ({
      tasks: { ...s.tasks, [t.key]: t },
      order: s.order.includes(t.key) ? s.order : [t.key, ...s.order],
    })),
  remove: key =>
    set(s => {
      const tasks = { ...s.tasks };
      delete tasks[key];
      return { tasks, order: s.order.filter(k => k !== key) };
    }),
}));

const MAX_CONCURRENT = 2;
const active = new Map<
  string,
  { blobTask: any; intent: 'pause' | 'cancel' | null; restarted: boolean }
>();
const lastSample = new Map<string, { t: number; bytes: number; speed: number }>();
const lastNotify = new Map<string, number>();
let channelReady = false;

function patch(key: string, p: Partial<DownloadTask>) {
  const cur = useDownloads.getState().tasks[key];
  if (!cur) return;
  useDownloads.getState().upsert({ ...cur, ...p });
}

async function persist(t: DownloadTask) {
  const row: DownloadRow = {
    key: t.key,
    item: t.item,
    format: t.format,
    quality: t.quality,
    path: t.path,
    size: t.status === 'completed' ? t.received : t.received,
    total: t.total,
    status: t.status,
    createdAt: t.createdAt,
  };
  await upsertDownloadRow(row).catch(() => undefined);
}

async function ensureChannel() {
  if (channelReady) return;
  channelReady = true;
  await notifee.createChannel({
    id: 'downloads',
    name: 'Downloads',
    importance: AndroidImportance.LOW,
  }).catch(() => undefined);
}

async function notifyProgress(t: DownloadTask) {
  const now = Date.now();
  const last = lastNotify.get(t.key) ?? 0;
  if (now - last < 4000) return;
  lastNotify.set(t.key, now);
  await ensureChannel();
  await notifee.displayNotification({
    id: `dl-${t.key}`,
    title: 'Downloading',
    body: t.item.title,
    android: {
      channelId: 'downloads',
      ongoing: true,
      progress:
        t.total > 0
          ? { max: t.total, current: t.received, indeterminate: false }
          : { indeterminate: true },
    },
  }).catch(() => undefined);
}

async function notifyDone(t: DownloadTask) {
  await ensureChannel();
  await notifee.cancelNotification(`dl-${t.key}`).catch(() => undefined);
  await notifee.displayNotification({
    id: `done-${t.key}`,
    title: 'Download complete',
    body: t.item.title,
    android: { channelId: 'downloads', autoCancel: true },
  }).catch(() => undefined);
}

export type EnqueueResult = 'queued' | 'duplicate' | 'wifi-only';

export async function enqueue(
  item: MediaItem,
  format: 'mp3' | 'mp4',
  quality: number,
): Promise<EnqueueResult> {
  const key = `${item.id}-${format}-${quality}`;
  const existingTask = useDownloads.getState().tasks[key];
  if (existingTask && existingTask.status !== 'failed') return 'duplicate';
  const existingFile = useStore
    .getState()
    .downloads.find(d => d.key === key);
  if (existingFile) return 'duplicate';

  if (useStore.getState().wifiOnly) {
    const net = await NetInfo.fetch().catch(() => null);
    if (net && net.type !== 'wifi') return 'wifi-only';
  }

  await notifee.requestPermission().catch(() => undefined);
  await ensureDownloadsDir();
  const path = `${DOWNLOADS_DIR}/${safeFileName(item.title, format)}`;
  const task: DownloadTask = existingTask ?? {
    key,
    item,
    format,
    quality,
    path,
    status: 'queued',
    received: 0,
    total: 0,
    speedBps: 0,
    etaSec: null,
    createdAt: Date.now(),
  };
  task.status = 'queued';
  task.error = undefined;
  useDownloads.getState().upsert(task);
  await persist(task);
  pump();
  return 'queued';
}

export function pump() {
  const { tasks, order } = useDownloads.getState();
  const running = [...active.keys()].length;
  if (running >= MAX_CONCURRENT) return;
  const nextKey = order.find(
    k => tasks[k]?.status === 'queued' && !active.has(k),
  );
  if (!nextKey) return;
  startTask(tasks[nextKey]);
  if (running + 1 < MAX_CONCURRENT) pump();
}

async function startTask(task: DownloadTask) {
  const key = task.key;
  patch(key, { status: 'downloading', error: undefined });
  const entry = { blobTask: null as any, intent: null as 'pause' | 'cancel' | null, restarted: false };
  active.set(key, entry);
  await runTransfer(task, entry, false);
}

async function runTransfer(
  task: DownloadTask,
  entry: { blobTask: any; intent: 'pause' | 'cancel' | null; restarted: boolean },
  isRestart: boolean,
) {
  const key = task.key;
  try {
    await ensureDownloadsDir();
    const partial = isRestart ? 0 : await fileSize(task.path);
    const resumeFrom = partial > 0 ? partial : 0;
    const headers: Record<string, string> = resumeFrom
      ? { Range: `bytes=${resumeFrom}-` }
      : {};
    const blobTask = ReactNativeBlobUtil.config({
      path: task.path,
      overwrite: resumeFrom === 0,
    }).fetch('GET', downloadUrl(task.item.id, task.format, task.quality as any), headers);
    entry.blobTask = blobTask;
    lastSample.set(key, { t: Date.now(), bytes: resumeFrom, speed: 0 });

    blobTask.progress((receivedRaw: any, totalRaw: any) => {
      const receivedChunk = Number(receivedRaw) || 0;
      const totalChunk = Number(totalRaw) || 0;
      const received = resumeFrom + receivedChunk;
      const total = totalChunk > 0 ? resumeFrom + totalChunk : 0;
      const now = Date.now();
      const last = lastSample.get(key);
      let speed = last?.speed ?? 0;
      if (last && now > last.t) {
        const inst = ((received - last.bytes) / (now - last.t)) * 1000;
        if (inst >= 0) speed = speed === 0 ? inst : speed * 0.7 + inst * 0.3;
        lastSample.set(key, { t: now, bytes: received, speed });
      }
      const eta =
        total > 0 && speed > 0 ? (total - received) / speed : null;
      patch(key, { received, total, speedBps: speed, etaSec: eta });
      const cur = useDownloads.getState().tasks[key];
      if (cur) notifyProgress(cur);
    });

    const res = await blobTask;
    const status = res.info().status;

    if (resumeFrom > 0 && status === 200 && !entry.restarted) {
      // Provider ignored Range and appended a full copy — discard and
      // restart this file cleanly, once.
      entry.restarted = true;
      await ReactNativeBlobUtil.fs.unlink(task.path).catch(() => undefined);
      patch(key, { received: 0, total: 0, speedBps: 0, etaSec: null });
      await runTransfer(task, entry, true);
      return;
    }
    if (status < 200 || status >= 300) {
      throw new Error(`Provider error (${status})`);
    }
    const size = await fileSize(task.path);
    const cur = useDownloads.getState().tasks[key];
    const expected = cur?.total ?? 0;
    if (expected > 0 && size < expected * 0.98) {
      throw new Error('Download incomplete — tap retry to resume.');
    }
    const done: DownloadTask = {
      ...(cur ?? task),
      status: 'completed',
      received: size,
      total: size,
      speedBps: 0,
      etaSec: null,
    };
    active.delete(key);
    useDownloads.getState().remove(key);
    await persist(done);
    const rec: DownloadRecord = {
      key,
      item: task.item,
      format: task.format,
      quality: task.quality,
      path: task.path,
      size,
      downloadedAt: Date.now(),
    };
    useStore.getState().addDownload(rec);
    await notifyDone(done);
    pump();
  } catch (e: any) {
    const wasActive = active.get(key) === entry;
    if (wasActive) active.delete(key);
    const intent = entry.intent;
    if (intent === 'cancel') return; // cancel() already cleaned up
    const size = await fileSize(task.path).catch(() => 0);
    if (intent === 'pause') {
      patch(key, { status: 'paused', received: size, speedBps: 0, etaSec: null });
      const cur = useDownloads.getState().tasks[key];
      if (cur) await persist(cur);
      await notifee.cancelNotification(`dl-${key}`).catch(() => undefined);
      pump();
      return;
    }
    patch(key, {
      status: 'failed',
      received: size,
      speedBps: 0,
      etaSec: null,
      error: e?.message ?? 'Download failed',
    });
    const cur = useDownloads.getState().tasks[key];
    if (cur) await persist(cur);
    await notifee.cancelNotification(`dl-${key}`).catch(() => undefined);
    pump();
  }
}

export function pauseDownload(key: string) {
  const entry = active.get(key);
  const t = useDownloads.getState().tasks[key];
  if (!t) return;
  if (entry?.blobTask) {
    entry.intent = 'pause';
    entry.blobTask.cancel();
  } else {
    patch(key, { status: 'paused' });
    const cur = useDownloads.getState().tasks[key];
    if (cur) persist(cur);
  }
}

export function resumeDownload(key: string) {
  const t = useDownloads.getState().tasks[key];
  if (!t || t.status === 'downloading') return;
  patch(key, { status: 'queued', error: undefined });
  const cur = useDownloads.getState().tasks[key];
  if (cur) persist(cur);
  pump();
}

export async function cancelDownload(key: string) {
  const entry = active.get(key);
  const t = useDownloads.getState().tasks[key];
  if (entry?.blobTask) {
    entry.intent = 'cancel';
    entry.blobTask.cancel();
    active.delete(key);
  }
  if (t) {
    await ReactNativeBlobUtil.fs.unlink(t.path).catch(() => undefined);
  }
  useDownloads.getState().remove(key);
  await deleteDownloadRow(key).catch(() => undefined);
  await notifee.cancelNotification(`dl-${key}`).catch(() => undefined);
  pump();
}

export async function deleteCompleted(rec: DownloadRecord) {
  await ReactNativeBlobUtil.fs.unlink(rec.path).catch(() => undefined);
  await deleteDownloadRow(rec.key).catch(() => undefined);
  useStore.getState().removeDownload(rec.key);
}

export async function renameCompleted(
  rec: DownloadRecord,
  newTitle: string,
): Promise<boolean> {
  const clean = newTitle.trim();
  if (!clean) return false;
  const newPath = `${DOWNLOADS_DIR}/${safeFileName(clean, rec.format)}`;
  if (newPath === rec.path) return true;
  try {
    await ReactNativeBlobUtil.fs.mv(rec.path, newPath);
  } catch {
    return false;
  }
  const updated: DownloadRecord = {
    ...rec,
    path: newPath,
    item: { ...rec.item, title: clean },
  };
  useStore.getState().removeDownload(rec.key);
  useStore.getState().addDownload(updated);
  await upsertDownloadRow({
    key: rec.key,
    item: updated.item,
    format: rec.format,
    quality: rec.quality,
    path: newPath,
    size: rec.size,
    total: rec.size,
    status: 'completed',
    createdAt: rec.downloadedAt,
  }).catch(() => undefined);
  return true;
}

// Restore persisted state after an app restart: completed files go to
// the library mirror; anything mid-flight becomes paused (truthful),
// queued items resume automatically.
export async function restoreDownloads() {
  const rows = await loadDownloadRows().catch(() => [] as DownloadRow[]);
  for (const row of rows) {
    if (row.status === 'completed') {
      useStore.getState().addDownload({
        key: row.key,
        item: row.item,
        format: row.format,
        quality: row.quality,
        path: row.path,
        size: row.size,
        downloadedAt: row.createdAt,
      });
    } else {
      const size = await fileSize(row.path);
      const task: DownloadTask = {
        key: row.key,
        item: row.item,
        format: row.format,
        quality: row.quality,
        path: row.path,
        status: row.status === 'queued' ? 'queued' : 'paused',
        received: size,
        total: row.total,
        speedBps: 0,
        etaSec: null,
        createdAt: row.createdAt,
      };
      useDownloads.getState().upsert(task);
      if (task.status === 'paused' && row.status !== 'paused') {
        await persist(task);
      }
    }
  }
  pump();
}
