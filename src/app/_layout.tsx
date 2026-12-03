import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: '#0b0f19' }}>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }} />
    </View>
  );
}