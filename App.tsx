// MINIMAL SHELL — diagnostic build only.
// Renders a static screen with zero navigation, zero store and zero
// native-service calls, to bisect the launch crash. The full app lives
// in git history (commit 91de45f) and in ~/workspace/vybe-build/App.full.tsx.bak.
import React from 'react';
import { Text, View } from 'react-native';

export default function App() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#101114',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}>
      <Text style={{ color: '#A855F7', fontSize: 42, fontWeight: '900' }}>
        VYBE
      </Text>
      <Text style={{ color: '#FFFFFF', fontSize: 16, marginTop: 12 }}>
        Shell test build
      </Text>
      <Text
        style={{ color: '#A1A1AA', fontSize: 13, marginTop: 8, textAlign: 'center' }}>
        If you can read this, the app foundation works and the crash is in
        the full app code — a fixed build follows.
      </Text>
    </View>
  );
}
