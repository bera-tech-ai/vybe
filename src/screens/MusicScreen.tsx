import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { searchMedia, type MediaItem } from '../services/casper';
import { usePalette } from '../store/useStore';
import { usePlayer } from '../store/playerStore';
import { Chip, EmptyState, SongRow } from '../components/cards';
import { spacing } from '../theme';

const TABS: Array<{ label: string; query: string }> = [
  { label: 'Trending', query: 'trending songs 2026' },
  { label: 'New Releases', query: 'new music releases 2026' },
  { label: 'Afrobeats', query: 'afrobeats hits' },
  { label: 'Amapiano', query: 'amapiano hits' },
  { label: 'Hip Hop', query: 'hip hop hits 2026' },
  { label: 'R&B', query: 'rnb hits' },
  { label: 'Gospel', query: 'gospel music hits' },
  { label: 'Dancehall', query: 'dancehall hits' },
];

export default function MusicScreen() {
  const palette = usePalette();
  const navigation = useNavigation<any>();
  const playAudio = usePlayer(s => s.playAudio);
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const run = async (q: string) => {
    setLoading(true);
    setError(null);
    try {
      setItems(await searchMedia(q));
    } catch {
      setError('Search failed. Check your connection and try again.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    run(TABS[active].query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg, padding: spacing.md }}>
      <Text style={[styles.title, { color: palette.text }]}>Music</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={() => query.trim() && run(query.trim())}
        placeholder="Search by title or artist"
        placeholderTextColor={palette.textDim}
        style={[
          styles.input,
          { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
        ]}
        returnKeyType="search"
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, marginVertical: spacing.sm }}>
        {TABS.map((t, i) => (
          <Chip
            key={t.label}
            label={t.label}
            active={i === active}
            palette={palette}
            onPress={() => setActive(i)}
          />
        ))}
      </ScrollView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.primary} size="large" />
        </View>
      ) : error ? (
        <EmptyState title="Something went wrong" hint={error} palette={palette} />
      ) : items.length === 0 ? (
        <EmptyState title="No songs found" hint="Try a different search." palette={palette} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={it => it.id}
          renderItem={({ item }) => (
            <SongRow
              item={item}
              palette={palette}
              onPress={() => navigation.navigate('Details', { item })}
              right={
                <Pressable
                  onPress={() => playAudio(item, items)}
                  hitSlop={10}
                  style={[styles.quickPlay, { backgroundColor: palette.primary }]}>
                  <Text style={{ color: '#fff', fontSize: 13 }}>▶</Text>
                </Pressable>
              }
            />
          )}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '900', marginBottom: spacing.sm },
  input: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 11,
    fontSize: 15,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  quickPlay: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
});
