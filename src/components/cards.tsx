import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import type { MediaItem } from '../services/casper';
import { radius, spacing, type Palette } from '../theme';

export function SectionHeader({
  title,
  palette,
}: {
  title: string;
  palette: Palette;
}) {
  return (
    <Text style={[styles.section, { color: palette.text }]}>{title}</Text>
  );
}

export function Chip({
  label,
  active,
  palette,
  onPress,
}: {
  label: string;
  active?: boolean;
  palette: Palette;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? palette.primary : palette.chip,
          borderColor: palette.border,
        },
      ]}>
      <Text
        style={{
          color: active ? '#FFFFFF' : palette.textDim,
          fontWeight: active ? '700' : '500',
          fontSize: 13,
        }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function MediaCard({
  item,
  palette,
  width = 150,
  onPress,
}: {
  item: MediaItem;
  palette: Palette;
  width?: number;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={{ width, marginRight: spacing.md }}>
      <FastImage
        source={{ uri: item.thumbnail, priority: FastImage.priority.normal }}
        style={{
          width,
          height: width * 0.62,
          borderRadius: radius.md,
          backgroundColor: palette.surfaceAlt,
        } as any}
        resizeMode={FastImage.resizeMode.cover}
      />
      <Text
        numberOfLines={2}
        style={[styles.cardTitle, { color: palette.text }]}>
        {item.title}
      </Text>
      <Text numberOfLines={1} style={{ color: palette.textDim, fontSize: 12 }}>
        {item.channel}
        {item.duration ? ` • ${item.duration}` : ''}
      </Text>
    </Pressable>
  );
}

export function SongRow({
  item,
  palette,
  onPress,
  right,
}: {
  item: MediaItem;
  palette: Palette;
  onPress?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, { backgroundColor: palette.surface }]}>
      <FastImage
        source={{ uri: item.thumbnail, priority: FastImage.priority.normal }}
        style={styles.rowThumb}
        resizeMode={FastImage.resizeMode.cover}
      />
      <View style={{ flex: 1, marginLeft: spacing.md }}>
        <Text
          numberOfLines={1}
          style={{ color: palette.text, fontWeight: '600', fontSize: 15 }}>
          {item.title}
        </Text>
        <Text numberOfLines={1} style={{ color: palette.textDim, fontSize: 12 }}>
          {item.channel}
          {item.duration ? ` • ${item.duration}` : ''}
          {item.views ? ` • ${item.views}` : ''}
        </Text>
      </View>
      {right}
    </Pressable>
  );
}

export function EmptyState({
  title,
  hint,
  palette,
}: {
  title: string;
  hint?: string;
  palette: Palette;
}) {
  return (
    <View style={styles.empty}>
      <Text style={{ color: palette.text, fontSize: 16, fontWeight: '700' }}>
        {title}
      </Text>
      {hint ? (
        <Text
          style={{
            color: palette.textDim,
            fontSize: 13,
            textAlign: 'center',
            marginTop: 6,
          }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    marginTop: 8,
    lineHeight: 17,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: radius.md,
    marginBottom: 8,
  },
  rowThumb: {
    width: 86,
    height: 54,
    borderRadius: radius.sm,
    backgroundColor: '#262932',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
});
