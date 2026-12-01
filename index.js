/**
 * @format
 */

import { AppRegistry } from 'react-native';
import TrackPlayer from 'react-native-track-player';
import { name as appName } from './app.json';
import playbackService from './src/services/playbackService';

let RootComponent;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  RootComponent = require('./App').default;
} catch (e) {
  // Startup failed during module load. Register a screen that shows
  // the actual error instead of dying silently, so it can be reported.
  const React = require('react');
  const { ScrollView, Text, View } = require('react-native');
  const message = e && e.message ? String(e.message) : String(e);
  const stack = e && e.stack ? String(e.stack) : '';
  RootComponent = function CrashReport() {
    return React.createElement(
      View,
      { style: { flex: 1, backgroundColor: '#101114', padding: 20, paddingTop: 60 } },
      React.createElement(
        Text,
        { style: { color: '#A855F7', fontSize: 20, fontWeight: '800', marginBottom: 12 } },
        'VYBE startup error',
      ),
      React.createElement(
        ScrollView,
        null,
        React.createElement(
          Text,
          { style: { color: '#FFFFFF', fontSize: 13 } },
          message + '\n\n' + stack,
        ),
      ),
    );
  };
}

AppRegistry.registerComponent(appName, () => RootComponent);
TrackPlayer.registerPlaybackService(() => playbackService);
