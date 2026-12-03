import { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { databaseHelper } from '../db/databaseHelper';

interface AuthScreensProps {
  onAuthenticated: (username: string) => void;
}

export function AuthScreens({ onAuthenticated }: AuthScreensProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [obscurePassword, setObscurePassword] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      Alert.alert('Validation', 'Please enter a valid email.');
      return;
    }
    if (!password) {
      Alert.alert('Validation', 'Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      const user = await databaseHelper.loginUser(cleanEmail, password);
      if (!user) {
        Alert.alert('Login Failed', 'Invalid email or password.');
        return;
      }
      onAuthenticated(user.username || 'Driver');
    } catch (err) {
      Alert.alert('Login Error', String(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async () => {
    const cleanUser = username.trim();
    const cleanEmail = email.trim();

    if (!cleanUser) {
      Alert.alert('Validation', 'Please enter a username.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      Alert.alert('Validation', 'Please enter a valid email.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Validation', 'Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);
    try {
      const exists = await databaseHelper.emailExists(cleanEmail);
      if (exists) {
        Alert.alert('Sign Up Failed', 'This email is already registered.');
        return;
      }

      await databaseHelper.registerUser(cleanUser, cleanEmail, password);
      Alert.alert('Welcome', `Account created! Welcome, ${cleanUser}.`);
      onAuthenticated(cleanUser);
    } catch (err) {
      Alert.alert('Sign Up Error', String(err));
    } finally {
      setIsLoading(false);
    }
  };

  const isLogin = mode === 'login';

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>{isLogin ? 'Driver Log In' : 'Create Account'}</Text>
          <Text style={styles.subtitle}>
            {isLogin
              ? 'Sign in to access your simulator & manual'
              : 'Register your driver profile to begin'}
          </Text>

          {!isLogin && (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Username</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter username"
                placeholderTextColor="#64748B"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />
            </View>
          )}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="driver@example.com"
              placeholderTextColor="#64748B"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder="Enter password"
                placeholderTextColor="#64748B"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={obscurePassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setObscurePassword((prev) => !prev)}
              >
                <Text style={styles.eyeText}>{obscurePassword ? 'Show' : 'Hide'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, isLoading && styles.disabledBtn]}
            disabled={isLoading}
            onPress={isLogin ? handleLogin : handleSignUp}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>
                {isLogin ? 'Log In' : 'Create Account'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchBtn}
            onPress={() => setMode(isLogin ? 'signup' : 'login')}
          >
            <Text style={styles.switchText}>
              {isLogin
                ? "Don't have an account? Create Account"
                : 'Already have an account? Log In'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0B1020' },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  card: {
    backgroundColor: '#1A2540',
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  title: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: '#CBD5E1', fontSize: 14, textAlign: 'center', marginTop: 6, marginBottom: 24 },
  fieldGroup: { marginBottom: 16 },
  label: { color: '#E2E8F0', fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 15,
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1, marginRight: 8 },
  eyeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  eyeText: { color: '#93C5FD', fontWeight: '700', fontSize: 12 },
  primaryBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  disabledBtn: { opacity: 0.6 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  switchBtn: { marginTop: 18, alignItems: 'center' },
  switchText: { color: '#7DD3FC', fontSize: 14, fontWeight: '600' },
});