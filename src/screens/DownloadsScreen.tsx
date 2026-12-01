import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import { useNavigation } from '@react-navigation/native';
import { usePalette, useStore } from '../store/useStore';
import {
  cancelDownload,
  deleteCompleted,
  pauseDownload,
  renameCompleted,
  resumeDownload,
  useDownloads,
  type DownloadTask,
} from '../services/downloadManager';
import { formatBytes, formatEta, formatSpeed } from '../services/files';
import { Chip, EmptyState, SectionHeader, SongRow } from '../components/cards';
import { radius, spacing } from '../theme';

function ActionBtn({
  label,
  color,
  onPress,
}: {
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.actionBtn, { borderColor: color }]}>
      <Text style={{ color, fontSize: 12.5, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function TaskCard({ task, palette }: { task: DownloadTask; palette: any }) {
  const pct =
    task.total > 0 ? Math.round((task.received / task.total) * 100) : 0;
  return (
    <View style={[styles.taskCard, { backgroundColor: palette.surface }]}>
      <View style={{ flexDirection: 'row' }}>
        <FastImage
          source={{ uri: task.item.thumbnail }}
          style={styles.taskThumb as any}
          resizeMode={FastImage.resizeMode.cover}
        />
        <View style={{ flex: 1, marginLeft: spacing.md }}>
          <Text numberOfLines={1} style={{ color: palette.text, fontWeight: '600', fontSize: 14.5 }}>
            {task.item.title}
          </Text>
          <Text style={{ color: palette.textDim, fontSize: 12 }}>
            {task.format.toUpperCase()} •{' '}
            {task.format === 'mp3' ? `${task.quality} kbps` : `${task.quality}p`} •{' '}
            {task.status === 'downloading'
              ? `${pct}% • ${formatBytes(task.received)} of ${formatBytes(task.total)}`
              : task.status === 'queued'
                ? 'Queued'
                : task.status === 'paused'
                  ? `Paused • ${formatBytes(task.received)} saved`
                  : `Failed • ${task.error ?? ''}`}
          </Text>
          {task.status === 'downloading' ? (
            <Text style={{ color: palette.secondary, fontSize: 12 }}>
              {formatSpeed(task.speedBps)}
              {task.etaSec ? ` • ${formatEta(task.etaSec)}` : ''}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={[styles.progressTrack, { backgroundColor: palette.surfaceAlt }]}>
        <View
          style={{
            height: '100%',
            width: `${pct}%`,
            backgroundColor:
              task.status === 'failed' ? palette.danger : palette.primary,
            borderRadius: 999,
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', marginTop: 10 }}>
        {task.status === 'downloading' ? (
          <ActionBtn label="Pause" color={palette.primary} onPress={() => pauseDownload(task.key)} />
        ) : null}
        {task.status === 'paused' || task.status === 'failed' ? (
          <ActionBtn
            label={task.status === 'failed' ? 'Retry' : 'Resume'}
            color={palette.secondary}
            onPress={() => resumeDownload(task.key)}
          />
        ) : null}
        <ActionBtn label="Cancel" color={palette.danger} onPress={() => cancelDownload(task.key)} />
      </View>
    </View>
  );
}

export default function DownloadsScreen() {
  const palette = usePalette();
  const navigation = useNavigation<any>();
  const downloads = useStore(s => s.downloads);
  const tasksMap = useDownloads(s => s.tasks);
  const order = useDownloads(s => s.order);
  const tasks = order
    .map(k => tasksMap[k])
    .filter((t): t is DownloadTask => !!t);
  const totalSize = downloads.reduce((sum, d) => sum + d.size, 0);
  const [sort, setSort] = useState<'recent' | 'name' | 'size'>('recent');
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const sorted = [...downloads].sort((a, b) =>
    sort === 'name'
      ? a.item.title.localeCompare(b.item.title)
      : sort === 'size'
        ? b.size - a.size
        : b.downloadedAt - a.downloadedAt,
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: spacing.md, paddingBottom: 32 }}>
      <Text style={[styles.title, { color: palette.text }]}>Downloads</Text>
      <Text style={{ color: palette.textDim, fontSize: 13 }}>
        {downloads.length > 0
          ? `${downloads.length} file(s) • ${formatBytes(totalSize)} on this device`
          : 'Your offline media lives here.'}
      </Text>

      {tasks.length > 0 ? (
        <>
          <SectionHeader title="In Progress" palette={palette} />
          {tasks.map(t => (
            <TaskCard key={t.key} task={t} palette={palette} />
          ))}
        </>
      ) : null}

      <SectionHeader title="Completed" palette={palette} />
      {downloads.length === 0 ? (
        <EmptyState
          title="No downloads yet"
          hint="Open any song or video and tap Download — it will appear here and play offline."
          palette={palette}
        />
      ) : (
        <>
          <View style={{ flexDirection: 'row', marginBottom: spacing.sm }}>
            <Chip label="Recent" active={sort === 'recent'} palette={palette} onPress={() => setSort('recent')} />
            <Chip label="Name" active={sort === 'name'} palette={palette} onPress={() => setSort('name')} />
            <Chip label="Size" active={sort === 'size'} palette={palette} onPress={() => setSort('size')} />
          </View>
          {sorted.map(d => (
            <View key={d.key}>
              <SongRow
                item={d.item}
                palette={palette}
                onPress={() => navigation.navigate('Details', { item: d.item })}
                right={
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ color: palette.secondary, fontSize: 12, fontWeight: '700' }}>
                      {d.format.toUpperCase()} • {d.format === 'mp3' ? `${d.quality} kbps` : `${d.quality}p`}
                    </Text>
                    <Text style={{ color: palette.textDim, fontSize: 12 }}>
                      {formatBytes(d.size)}
                    </Text>
                    <View style={{ flexDirection: 'row', marginTop: 4 }}>
                      <Pressable
                        onPress={() => {
                          setRenamingKey(d.key);
                          setRenameText(d.item.title);
                        }}
                        hitSlop={8}>
                        <Text style={{ color: palette.secondary, fontSize: 12.5, marginRight: 14 }}>
                          Rename
                        </Text>
                      </Pressable>
                      <Pressable onPress={() => deleteCompleted(d)} hitSlop={8}>
                        <Text style={{ color: palette.danger, fontSize: 12.5 }}>
                          Delete
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                }
              />
              {renamingKey === d.key ? (
                <View style={styles.renameRow}>
                  <TextInput
                    autoFocus
                    value={renameText}
                    onChangeText={setRenameText}
                    placeholder="New name"
                    placeholderTextColor={palette.textDim}
                    style={[
                      styles.renameInput,
                      { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
                    ]}
                  />
                  <Pressable
                    onPress={async () => {
                      await renameCompleted(d, renameText);
                      setRenamingKey(null);
                    }}
                    style={[styles.renameSave, { backgroundColor: palette.primary }]}>
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Save</Text>
                  </Pressable>
                  <Pressable onPress={() => setRenamingKey(null)} hitSlop={8}>
                    <Text style={{ color: palette.textDim, fontSize: 13 }}>Cancel</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '900', marginBottom: 2 },
  taskCard: {
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  taskThumb: { width: 76, height: 48, borderRadius: 8 },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    marginTop: 10,
    overflow: 'hidden',
  },
  actionBtn: {
    borderWidth: 1.2,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginRight: 8,
  },
  renameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  renameInput: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    marginRight: 8,
  },
  renameSave: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 10,
  },
});
