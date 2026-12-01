import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import { usePalette, useStore } from '../store/useStore';
import { formatBytes } from '../services/files';
import { Chip, SectionHeader } from '../components/cards';
import { MP3_QUALITIES, MP4_QUALITIES } from '../services/casper';
import { spacing } from '../theme';
import { version } from '../../package.json';

function Row({
  label,
  palette,
  right,
  onPress,
}: {
  label: string;
  palette: any;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  const body = (
    <>
      <Text style={{ color: palette.text, fontSize: 15 }}>{label}</Text>
      {right}
    </>
  );
  const style = [styles.row, { backgroundColor: palette.surface }];
  return onPress ? (
    <Pressable onPress={onPress} style={style}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

export default function SettingsScreen() {
  const palette = usePalette();
  const themeMode = useStore(s => s.themeMode);
  const toggleTheme = useStore(s => s.toggleTheme);
  const mp3q = useStore(s => s.defaultMp3Quality);
  const mp4q = useStore(s => s.defaultMp4Quality);
  const setMp3q = useStore(s => s.setDefaultMp3Quality);
  const setMp4q = useStore(s => s.setDefaultMp4Quality);
  const wifiOnly = useStore(s => s.wifiOnly);
  const setWifiOnly = useStore(s => s.setWifiOnly);
  const downloads = useStore(s => s.downloads);
  const [cacheMsg, setCacheMsg] = useState<string | null>(null);

  const totalSize = downloads.reduce((sum, d) => sum + d.size, 0);

  const clearCache = async () => {
    try {
      await FastImage.clearMemoryCache();
      await FastImage.clearDiskCache();
      setCacheMsg('Image cache cleared.');
    } catch {
      setCacheMsg('Could not clear the cache.');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{ padding: spacing.md, paddingBottom: 36 }}>
      <SectionHeader title="Appearance" palette={palette} />
      <Row
        label="Theme"
        palette={palette}
        onPress={toggleTheme}
        right={
          <Text style={{ color: palette.secondary, fontWeight: '700', fontSize: 14 }}>
            {themeMode === 'dark' ? 'Dark' : 'Light'} — tap to switch
          </Text>
        }
      />

      <SectionHeader title="Download Quality" palette={palette} />
      <Text style={[styles.subLabel, { color: palette.textDim }]}>Songs (MP3)</Text>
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
      <Text style={[styles.subLabel, { color: palette.textDim }]}>Videos (MP4)</Text>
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

      <SectionHeader title="Downloads" palette={palette} />
      <Row
        label="Wi-Fi only downloads"
        palette={palette}
        onPress={() => setWifiOnly(!wifiOnly)}
        right={
          <Text style={{ color: wifiOnly ? palette.secondary : palette.textDim, fontWeight: '700', fontSize: 14 }}>
            {wifiOnly ? 'On' : 'Off'}
          </Text>
        }
      />
      <Row
        label="Storage used by downloads"
        palette={palette}
        right={
          <Text style={{ color: palette.textDim, fontSize: 13.5 }}>
            {downloads.length} file(s) • {formatBytes(totalSize)}
          </Text>
        }
      />
      <Row
        label="Clear image cache"
        palette={palette}
        onPress={clearCache}
        right={<Text style={{ color: palette.secondary, fontWeight: '700', fontSize: 14 }}>Clear</Text>}
      />
      {cacheMsg ? (
        <Text style={{ color: palette.textDim, fontSize: 13, marginTop: 4 }}>{cacheMsg}</Text>
      ) : null}

      <SectionHeader title="About" palette={palette} />
      <Row
        label="VYBE"
        palette={palette}
        right={
          <Text style={{ color: palette.textDim, fontSize: 13.5 }}>
            Version {version} • Your Media. Your World.
          </Text>
        }
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
  },
  subLabel: { fontSize: 13, marginBottom: 6, marginTop: 2 },
  chipRow: { flexDirection: 'row', marginBottom: spacing.sm },
});
