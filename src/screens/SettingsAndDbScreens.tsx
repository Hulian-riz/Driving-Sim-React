import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { databaseHelper, UserRecord } from '../db/databaseHelper';

const LICENSE_OPTIONS = [
  'Student Permit',
  'Non-Professional',
  'Professional',
];

const INSPECTOR_TABLES = [
  'users',
  'scenarios',
  'lto_rules',
  'lto_traffic_signs',
  'user_progress',
  'violation_logs',
  'exam_results',
];

export function SettingsScreen({
  username,
  onBack,
  onLogout,
}: {
  username: string;
  onBack: () => void;
  onLogout: () => void;
}) {
  const [user, setUser] = useState<UserRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDbViewer, setShowDbViewer] = useState(false);

  const [showPassForm, setShowPassForm] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const loadProfile = async () => {
    setLoading(true);
    try {
      const rec = await databaseHelper.getUserByUsername(username);
      setUser(rec);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [username]);

  if (showDbViewer) {
    return <DatabaseViewerScreen onBack={() => setShowDbViewer(false)} />;
  }

  const handleLicenseChange = async (target: string) => {
    await databaseHelper.updateLicenseTarget(username, target);
    await loadProfile();
    Alert.alert('Updated', `License target updated to ${target}`);
  };

  const handleChangePassword = async () => {
    if (!oldPassword || !newPassword.trim()) {
      Alert.alert('Validation', 'Please fill in all fields.');
      return;
    }
    if (newPassword.trim().length < 4) {
      Alert.alert('Validation', 'New password must be at least 4 characters.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      Alert.alert('Validation', 'New passwords do not match.');
      return;
    }

    const ok = await databaseHelper.changePassword({
      username,
      oldPassword,
      newPassword: newPassword.trim(),
    });

    if (!ok) {
      Alert.alert('Error', 'Current password is incorrect.');
      return;
    }

    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPassForm(false);
    await loadProfile();
    Alert.alert('Success', 'Password updated successfully!');
  };

  const maskedPassword = '*'.repeat(Math.max(6, (user?.password_hash ?? '').length));
  const currentLicense = user?.license_target ?? 'Non-Professional';
  const demeritPoints = Number(user?.demerit_points ?? 0);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Account &amp; Settings</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#FBBF24" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.profileName}>{user?.username ?? username}</Text>
            <Text style={styles.profileEmail}>{user?.email ?? 'Not available'}</Text>
            <Text style={styles.rowText}>Password: {maskedPassword}</Text>
            <Text
              style={[
                styles.rowText,
                { color: demeritPoints > 0 ? '#FDBA74' : '#4ADE80' },
              ]}
            >
              Cumulative LTO Demerit Points: {demeritPoints} pts
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>LICENSE TARGET</Text>
            <View style={styles.optionWrap}>
              {LICENSE_OPTIONS.map((opt) => {
                const selected = currentLicense === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.optBtn, selected && styles.optBtnSelected]}
                    onPress={() => handleLicenseChange(opt)}
                  >
                    <Text style={[styles.optText, selected && styles.optTextSelected]}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <TouchableOpacity
            style={styles.outlineAmberBtn}
            onPress={() => setShowPassForm((p) => !p)}
          >
            <Text style={styles.outlineAmberText}>CHANGE PASSWORD</Text>
          </TouchableOpacity>

          {showPassForm && (
            <View style={styles.card}>
              <TextInput
                style={styles.input}
                placeholder="Current Password"
                placeholderTextColor="#64748B"
                secureTextEntry
                value={oldPassword}
                onChangeText={setOldPassword}
              />
              <TextInput
                style={[styles.input, { marginTop: 10 }]}
                placeholder="New Password"
                placeholderTextColor="#64748B"
                secureTextEntry
                value={newPassword}
                onChangeText={setNewPassword}
              />
              <TextInput
                style={[styles.input, { marginTop: 10 }]}
                placeholder="Confirm New Password"
                placeholderTextColor="#64748B"
                secureTextEntry
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
              <TouchableOpacity style={styles.saveBtn} onPress={handleChangePassword}>
                <Text style={styles.saveBtnText}>UPDATE PASSWORD</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity
            style={styles.outlineBlueBtn}
            onPress={() => setShowDbViewer(true)}
          >
            <Text style={styles.outlineBlueText}>VIEW DATABASE TABLES</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() => {
              Alert.alert(
                'Log Out',
                'Are you sure you want to log out of your LTO simulator account?',
                [
                  { text: 'CANCEL', style: 'cancel' },
                  { text: 'LOG OUT', style: 'destructive', onPress: onLogout },
                ]
              );
            }}
          >
            <Text style={styles.logoutText}>LOG OUT</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

export function DatabaseViewerScreen({ onBack }: { onBack: () => void }) {
  const [selectedTable, setSelectedTable] = useState(INSPECTOR_TABLES[0]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);

  const loadTable = async (tableName: string) => {
    setLoading(true);
    try {
      const data = await databaseHelper.getTableRows(tableName);
      setRows(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTable(selectedTable);
  }, [selectedTable]);

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>SQLite Inspector (lto_app.db)</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chipRow}
      >
        {INSPECTOR_TABLES.map((tName) => {
          const active = tName === selectedTable;
          return (
            <TouchableOpacity
              key={tName}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setSelectedTable(tName)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {tName}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.sqlBar}>
        <Text style={styles.sqlText}>
          SELECT * FROM {selectedTable}; ({rows.length} row{rows.length === 1 ? '' : 's'})
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#FBBF24" />
        </View>
      ) : (
        <ScrollView horizontal style={styles.gridScroll}>
          <ScrollView contentContainerStyle={styles.gridContent}>
            {columns.length === 0 ? (
              <Text style={styles.emptyRows}>(0 rows in table)</Text>
            ) : (
              <View style={styles.tableBox}>
                <View style={styles.trHeader}>
                  {columns.map((col) => (
                    <Text key={col} style={styles.thCell}>
                      {col}
                    </Text>
                  ))}
                </View>
                {rows.map((row, idx) => (
                  <View key={idx} style={styles.trRow}>
                    {columns.map((col) => {
                      const val = row[col];
                      return (
                        <Text key={col} style={styles.tdCell} numberOfLines={2}>
                          {val === null || val === undefined ? 'NULL' : String(val)}
                        </Text>
                      );
                    })}
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0F131E', paddingTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  backBtn: { paddingVertical: 6, paddingRight: 12 },
  backText: { color: '#93C5FD', fontSize: 15, fontWeight: '700' },
  headerTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  card: {
    backgroundColor: '#1E2433',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  profileName: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  profileEmail: { color: '#94A3B8', fontSize: 13, marginTop: 2, marginBottom: 10 },
  rowText: { color: '#E2E8F0', fontSize: 14, marginTop: 4, fontWeight: '600' },
  sectionLabel: { color: '#94A3B8', fontSize: 12, fontWeight: '800', marginBottom: 10 },
  optionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#111625',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  optBtnSelected: { backgroundColor: '#FBBF24', borderColor: '#FBBF24' },
  optText: { color: '#CBD5E1', fontSize: 12.5, fontWeight: '700' },
  optTextSelected: { color: '#0F172A' },
  input: {
    backgroundColor: '#111625',
    color: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  saveBtn: {
    marginTop: 12,
    backgroundColor: '#FBBF24',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveBtnText: { color: '#0F172A', fontWeight: '900' },
  outlineAmberBtn: {
    borderWidth: 1,
    borderColor: '#FBBF24',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  outlineAmberText: { color: '#FBBF24', fontWeight: '800', letterSpacing: 0.6 },
  outlineBlueBtn: {
    borderWidth: 1,
    borderColor: '#7DD3FC',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  outlineBlueText: { color: '#7DD3FC', fontWeight: '800', letterSpacing: 0.6 },
  logoutBtn: {
    backgroundColor: '#EF4444',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: { color: '#FFFFFF', fontWeight: '900', letterSpacing: 0.6 },
  chipScroll: { maxHeight: 46, marginTop: 4 },
  chipRow: { paddingHorizontal: 16, alignItems: 'center', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#232B3E',
  },
  chipActive: { backgroundColor: '#FBBF24' },
  chipText: { color: '#CBD5E1', fontFamily: 'monospace', fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#0F172A' },
  sqlBar: { backgroundColor: '#1B2234', paddingHorizontal: 16, paddingVertical: 10, marginTop: 8 },
  sqlText: { color: '#4ADE80', fontFamily: 'monospace', fontSize: 12.5, fontWeight: '700' },
  gridScroll: { flex: 1 },
  gridContent: { padding: 16, paddingBottom: 32 },
  emptyRows: { color: '#94A3B8', fontStyle: 'italic' },
  tableBox: { backgroundColor: '#181E2C', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  trHeader: { flexDirection: 'row', backgroundColor: '#252E44', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.18)' },
  trRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  thCell: { width: 150, padding: 10, color: '#FBBF24', fontFamily: 'monospace', fontWeight: '900', fontSize: 12 },
  tdCell: { width: 150, padding: 10, color: '#E2E8F0', fontFamily: 'monospace', fontSize: 12 },
});