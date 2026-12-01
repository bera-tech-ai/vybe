import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { searchMedia, type MediaItem } from '../services/casper';
import { usePalette } from '../store/useStore';
import { Chip, EmptyState, MediaCard } from '../components/cards';
import { spacing } from '../theme';

const TABS: Array<{ label: string; query: string }> = [
  { label: 'Popular', query: 'popular music videos 2026' },
  { label: 'Official Videos', query: 'official music video 2026' },
  { label: 'Live', query: 'live music performances' },
  { label: 'Concerts', query: 'concert live music' },
  { label: 'African', query: 'african music videos' },
];

const CARD_W = (Dimensions.get('window').width - spacing.md * 3) / 2;

export default function VideosScreen() {
  const palette = usePalette();
  const navigation = useNavigation<any>();
  const [active, setActive] = useState(0);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const run = async (q: string) => {
    setLoading(true);
    setError(null);
    try {
      setItems(await searchMedia(q));
    } catch {
      setError('Could not load videos. Check your connection.');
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
      <Text style={[styles.title, { color: palette.text }]}>Videos</Text>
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
        <EmptyState title="No videos found" palette={palette} />
      ) : (
        <FlatList
          data={items}
          numColumns={2}
          keyExtractor={it => it.id}
          renderItem={({ item }) => (
            <MediaCard
              item={item}
              palette={palette}
              width={CARD_W}
              onPress={() => navigation.navigate('Details', { item })}
            />
          )}
          columnWrapperStyle={{ justifyContent: 'space-between' }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '900', marginBottom: spacing.xs },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
