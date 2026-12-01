import React, { useEffect, useRef, useState } from 'react';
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
import {
  searchMedia,
  suggestions,
  type MediaItem,
} from '../services/casper';
import { usePalette, useStore } from '../store/useStore';
import { Chip, EmptyState, MediaCard, SongRow } from '../components/cards';
import { spacing } from '../theme';

type Mode = 'all' | 'songs' | 'videos';

export default function SearchScreen() {
  const palette = usePalette();
  const navigation = useNavigation<any>();
  const recentSearches = useStore(s => s.recentSearches);
  const addRecentSearch = useStore(s => s.addRecentSearch);
  const clearRecentSearches = useStore(s => s.clearRecentSearches);

  const [query, setQuery] = useState('');
  const [suggs, setSuggs] = useState<string[]>([]);
  const [results, setResults] = useState<MediaItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('all');
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    if (!query.trim() || results) {
      setSuggs([]);
      return;
    }
    debounce.current = setTimeout(async () => {
      try {
        setSuggs(await suggestions(query.trim()));
      } catch {
        setSuggs([]);
      }
    }, 300);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const run = async (q: string) => {
    const term = q.trim();
    if (!term) return;
    setQuery(term);
    setSuggs([]);
    setLoading(true);
    setError(null);
    addRecentSearch(term);
    try {
      setResults(await searchMedia(term));
    } catch {
      setError('Search failed. Check your connection and try again.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg, padding: spacing.md }}>
      <TextInput
        autoFocus
        value={query}
        onChangeText={t => {
          setQuery(t);
          setResults(null);
        }}
        onSubmitEditing={() => run(query)}
        placeholder="Search music, videos, artists..."
        placeholderTextColor={palette.textDim}
        style={[
          styles.input,
          { backgroundColor: palette.surface, color: palette.text, borderColor: palette.border },
        ]}
        returnKeyType="search"
      />

      {suggs.length > 0 ? (
        <View style={{ marginTop: spacing.sm }}>
          {suggs.slice(0, 6).map(s => (
            <Pressable key={s} onPress={() => run(s)} style={styles.suggRow}>
              <Text style={{ color: palette.textDim, fontSize: 15 }}>⌕  {s}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {!results && !loading && suggs.length === 0 ? (
        <View style={{ marginTop: spacing.md }}>
          {recentSearches.length > 0 ? (
            <>
              <View style={styles.rowBetween}>
                <Text style={{ color: palette.text, fontWeight: '700', fontSize: 15 }}>
                  Recent searches
                </Text>
                <Pressable onPress={clearRecentSearches}>
                  <Text style={{ color: palette.secondary, fontSize: 13 }}>Clear</Text>
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                {recentSearches.map(r => (
                  <Chip key={r} label={r} palette={palette} onPress={() => run(r)} />
                ))}
              </ScrollView>
            </>
          ) : (
            <EmptyState
              title="Search VYBE"
              hint="Songs, music videos, artists — one search for everything."
              palette={palette}
            />
          )}
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.primary} size="large" />
        </View>
      ) : error ? (
        <EmptyState title="Something went wrong" hint={error} palette={palette} />
      ) : results ? (
        <>
          <View style={{ flexDirection: 'row', marginVertical: spacing.sm }}>
            <Chip label="All" active={mode === 'all'} palette={palette} onPress={() => setMode('all')} />
            <Chip label="Songs" active={mode === 'songs'} palette={palette} onPress={() => setMode('songs')} />
            <Chip label="Videos" active={mode === 'videos'} palette={palette} onPress={() => setMode('videos')} />
          </View>
          {results.length === 0 ? (
            <EmptyState title="No results" hint="Try different words or an artist name." palette={palette} />
          ) : mode === 'videos' ? (
            <FlatList
              data={results}
              keyExtractor={it => `v-${it.id}`}
              renderItem={({ item }) => (
                <View style={{ marginBottom: spacing.md }}>
                  <MediaCard
                    item={item}
                    palette={palette}
                    width={340}
                    onPress={() => navigation.navigate('Details', { item })}
                  />
                </View>
              )}
              showsVerticalScrollIndicator={false}
            />
          ) : (
            <FlatList
              data={results}
              keyExtractor={it => it.id}
              renderItem={({ item }) => (
                <SongRow
                  item={item}
                  palette={palette}
                  onPress={() => navigation.navigate('Details', { item })}
                />
              )}
              showsVerticalScrollIndicator={false}
            />
          )}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 15.5,
  },
  suggRow: { paddingVertical: 10 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
