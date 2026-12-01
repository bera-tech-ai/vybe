import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { usePalette, useStore } from '../store/useStore';
import { usePlayer } from '../store/playerStore';
import { EmptyState, SongRow } from '../components/cards';
import { spacing } from '../theme';

export default function PlaylistScreen({ route }: any) {
  const palette = usePalette();
  const navigation = useNavigation<any>();
  const playlistId: string = route.params.playlistId;
  const playlist = useStore(s => s.playlists.find(p => p.id === playlistId));
  const renamePlaylist = useStore(s => s.renamePlaylist);
  const deletePlaylist = useStore(s => s.deletePlaylist);
  const removeFromPlaylist = useStore(s => s.removeFromPlaylist);
  const playAudio = usePlayer(s => s.playAudio);
  const toggleShuffleState = usePlayer(s => s.toggleShuffle);
  const shuffleOn = usePlayer(s => s.shuffle);

  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!playlist) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.bg }}>
        <EmptyState title="Playlist not found" palette={palette} />
      </View>
    );
  }

  const playAll = async (shuffleFirst: boolean) => {
    if (!playlist.items.length) return;
    if (shuffleFirst && !shuffleOn) await toggleShuffleState();
    if (!shuffleFirst && shuffleOn) await toggleShuffleState();
    await playAudio(playlist.items[0], playlist.items);
    navigation.navigate('Player');
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: spacing.md, paddingBottom: 36 }}>
      {renaming ? (
        <View style={styles.renameRow}>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            placeholder="Playlist name"
            placeholderTextColor={palette.textDim}
            style={[
              styles.input,
              { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
            ]}
          />
          <Pressable
            onPress={() => {
              if (name.trim()) renamePlaylist(playlist.id, name.trim());
              setRenaming(false);
            }}
            style={[styles.smallBtn, { backgroundColor: palette.primary }]}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Save</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text style={{ color: palette.text, fontSize: 24, fontWeight: '900' }}>
            {playlist.name}
          </Text>
          <Text style={{ color: palette.textDim, fontSize: 13, marginTop: 2 }}>
            {playlist.items.length} item(s)
          </Text>
          <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
            <Pressable onPress={() => { setName(playlist.name); setRenaming(true); }}>
              <Text style={{ color: palette.secondary, fontSize: 13.5, fontWeight: '700', marginRight: 18 }}>
                Rename
              </Text>
            </Pressable>
            {confirmDelete ? (
              <Pressable
                onPress={() => {
                  deletePlaylist(playlist.id);
                  navigation.goBack();
                }}>
                <Text style={{ color: palette.danger, fontSize: 13.5, fontWeight: '700' }}>
                  Tap again to delete playlist
                </Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => setConfirmDelete(true)}>
                <Text style={{ color: palette.danger, fontSize: 13.5, fontWeight: '700' }}>
                  Delete playlist
                </Text>
              </Pressable>
            )}
          </View>
        </>
      )}

      {playlist.items.length > 0 ? (
        <View style={{ flexDirection: 'row', marginVertical: spacing.md }}>
          <Pressable
            onPress={() => playAll(false)}
            style={[styles.playAllBtn, { backgroundColor: palette.primary }]}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>▶  Play All</Text>
          </Pressable>
          <Pressable
            onPress={() => playAll(true)}
            style={[styles.playAllBtn, { backgroundColor: palette.secondary }]}>
            <Text style={{ color: '#082F38', fontWeight: '800' }}>🔀  Shuffle</Text>
          </Pressable>
        </View>
      ) : (
        <EmptyState
          title="This playlist is empty"
          hint="Open any song or video and tap Add to Playlist."
          palette={palette}
        />
      )}

      {playlist.items.map(item => (
        <SongRow
          key={item.id}
          item={item}
          palette={palette}
          onPress={() => navigation.navigate('Details', { item })}
          right={
            <Pressable
              onPress={() => removeFromPlaylist(playlist.id, item.id)}
              hitSlop={8}>
              <Text style={{ color: palette.danger, fontSize: 13 }}>Remove</Text>
            </Pressable>
          }
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  renameRow: { flexDirection: 'row', alignItems: 'center' },
  input: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    marginRight: 8,
  },
  smallBtn: {
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  playAllBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    marginRight: 8,
  },
});
