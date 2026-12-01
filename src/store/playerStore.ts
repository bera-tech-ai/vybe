// Player state + Track Player control for VYBE (Stage 3).
// Audio plays through react-native-track-player (background playback,
// lock-screen controls). Sources prefer the downloaded MP3 on disk and
// fall back to streaming the provider's MP3 endpoint.
import { create } from 'zustand';
import TrackPlayer, {
  Capability,
  Event,
  RepeatMode,
  State,
  type Track,
} from 'react-native-track-player';
import { downloadUrl, type MediaItem } from '../services/casper';
import { useStore } from './useStore';
import * as db from '../services/db';

export type RepeatSetting = 'off' | 'all' | 'one';

interface PlayerState {
  mode: 'audio' | 'video' | null;
  queue: MediaItem[];
  index: number;
  current: MediaItem | null;
  shuffle: boolean;
  repeat: RepeatSetting;
  videoItem: MediaItem | null;
  videoQueue: MediaItem[];
  videoPositions: Record<string, number>;

  setup: () => Promise<void>;
  playAudio: (item: MediaItem, queue: MediaItem[]) => Promise<void>;
  playVideo: (item: MediaItem, queue: MediaItem[]) => void;
  skipTo: (index: number) => Promise<void>;
  toggleShuffle: () => Promise<void>;
  cycleRepeat: () => Promise<void>;
  setVideoPosition: (id: string, sec: number) => void;
  clearVideoPosition: (id: string) => void;
  syncFromTrackPlayer: (index: number | undefined) => void;
}

let setupDone = false;
let listenersBound = false;

function audioSourceFor(item: MediaItem): string {
  const local = useStore
    .getState()
    .downloads.filter(d => d.item.id === item.id && d.format === 'mp3')
    .sort((a, b) => b.quality - a.quality)[0];
  if (local) return `file://${local.path}`;
  return downloadUrl(item.id, 'mp3', 320);
}

export function videoSourceFor(item: MediaItem): string {
  const local = useStore
    .getState()
    .downloads.filter(d => d.item.id === item.id && d.format === 'mp4')
    .sort((a, b) => b.quality - a.quality)[0];
  if (local) return `file://${local.path}`;
  return downloadUrl(item.id, 'mp4', 720);
}

function toTrack(item: MediaItem): Track {
  return {
    id: item.id,
    url: audioSourceFor(item),
    title: item.title,
    artist: item.channel,
    artwork: item.thumbnail,
    duration: item.durationSeconds || undefined,
  };
}

function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const usePlayer = create<PlayerState>((set, get) => ({
  mode: null,
  queue: [],
  index: 0,
  current: null,
  shuffle: false,
  repeat: 'off',
  videoItem: null,
  videoQueue: [],
  videoPositions: {},

  setup: async () => {
    if (!setupDone) {
      setupDone = true;
      try {
        await TrackPlayer.setupPlayer({ autoHandleInterruptions: true });
      } catch {
        // Already set up (hot reload) — fine.
      }
      await TrackPlayer.updateOptions({
        capabilities: [
          Capability.Play,
          Capability.Pause,
          Capability.SkipToNext,
          Capability.SkipToPrevious,
          Capability.SeekTo,
          Capability.Stop,
        ],
        compactCapabilities: [
          Capability.Play,
          Capability.Pause,
          Capability.SkipToNext,
        ],
        progressUpdateEventInterval: 1,
      });
    }
    if (!listenersBound) {
      listenersBound = true;
      TrackPlayer.addEventListener(
        Event.PlaybackActiveTrackChanged,
        event => {
          get().syncFromTrackPlayer(event.index);
        },
      );
    }
    // Restore saved video resume positions.
    try {
      const raw = await db.getSetting('videoPositions');
      if (raw) set({ videoPositions: JSON.parse(raw) });
    } catch {
      // ignore
    }
  },

  playAudio: async (item, queue) => {
    await get().setup();
    const { shuffle } = get();
    let ordered = [...queue];
    const startAt = ordered.findIndex(q => q.id === item.id);
    if (startAt < 0) ordered = [item];
    if (shuffle && ordered.length > 1) {
      const head = ordered[startAt >= 0 ? startAt : 0];
      ordered = [head, ...shuffled(ordered.filter(q => q.id !== head.id))];
    }
    const index = ordered.findIndex(q => q.id === item.id);
    await TrackPlayer.reset();
    await TrackPlayer.add(ordered.map(toTrack));
    await TrackPlayer.skip(index);
    const repeat = get().repeat;
    await TrackPlayer.setRepeatMode(
      repeat === 'one'
        ? RepeatMode.Track
        : repeat === 'all'
          ? RepeatMode.Queue
          : RepeatMode.Off,
    );
    await TrackPlayer.play();
    set({ mode: 'audio', queue: ordered, index, current: item });
    useStore.getState().markPlayed(item);
  },

  playVideo: (item, queue) => {
    set({
      mode: 'video',
      videoItem: item,
      videoQueue: queue.length ? queue : [item],
    });
    useStore.getState().markPlayed(item);
  },

  skipTo: async index => {
    const { queue } = get();
    if (index < 0 || index >= queue.length) return;
    await TrackPlayer.skip(index);
    await TrackPlayer.play();
    set({ index, current: queue[index] });
  },

  toggleShuffle: async () => {
    const next = !get().shuffle;
    set({ shuffle: next });
    // Rebuild the remaining queue in the new order, keeping the
    // current track playing at the front.
    const { queue, index, current, mode } = get();
    if (mode !== 'audio' || !current || queue.length < 2) return;
    const head = queue[index];
    const rest = queue.filter((_, i) => i !== index);
    const newQueue = [head, ...(next ? shuffled(rest) : rest)];
    try {
      const progress = await TrackPlayer.getProgress();
      const wasPlaying =
        (await TrackPlayer.getPlaybackState()).state === State.Playing;
      await TrackPlayer.reset();
      await TrackPlayer.add(newQueue.map(toTrack));
      await TrackPlayer.skip(0);
      if (progress.position > 0) await TrackPlayer.seekTo(progress.position);
      if (wasPlaying) {
        await TrackPlayer.play();
      }
      set({ queue: newQueue, index: 0 });
    } catch {
      // Queue rebuild is best-effort; playback continues either way.
    }
  },

  cycleRepeat: async () => {
    const order: RepeatSetting[] = ['off', 'all', 'one'];
    const next = order[(order.indexOf(get().repeat) + 1) % order.length];
    set({ repeat: next });
    await TrackPlayer.setRepeatMode(
      next === 'one'
        ? RepeatMode.Track
        : next === 'all'
          ? RepeatMode.Queue
          : RepeatMode.Off,
    );
  },

  setVideoPosition: (id, sec) => {
    const positions = { ...get().videoPositions, [id]: sec };
    set({ videoPositions: positions });
    db.putSetting('videoPositions', JSON.stringify(positions)).catch(
      () => undefined,
    );
  },

  clearVideoPosition: id => {
    const positions = { ...get().videoPositions };
    delete positions[id];
    set({ videoPositions: positions });
    db.putSetting('videoPositions', JSON.stringify(positions)).catch(
      () => undefined,
    );
  },

  syncFromTrackPlayer: index => {
    if (index === undefined) return;
    const { queue } = get();
    const item = queue[index];
    if (item) {
      set({ index, current: item });
      useStore.getState().markPlayed(item);
    }
  },
}));
