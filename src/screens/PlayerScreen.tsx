import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import Slider from '@react-native-community/slider';
import TrackPlayer, {
  State,
  usePlaybackState,
  useProgress,
} from 'react-native-track-player';
import Video, { type VideoRef } from 'react-native-video';
import { usePlayer, videoSourceFor } from '../store/playerStore';
import { usePalette, useStore } from '../store/useStore';
import { enqueue } from '../services/downloadManager';
import { EmptyState, SongRow } from '../components/cards';
import { radius, spacing } from '../theme';

function fmt(sec: number): string {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

export default function PlayerScreen() {
  const palette = usePalette();
  const mode = usePlayer(s => s.mode);
  if (!mode) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.bg }}>
        <EmptyState
          title="Nothing playing"
          hint="Pick a song or video and press play."
          palette={palette}
        />
      </View>
    );
  }
  return mode === 'audio' ? <AudioPlayer /> : <VideoPlayer />;
}

function CtrlBtn({
  label,
  color,
  size = 22,
  onPress,
}: {
  label: string;
  color: string;
  size?: number;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={{ paddingHorizontal: 10 }}>
      <Text style={{ color, fontSize: size }}>{label}</Text>
    </Pressable>
  );
}

function AudioPlayer() {
  const palette = usePalette();
  const current = usePlayer(s => s.current);
  const queue = usePlayer(s => s.queue);
  const index = usePlayer(s => s.index);
  const shuffle = usePlayer(s => s.shuffle);
  const repeat = usePlayer(s => s.repeat);
  const toggleShuffle = usePlayer(s => s.toggleShuffle);
  const cycleRepeat = usePlayer(s => s.cycleRepeat);
  const skipTo = usePlayer(s => s.skipTo);
  const playbackState = usePlaybackState();
  const progress = useProgress(500);
  const isPlaying = playbackState.state === State.Playing;
  const [rate, setRate] = useState(1);

  if (!current) return null;

  const changeRate = async (r: number) => {
    setRate(r);
    await TrackPlayer.setRate(r);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}>
      <FastImage
        source={{ uri: current.thumbnail, priority: FastImage.priority.high }}
        style={{ width: '100%', height: 300, borderRadius: radius.lg } as any}
        resizeMode={FastImage.resizeMode.cover}
      />
      <Text style={{ color: palette.text, fontSize: 20, fontWeight: '800', marginTop: spacing.lg, lineHeight: 26 }}>
        {current.title}
      </Text>
      <Text style={{ color: palette.textDim, fontSize: 14, marginTop: 4 }}>
        {current.channel}
      </Text>

      <Slider
        style={{ marginTop: spacing.lg }}
        minimumValue={0}
        maximumValue={Math.max(progress.duration, 1)}
        value={progress.position}
        onSlidingComplete={v => TrackPlayer.seekTo(v)}
        minimumTrackTintColor={palette.primary}
        maximumTrackTintColor={palette.surfaceAlt}
        thumbTintColor={palette.primary}
      />
      <View style={styles.timeRow}>
        <Text style={{ color: palette.textDim, fontSize: 12 }}>{fmt(progress.position)}</Text>
        <Text style={{ color: palette.textDim, fontSize: 12 }}>{fmt(progress.duration)}</Text>
      </View>

      <View style={styles.controls}>
        <CtrlBtn
          label="🔀"
          size={19}
          color={shuffle ? palette.primary : palette.textDim}
          onPress={toggleShuffle}
        />
        <CtrlBtn label="⏮" color={palette.text} size={26} onPress={() => TrackPlayer.skipToPrevious()} />
        <Pressable
          onPress={() => (isPlaying ? TrackPlayer.pause() : TrackPlayer.play())}
          style={[styles.playBtn, { backgroundColor: palette.primary }]}>
          <Text style={{ color: '#fff', fontSize: 24 }}>{isPlaying ? '⏸' : '▶'}</Text>
        </Pressable>
        <CtrlBtn label="⏭" color={palette.text} size={26} onPress={() => TrackPlayer.skipToNext()} />
        <CtrlBtn
          label={repeat === 'one' ? '🔂' : '🔁'}
          size={19}
          color={repeat !== 'off' ? palette.primary : palette.textDim}
          onPress={cycleRepeat}
        />
      </View>
      <Text style={{ color: palette.textDim, textAlign: 'center', fontSize: 12 }}>
        {repeat === 'one' ? 'Repeat one' : repeat === 'all' ? 'Repeat queue' : shuffle ? 'Shuffle on' : ' '}
      </Text>

      <View style={styles.rateRow}>
        {RATES.map(r => (
          <Pressable
            key={r}
            onPress={() => changeRate(r)}
            style={[
              styles.rateChip,
              { backgroundColor: rate === r ? palette.primary : palette.chip },
            ]}>
            <Text style={{ color: rate === r ? '#fff' : palette.textDim, fontSize: 12, fontWeight: '700' }}>
              {r}×
            </Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={() => enqueue(current, 'mp3', 320)}
        style={[styles.dlBtn, { borderColor: palette.primary }]}>
        <Text style={{ color: palette.primary, fontWeight: '700' }}>
          ⬇ Download this song
        </Text>
      </Pressable>

      <Text style={[styles.queueTitle, { color: palette.text }]}>Queue</Text>
      {queue.map((item, i) => (
        <SongRow
          key={`${item.id}-${i}`}
          item={item}
          palette={palette}
          onPress={() => skipTo(i)}
          right={
            i === index ? (
              <Text style={{ color: palette.primary, fontSize: 16 }}>♪</Text>
            ) : undefined
          }
        />
      ))}
    </ScrollView>
  );
}

function VideoPlayer() {
  const palette = usePalette();
  const videoItem = usePlayer(s => s.videoItem);
  const videoQueue = usePlayer(s => s.videoQueue);
  const playVideo = usePlayer(s => s.playVideo);
  const videoPositions = usePlayer(s => s.videoPositions);
  const setVideoPosition = usePlayer(s => s.setVideoPosition);
  const clearVideoPosition = usePlayer(s => s.clearVideoPosition);
  const videoRef = useRef<VideoRef>(null);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showControls, setShowControls] = useState(true);
  const lastSave = useRef(0);

  useEffect(() => {
    setPosition(0);
    setDuration(0);
    setPaused(false);
  }, [videoItem?.id]);

  if (!videoItem) return null;
  const resumeAt = videoPositions[videoItem.id] ?? 0;
  const idx = videoQueue.findIndex(v => v.id === videoItem.id);
  const nextItem = idx >= 0 ? videoQueue[idx + 1] : undefined;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ paddingBottom: 40 }}>
      <Pressable onPress={() => setShowControls(c => !c)}>
        <Video
          ref={videoRef}
          source={{ uri: videoSourceFor(videoItem) }}
          style={{ width: '100%', height: 240, backgroundColor: '#000' }}
          resizeMode="contain"
          paused={paused}
          rate={rate}
          enterPictureInPictureOnLeave
          onLoad={data => {
            setDuration(data.duration);
            if (resumeAt > 5 && resumeAt < data.duration - 10) {
              videoRef.current?.seek(resumeAt);
            }
          }}
          onProgress={data => {
            setPosition(data.currentTime);
            const now = Date.now();
            if (now - lastSave.current > 5000) {
              lastSave.current = now;
              setVideoPosition(videoItem.id, data.currentTime);
            }
          }}
          onEnd={() => {
            clearVideoPosition(videoItem.id);
            if (nextItem) playVideo(nextItem, videoQueue);
          }}
        />
      </Pressable>

      {showControls ? (
        <View style={{ paddingHorizontal: spacing.md }}>
          <Slider
            minimumValue={0}
            maximumValue={Math.max(duration, 1)}
            value={position}
            onSlidingComplete={v => videoRef.current?.seek(v)}
            minimumTrackTintColor={palette.primary}
            maximumTrackTintColor={palette.surfaceAlt}
            thumbTintColor={palette.primary}
          />
          <View style={styles.timeRow}>
            <Text style={{ color: palette.textDim, fontSize: 12 }}>{fmt(position)}</Text>
            <Text style={{ color: palette.textDim, fontSize: 12 }}>{fmt(duration)}</Text>
          </View>
          <View style={styles.controls}>
            <CtrlBtn
              label="⏮"
              color={palette.text}
              size={24}
              onPress={() => videoRef.current?.seek(Math.max(0, position - 10))}
            />
            <Pressable
              onPress={() => setPaused(p => !p)}
              style={[styles.playBtn, { backgroundColor: palette.primary }]}>
              <Text style={{ color: '#fff', fontSize: 22 }}>{paused ? '▶' : '⏸'}</Text>
            </Pressable>
            <CtrlBtn
              label="⏭"
              color={palette.text}
              size={24}
              onPress={() => videoRef.current?.seek(position + 10)}
            />
            <CtrlBtn
              label="⛶"
              color={palette.text}
              size={20}
              onPress={() => videoRef.current?.presentFullscreenPlayer()}
            />
          </View>
          <View style={styles.rateRow}>
            {RATES.map(r => (
              <Pressable
                key={r}
                onPress={() => setRate(r)}
                style={[
                  styles.rateChip,
                  { backgroundColor: rate === r ? palette.primary : palette.chip },
                ]}>
                <Text style={{ color: rate === r ? '#fff' : palette.textDim, fontSize: 12, fontWeight: '700' }}>
                  {r}×
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={{ padding: spacing.md }}>
        <Text style={{ color: palette.text, fontSize: 18, fontWeight: '800', lineHeight: 24 }}>
          {videoItem.title}
        </Text>
        <Text style={{ color: palette.textDim, fontSize: 13, marginTop: 4 }}>
          {videoItem.channel}
          {videoItem.views ? ` • ${videoItem.views}` : ''}
        </Text>
        <Pressable
          onPress={() => enqueue(videoItem, 'mp4', 720)}
          style={[styles.dlBtn, { borderColor: palette.primary }]}>
          <Text style={{ color: palette.primary, fontWeight: '700' }}>
            ⬇ Download this video
          </Text>
        </Pressable>

        {videoQueue.length > 1 ? (
          <>
            <Text style={[styles.queueTitle, { color: palette.text }]}>Up Next</Text>
            {videoQueue.map((item, i) => (
              <SongRow
                key={`${item.id}-${i}`}
                item={item}
                palette={palette}
                onPress={() => playVideo(item, videoQueue)}
                right={
                  item.id === videoItem.id ? (
                    <Text style={{ color: palette.primary, fontSize: 16 }}>▶</Text>
                  ) : undefined
                }
              />
            ))}
          </>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  playBtn: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 12,
  },
  rateRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.md,
    flexWrap: 'wrap',
  },
  rateChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginHorizontal: 3,
    marginVertical: 3,
  },
  dlBtn: {
    borderWidth: 1.5,
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  queueTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
});
