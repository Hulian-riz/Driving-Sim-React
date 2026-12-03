import { useState } from 'react';
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { ManualScreen } from './ManualScreen';
import { ProgressScreen } from './ProgressScreen';
import { SettingsScreen } from './SettingsAndDbScreens';
import { TutorialScreen } from './TutorialScreen';

interface MainMenuScreenProps {
  username: string;
  onStartDriving: () => void;
  onLogout: () => void;
}

type ActiveSubScreen = 'menu' | 'tutorial' | 'manual' | 'progress' | 'settings';

export function MainMenuScreen({
  username,
  onStartDriving,
  onLogout,
}: MainMenuScreenProps) {
  const [subScreen, setSubScreen] = useState<ActiveSubScreen>('menu');

  if (subScreen === 'tutorial') {
    return <TutorialScreen onFinish={() => setSubScreen('menu')} />;
  }
  if (subScreen === 'manual') {
    return <ManualScreen onBack={() => setSubScreen('menu')} />;
  }
  if (subScreen === 'progress') {
    return (
      <ProgressScreen
        username={username}
        onBack={() => setSubScreen('menu')}
      />
    );
  }
  if (subScreen === 'settings') {
    return (
      <SettingsScreen
        username={username}
        onBack={() => setSubScreen('menu')}
        onLogout={onLogout}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.container}>
          <Text style={styles.carIcon}>🚗</Text>

          <Text style={styles.welcome}>Welcome, {username}!</Text>
          <Text style={styles.subtitle}>Choose where you want to begin</Text>

          <TouchableOpacity
            style={[styles.menuBtn, { backgroundColor: '#16A34A' }]}
            onPress={onStartDriving}
          >
            <Text style={styles.menuBtnText}>▶ START DRIVING</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuBtn, { backgroundColor: '#7E22CE' }]}
            onPress={() => setSubScreen('tutorial')}
          >
            <Text style={styles.menuBtnText}>📖 Tutorial</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuBtn, { backgroundColor: '#2563EB' }]}
            onPress={() => setSubScreen('manual')}
          >
            <Text style={styles.menuBtnText}>📘 TRAFFIC SIGNS</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuBtn, { backgroundColor: '#D97706' }]}
            onPress={() => setSubScreen('progress')}
          >
            <Text style={styles.menuBtnText}>🏆 PROGRESS</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuBtn, { backgroundColor: '#4B5563' }]}
            onPress={() => setSubScreen('settings')}
          >
            <Text style={styles.menuBtnText}>⚙ SETTINGS</Text>
          </TouchableOpacity>

          <Text style={styles.caution}>⚠ Drive Responsibly ⚠</Text>
          <Text style={styles.quote}>&quot;NAKAKAINIS KA EH! 😠😠&quot;</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#1A1A1A' },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  container: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
    alignItems: 'center',
  },
  carIcon: { fontSize: 72, marginBottom: 12 },
  welcome: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 14,
    marginTop: 6,
    marginBottom: 24,
  },
  menuBtn: {
    width: '100%',
    height: 58,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  menuBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  caution: {
    color: '#FB923C',
    fontWeight: '800',
    marginTop: 18,
    fontSize: 14,
  },
  quote: {
    color: 'rgba(255,255,255,0.72)',
    fontStyle: 'italic',
    marginTop: 10,
    textAlign: 'center',
  },
});