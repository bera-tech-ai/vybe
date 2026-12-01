import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import TrackPlayer, {
  State,
  usePlaybackState,
  useProgress,
} from 'react-native-track-player';
import { useNavigation } from '@react-navigation/native';
import { usePlayer } from '../store/playerStore';
import { usePalette } from '../store/useStore';

export default function MiniPlayer() {
  const palette = usePalette();
  const navigation = useNavigation<any>();
  const mode = usePlayer(s => s.mode);
  const current = usePlayer(s => s.current);
  const videoItem = usePlayer(s => s.videoItem);
  const playbackState = usePlaybackState();
  const progress = useProgress(500);
  const isPlaying = playbackState.state === State.Playing;

  if (!mode) return null;
  const item = mode === 'audio' ? current : videoItem;
  if (!item) return null;

  const pct =
    progress.duration > 0
      ? Math.min(100, (progress.position / progress.duration) * 100)
      : 0;

  const toggle = async () => {
    if (mode === 'video') {
      navigation.navigate('Player');
      return;
    }
    if (isPlaying) await TrackPlayer.pause();
    else await TrackPlayer.play();
  };

  const close = async () => {
    if (mode === 'audio') {
      await TrackPlayer.stop();
      await TrackPlayer.reset();
    }
    usePlayer.setState({ mode: null, current: null, videoItem: null });
  };

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: palette.surface, borderTopColor: palette.border },
      ]}>
      {mode === 'audio' ? (
        <View style={[styles.progressTrack, { backgroundColor: palette.surfaceAlt }]}>
          <View
            style={{
              height: '100%',
              width: `${pct}%`,
              backgroundColor: palette.primary,
            }}
          />
        </View>
      ) : null}
      <View style={styles.row}>
        <Pressable
          style={styles.main}
          onPress={() => navigation.navigate('Player')}>
          <FastImage
            source={{ uri: item.thumbnail }}
            style={styles.thumb as any}
            resizeMode={FastImage.resizeMode.cover}
          />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text numberOfLines={1} style={{ color: palette.text, fontWeight: '600', fontSize: 13.5 }}>
              {item.title}
            </Text>
            <Text numberOfLines={1} style={{ color: palette.textDim, fontSize: 11.5 }}>
              {mode === 'video' ? 'Video playing — tap to watch' : item.channel}
            </Text>
          </View>
        </Pressable>
        {mode === 'audio' ? (
          <Pressable onPress={() => TrackPlayer.skipToNext()} hitSlop={8} style={styles.iconBtn}>
            <Text style={{ color: palette.text, fontSize: 17 }}>⏭</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={toggle} hitSlop={8} style={styles.iconBtn}>
          <Text style={{ color: palette.primary, fontSize: 19 }}>
            {mode === 'video' ? '▶' : isPlaying ? '⏸' : '▶'}
          </Text>
        </Pressable>
        <Pressable onPress={close} hitSlop={8} style={styles.iconBtn}>
          <Text style={{ color: palette.textDim, fontSize: 15 }}>✕</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 62,
    borderTopWidth: 1,
  },
  progressTrack: { height: 2.5, width: '100%' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  thumb: { width: 44, height: 44, borderRadius: 8 },
  iconBtn: { paddingHorizontal: 8, paddingVertical: 6 },
});
