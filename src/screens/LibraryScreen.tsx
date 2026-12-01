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
import { EmptyState, SectionHeader, SongRow } from '../components/cards';
import { radius, spacing } from '../theme';

export default function LibraryScreen() {
  const palette = usePalette();
  const navigation = useNavigation<any>();
  const favorites = useStore(s => s.favorites);
  const recentlyPlayed = useStore(s => s.recentlyPlayed);
  const playlists = useStore(s => s.playlists);
  const createPlaylist = useStore(s => s.createPlaylist);
  const favList = Object.values(favorites);
  const [newName, setNewName] = useState('');

  const create = () => {
    const name = newName.trim();
    if (!name) return;
    const id = createPlaylist(name);
    setNewName('');
    navigation.navigate('Playlist', { playlistId: id });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: spacing.md, paddingBottom: 32 }}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: palette.text }]}>Library</Text>
        <Pressable onPress={() => navigation.navigate('Settings')}>
          <Text style={{ color: palette.secondary, fontSize: 15, fontWeight: '700' }}>
            ⚙ Settings
          </Text>
        </Pressable>
      </View>

      <SectionHeader title="Playlists" palette={palette} />
      <View style={styles.createRow}>
        <TextInput
          value={newName}
          onChangeText={setNewName}
          placeholder="New playlist name"
          placeholderTextColor={palette.textDim}
          onSubmitEditing={create}
          style={[
            styles.input,
            { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
          ]}
        />
        <Pressable
          onPress={create}
          style={[styles.createBtn, { backgroundColor: palette.primary }]}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>Create</Text>
        </Pressable>
      </View>
      {playlists.length === 0 ? (
        <EmptyState
          title="No playlists yet"
          hint="Create one above, then add songs from any Details page."
          palette={palette}
        />
      ) : (
        playlists.map(pl => (
          <Pressable
            key={pl.id}
            onPress={() => navigation.navigate('Playlist', { playlistId: pl.id })}
            style={[styles.playlistRow, { backgroundColor: palette.surface }]}>
            <View style={[styles.plIcon, { backgroundColor: palette.primary }]}>
              <Text style={{ color: '#fff', fontSize: 16 }}>♫</Text>
            </View>
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={{ color: palette.text, fontWeight: '700', fontSize: 15 }}>
                {pl.name}
              </Text>
              <Text style={{ color: palette.textDim, fontSize: 12 }}>
                {pl.items.length} item(s)
              </Text>
            </View>
            <Text style={{ color: palette.textDim, fontSize: 18 }}>›</Text>
          </Pressable>
        ))
      )}

      <SectionHeader title="Favorites" palette={palette} />
      {favList.length === 0 ? (
        <EmptyState
          title="No favorites yet"
          hint="Tap the heart on any song or video and it will live here."
          palette={palette}
        />
      ) : (
        favList.map(item => (
          <SongRow
            key={item.id}
            item={item}
            palette={palette}
            onPress={() => navigation.navigate('Details', { item })}
          />
        ))
      )}

      <SectionHeader title="Recently Played" palette={palette} />
      {recentlyPlayed.length === 0 ? (
        <EmptyState
          title="Nothing played yet"
          hint="What you open will show up here."
          palette={palette}
        />
      ) : (
        recentlyPlayed.map(item => (
          <SongRow
            key={item.id}
            item={item}
            palette={palette}
            onPress={() => navigation.navigate('Details', { item })}
          />
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 26, fontWeight: '900' },
  createRow: { flexDirection: 'row', alignItems: 'center' },
  input: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14.5,
    marginRight: 8,
  },
  createBtn: {
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: radius.md,
    marginBottom: 8,
  },
  plIcon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
