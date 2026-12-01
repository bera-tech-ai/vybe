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
import { useNavigation } from '@react-navigation/native';
import { searchMedia, type MediaItem } from '../services/casper';
import { usePalette } from '../store/useStore';
import { MediaCard, SectionHeader } from '../components/cards';
import { radius, spacing } from '../theme';

interface Shelves {
  trending: MediaItem[];
  videos: MediaItem[];
  fresh: MediaItem[];
  recommended: MediaItem[];
}

export default function HomeScreen() {
  const palette = usePalette();
  const navigation = useNavigation<any>();
  const [shelves, setShelves] = useState<Shelves | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const [trending, videos, fresh, recommended] = await Promise.all([
        searchMedia('trending music 2026'),
        searchMedia('popular music videos 2026'),
        searchMedia('new songs 2026'),
        searchMedia('afrobeats hits'),
      ]);
      setShelves({ trending, videos, fresh, recommended });
    } catch {
      setError('Could not reach the music provider. Check your connection.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const hero = shelves?.trending[0];

  const openItem = (item: MediaItem) => navigation.navigate('Details', { item });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: spacing.md, paddingBottom: 32 }}>
      <View style={styles.headerRow}>
        <View>
          <Text style={{ color: palette.textDim, fontSize: 13 }}>{greeting}</Text>
          <Text style={[styles.logo, { color: palette.text }]}>
            VYB<Text style={{ color: palette.primary }}>E</Text>
          </Text>
        </View>
        <Text style={{ color: palette.textDim, fontSize: 12 }}>
          Your Media. Your World.
        </Text>
      </View>

      <Pressable
        onPress={() => navigation.navigate('Search')}
        style={[styles.searchBar, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={{ color: palette.textDim, fontSize: 15 }}>
          Search music, videos...
        </Text>
      </Pressable>

      {error ? (
        <View style={styles.center}>
          <Text style={{ color: palette.danger, textAlign: 'center' }}>{error}</Text>
          <Pressable
            onPress={load}
            style={[styles.retryBtn, { backgroundColor: palette.primary }]}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Retry</Text>
          </Pressable>
        </View>
      ) : !shelves ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.primary} size="large" />
          <Text style={{ color: palette.textDim, marginTop: 10 }}>
            Loading your vybe...
          </Text>
        </View>
      ) : (
        <>
          {hero ? (
            <Pressable onPress={() => openItem(hero)} style={styles.heroWrap}>
              <FastImage
                source={{ uri: hero.thumbnail, priority: FastImage.priority.high }}
                style={styles.heroImg as any}
                resizeMode={FastImage.resizeMode.cover}
              />
              <View style={styles.heroOverlay}>
                <Text style={styles.heroTitle} numberOfLines={2}>
                  {hero.title}
                </Text>
                <Text style={styles.heroMeta}>
                  {hero.channel} • Music • Videos • More
                </Text>
                <View style={styles.playBtn}>
                  <Text style={{ color: '#fff', fontWeight: '800' }}>▶  Open</Text>
                </View>
              </View>
            </Pressable>
          ) : null}

          <SectionHeader title="Trending Music" palette={palette} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {shelves.trending.slice(0, 10).map(item => (
              <MediaCard key={item.id} item={item} palette={palette} onPress={() => openItem(item)} />
            ))}
          </ScrollView>

          <SectionHeader title="Popular Videos" palette={palette} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {shelves.videos.slice(0, 10).map(item => (
              <MediaCard key={item.id} item={item} palette={palette} width={210} onPress={() => openItem(item)} />
            ))}
          </ScrollView>

          <SectionHeader title="New Releases" palette={palette} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {shelves.fresh.slice(0, 10).map(item => (
              <MediaCard key={item.id} item={item} palette={palette} onPress={() => openItem(item)} />
            ))}
          </ScrollView>

          <SectionHeader title="Recommended For You" palette={palette} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {shelves.recommended.slice(0, 10).map(item => (
              <MediaCard key={item.id} item={item} palette={palette} onPress={() => openItem(item)} />
            ))}
          </ScrollView>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: spacing.md,
  },
  logo: { fontSize: 30, fontWeight: '900', letterSpacing: 1 },
  searchBar: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  center: { alignItems: 'center', paddingVertical: 60 },
  retryBtn: {
    marginTop: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
  },
  heroWrap: { marginTop: spacing.md, borderRadius: radius.lg, overflow: 'hidden' },
  heroImg: { width: '100%', height: 210 },
  heroOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    backgroundColor: 'rgba(10,10,14,0.55)',
  },
  heroTitle: { color: '#fff', fontSize: 19, fontWeight: '800' },
  heroMeta: { color: '#D4D4D8', fontSize: 12.5, marginTop: 3 },
  playBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#A855F7',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    marginTop: 10,
  },
});
