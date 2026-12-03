import { Stack } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';

export default function RootLayout() {
  const [ready, setReady] = useState(Platform.OS !== 'web');

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let active = true;

    (async () => {
      try {
        if (!(globalThis as any).CanvasKit) {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          const CanvasKitInit = require('canvaskit-wasm/bin/full/canvaskit');
          const ck = await CanvasKitInit({
            locateFile: (file: string) => `/${file}`,
          });
          (globalThis as any).CanvasKit = ck;
        }
      } catch (e) {
        console.warn('CanvasKit init warning:', e);
      } finally {
        if (active) setReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0B1020', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#38BDF8" />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
