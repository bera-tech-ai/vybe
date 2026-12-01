import React, { useEffect } from 'react';
import { ScrollView, StatusBar, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import HomeScreen from './src/screens/HomeScreen';
import MusicScreen from './src/screens/MusicScreen';
import VideosScreen from './src/screens/VideosScreen';
import DownloadsScreen from './src/screens/DownloadsScreen';
import LibraryScreen from './src/screens/LibraryScreen';
import SearchScreen from './src/screens/SearchScreen';
import DetailsScreen from './src/screens/DetailsScreen';
import PlayerScreen from './src/screens/PlayerScreen';
import PlaylistScreen from './src/screens/PlaylistScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import MiniPlayer from './src/components/MiniPlayer';
import { hydrateFromDb, usePalette, useStore } from './src/store/useStore';
import { restoreDownloads } from './src/services/downloadManager';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Shows any render/effect crash on screen (with its stack) instead of
// the app silently closing, so the failure can be screenshotted and fixed.
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      const e = this.state.error;
      return (
        <View style={{ flex: 1, backgroundColor: '#101114', padding: 20, paddingTop: 60 }}>
          <Text style={{ color: '#A855F7', fontSize: 20, fontWeight: '800', marginBottom: 12 }}>
            VYBE hit a problem
          </Text>
          <ScrollView>
            <Text style={{ color: '#FFFFFF', fontSize: 13 }}>
              {String(e.message ?? e)}
              {'\n\n'}
              {String(e.stack ?? '')}
            </Text>
          </ScrollView>
        </View>
      );
    }
    return this.props.children;
  }
}

const TAB_ICONS: Record<string, string> = {
  Home: '⌂',
  Music: '♫',
  Videos: '▶',
  Downloads: '⬇',
  Library: '≡',
};

function Tabs() {
  const palette = usePalette();
  return (
    <View style={{ flex: 1 }}>
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textDim,
        tabBarIcon: ({ color }) => (
          <Text style={{ color, fontSize: 21, lineHeight: 24 }}>
            {TAB_ICONS[route.name] ?? '•'}
          </Text>
        ),
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      })}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Music" component={MusicScreen} />
      <Tab.Screen name="Videos" component={VideosScreen} />
      <Tab.Screen name="Downloads" component={DownloadsScreen} />
      <Tab.Screen name="Library" component={LibraryScreen} />
    </Tab.Navigator>
    <MiniPlayer />
    </View>
  );
}

export default function App() {
  const palette = usePalette();
  const themeMode = useStore(s => s.themeMode);

  useEffect(() => {
    (async () => {
      await hydrateFromDb();
      await restoreDownloads();
    })();
  }, []);
  const navTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      background: palette.bg,
      card: palette.surface,
      text: palette.text,
      border: palette.border,
      primary: palette.primary,
    },
  };
  return (
    <ErrorBoundary>
    <SafeAreaProvider>
      <StatusBar
        barStyle={themeMode === 'dark' ? 'light-content' : 'dark-content'}
      />
      <NavigationContainer theme={navTheme}>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: palette.bg },
            headerTintColor: palette.text,
            headerTitleStyle: { fontWeight: '800' },
            contentStyle: { backgroundColor: palette.bg },
          }}>
          <Stack.Screen
            name="Tabs"
            component={Tabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Search"
            component={SearchScreen}
            options={{ title: 'Search' }}
          />
          <Stack.Screen
            name="Details"
            component={DetailsScreen}
            options={{ title: 'VYBE' }}
          />
          <Stack.Screen
            name="Player"
            component={PlayerScreen}
            options={{ title: 'Now Playing' }}
          />
          <Stack.Screen
            name="Playlist"
            component={PlaylistScreen}
            options={{ title: 'Playlist' }}
          />
          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ title: 'Settings' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
    </ErrorBoundary>
  );
}
