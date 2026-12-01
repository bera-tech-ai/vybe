import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import {
  MP3_QUALITIES,
  MP4_QUALITIES,
  relatedMedia,
  type MediaItem,
  type Mp3Quality,
  type Mp4Quality,
} from '../services/casper';
import {
  enqueue,
  useDownloads,
  type DownloadTask,
} from '../services/downloadManager';
import { formatBytes } from '../services/files';
import { usePalette, useStore } from '../store/useStore';
import { usePlayer } from '../store/playerStore';
import { Chip, MediaCard, SectionHeader } from '../components/cards';
import { radius, spacing } from '../theme';

function taskLabel(t: DownloadTask | undefined, exists: boolean): string {
  if (exists) return 'Saved — in Downloads';
  if (!t) return '';
  switch (t.status) {
    case 'queued':
      return 'Queued in Downloads';
    case 'downloading':
      return `Downloading... ${t.total > 0 ? Math.round((t.received / t.total) * 100) : 0}%`;
    case 'paused':
      return 'Paused — resume it in Downloads';
    case 'failed':
      return t.error ?? 'Failed — retry in Downloads';
    default:
      return '';
  }
}

export default function DetailsScreen({ route, navigation }: any) {
  const palette = usePalette();
  const item: MediaItem = route.params.item;
  const favorites = useStore(s => s.favorites);
  const toggleFavorite = useStore(s => s.toggleFavorite);
  const markPlayed = useStore(s => s.markPlayed);
  const completed = useStore(s => s.downloads);
  const tasks = useDownloads(s => s.tasks);
  const isFav = !!favorites[item.id];

  const playAudio = usePlayer(s => s.playAudio);
  const playVideo = usePlayer(s => s.playVideo);
  const defaultMp3 = useStore(s => s.defaultMp3Quality);
  const defaultMp4 = useStore(s => s.defaultMp4Quality);
  const playlists = useStore(s => s.playlists);
  const addToPlaylist = useStore(s => s.addToPlaylist);
  const createPlaylist = useStore(s => s.createPlaylist);
  const [mp3q, setMp3q] = useState<Mp3Quality>(defaultMp3);
  const [mp4q, setMp4q] = useState<Mp4Quality>(defaultMp4);
  const [showPlaylists, setShowPlaylists] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [related, setRelated] = useState<MediaItem[]>([]);

  useEffect(() => {
    markPlayed(item);
    relatedMedia(item.id)
      .then(setRelated)
      .catch(() => setRelated([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  const mp3Key = `${item.id}-mp3-${mp3q}`;
  const mp4Key = `${item.id}-mp4-${mp4q}`;
  const mp3Task = tasks[mp3Key];
  const mp4Task = tasks[mp4Key];
  const mp3Done = completed.find(d => d.key === mp3Key);
  const mp4Done = completed.find(d => d.key === mp4Key);

  const startDownload = async (format: 'mp3' | 'mp4') => {
    const quality = format === 'mp3' ? mp3q : mp4q;
    const res = await enqueue(item, format, quality);
    setNote(
      res === 'duplicate'
        ? 'Already downloaded or in progress — check Downloads.'
        : res === 'wifi-only'
          ? 'Wi-Fi only downloads are on — connect to Wi-Fi or change it in Settings.'
          : `Added to Downloads — ${format.toUpperCase()} ${format === 'mp3' ? `${quality} kbps` : `${quality}p`} is on its way.`,
    );
  };

  const progressBar = (t: DownloadTask | undefined) =>
    t && t.status === 'downloading' ? (
      <View style={[styles.progressTrack, { backgroundColor: palette.surfaceAlt }]}>
        <View
          style={{
            height: '100%',
            width: `${t.total > 0 ? Math.round((t.received / t.total) * 100) : 0}%`,
            backgroundColor: palette.primary,
            borderRadius: 999,
          }}
        />
      </View>
    ) : null;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ paddingBottom: 36 }}>
      <FastImage
        source={{ uri: item.thumbnail, priority: FastImage.priority.high }}
        style={{ width: '100%', height: 240 } as any}
        resizeMode={FastImage.resizeMode.cover}
      />
      <View style={{ padding: spacing.md }}>
        <Text style={{ color: palette.text, fontSize: 20, fontWeight: '800', lineHeight: 26 }}>
          {item.title}
        </Text>
        <Text style={{ color: palette.textDim, fontSize: 13.5, marginTop: 6 }}>
          {item.channel}
          {item.views ? ` • ${item.views}` : ''}
          {item.published ? ` • ${item.published}` : ''}
          {item.duration ? ` • ${item.duration}` : ''}
        </Text>

        <Pressable
          onPress={() => toggleFavorite(item)}
          style={[
            styles.favBtn,
            {
              borderColor: palette.primary,
              backgroundColor: isFav ? palette.primary : 'transparent',
            },
          ]}>
          <Text style={{ color: isFav ? '#fff' : palette.primary, fontWeight: '700' }}>
            {isFav ? '♥  In Favorites' : '♡  Add to Favorites'}
          </Text>
        </Pressable>

        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          <Pressable
            onPress={async () => {
              await playAudio(item, [item, ...related]);
              navigation.navigate('Player');
            }}
            style={[styles.playBtn, { backgroundColor: palette.primary }]}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>▶  Play Song</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              playVideo(item, [item, ...related]);
              navigation.navigate('Player');
            }}
            style={[styles.playBtn, { backgroundColor: palette.secondary }]}>
            <Text style={{ color: '#082F38', fontWeight: '800' }}>▶  Watch Video</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => setShowPlaylists(v => !v)}
          style={[styles.favBtn, { borderColor: palette.secondary, marginTop: 10 }]}>
          <Text style={{ color: palette.secondary, fontWeight: '700' }}>
            ＋  Add to Playlist
          </Text>
        </Pressable>
        {showPlaylists ? (
          <View style={{ marginTop: 8 }}>
            {playlists.length === 0 ? (
              <Pressable
                onPress={() => {
                  const id = createPlaylist('My Playlist');
                  addToPlaylist(id, item);
                  setNote('Created "My Playlist" and added this item.');
                  setShowPlaylists(false);
                }}>
                <Text style={{ color: palette.textDim, fontSize: 14, paddingVertical: 6 }}>
                  No playlists yet — tap to create "My Playlist" and add
                </Text>
              </Pressable>
            ) : (
              playlists.map(pl => {
                const has = pl.items.some(i => i.id === item.id);
                return (
                  <Pressable
                    key={pl.id}
                    disabled={has}
                    onPress={() => {
                      addToPlaylist(pl.id, item);
                      setNote(`Added to "${pl.name}".`);
                      setShowPlaylists(false);
                    }}
                    style={[styles.plPick, { backgroundColor: palette.surface }]}>
                    <Text style={{ color: palette.text, fontSize: 14.5 }}>
                      {pl.name}
                    </Text>
                    <Text style={{ color: has ? palette.secondary : palette.textDim, fontSize: 12.5 }}>
                      {has ? 'Already added' : `${pl.items.length} item(s) — tap to add`}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </View>
        ) : null}

        <SectionHeader title="Download Song (MP3)" palette={palette} />
        <View style={styles.chipRow}>
          {MP3_QUALITIES.map(q => (
            <Chip
              key={q}
              label={`${q} kbps`}
              active={mp3q === q}
              palette={palette}
              onPress={() => setMp3q(q)}
            />
          ))}
        </View>
        <Pressable
          disabled={!!mp3Done || mp3Task?.status === 'downloading' || mp3Task?.status === 'queued'}
          onPress={() => startDownload('mp3')}
          style={[styles.dlBtn, { backgroundColor: palette.primary, opacity: mp3Done ? 0.6 : 1 }]}>
          <Text style={styles.dlText}>
            {mp3Done ? '✓  Downloaded' : '⬇  Download MP3'}
          </Text>
        </Pressable>
        {progressBar(mp3Task)}
        <Text style={{ color: palette.textDim, fontSize: 12.5, marginTop: 6 }}>
          {taskLabel(mp3Task, !!mp3Done)}
          {mp3Done ? ` • ${formatBytes(mp3Done.size)}` : ''}
        </Text>

        <SectionHeader title="Download Video (MP4)" palette={palette} />
        <View style={styles.chipRow}>
          {MP4_QUALITIES.map(q => (
            <Chip
              key={q}
              label={`${q}p`}
              active={mp4q === q}
              palette={palette}
              onPress={() => setMp4q(q)}
            />
          ))}
        </View>
        <Pressable
          disabled={!!mp4Done || mp4Task?.status === 'downloading' || mp4Task?.status === 'queued'}
          onPress={() => startDownload('mp4')}
          style={[styles.dlBtn, { backgroundColor: palette.secondary, opacity: mp4Done ? 0.6 : 1 }]}>
          <Text style={[styles.dlText, { color: '#082F38' }]}>
            {mp4Done ? '✓  Downloaded' : '⬇  Download MP4'}
          </Text>
        </Pressable>
        {progressBar(mp4Task)}
        <Text style={{ color: palette.textDim, fontSize: 12.5, marginTop: 6 }}>
          {taskLabel(mp4Task, !!mp4Done)}
          {mp4Done ? ` • ${formatBytes(mp4Done.size)}` : ''}
        </Text>

        {note ? (
          <Text style={{ color: palette.secondary, marginTop: 12, fontSize: 13.5 }}>
            {note}
          </Text>
        ) : null}

        {related.length > 0 ? (
          <>
            <SectionHeader title="Up Next" palette={palette} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {related.slice(0, 10).map(r => (
                <MediaCard
                  key={r.id}
                  item={r}
                  palette={palette}
                  onPress={() => navigation.push('Details', { item: r })}
                />
              ))}
            </ScrollView>
          </>
        ) : (
          <View style={{ marginTop: spacing.lg, alignItems: 'center' }}>
            <ActivityIndicator color={palette.primary} />
          </View>
        )}
      </View>
      <View style={{ height: radius.lg }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  favBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 14,
  },
  playBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    marginRight: 8,
  },
  plPick: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 6,
  },
  chipRow: { flexDirection: 'row', marginBottom: spacing.sm },
  dlBtn: {
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  dlText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    marginTop: 10,
    overflow: 'hidden',
  },
});
