import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { databaseHelper } from '../db/databaseHelper';

interface ManualEntry {
  id: string;
  codeOrType: string;
  category: string;
  title: string;
  meaning: string;
  action: string;
  penalties: string;
  isRuleEntry: boolean;
}

const CATEGORIES = [
  'All',
  'Regulatory',
  'Warning',
  'Road Markings',
  'Rules & Fines',
];

function enrichSignEntry(row: Record<string, unknown>): ManualEntry {
  const signId = String(row.sign_id ?? '');
  const signCode = String(row.sign_code ?? '');
  const category = String(row.category ?? 'Regulatory');
  const title = String(row.name ?? '');
  const demerit = Number(row.demerit_penalty ?? 10);
  const fine = Number(row.fine_amount ?? 1000);
  const penalties = `-${demerit} demerit pts • ₱${fine.toFixed(0)} LTO fine`;
  const fallbackMeaning = String(row.rule_description ?? '');

  switch (signId) {
    case 'sign_stop':
      return {
        id: signId,
        codeOrType: signCode,
        category,
        title,
        meaning: 'Mandatory full stop at the stop line or intersection.',
        action:
          'Come to a complete stop for at least 2 seconds, check for pedestrians and cross-traffic, and proceed only when clear.',
        penalties,
        isRuleEntry: false,
      };
    case 'sign_speed_limit':
      return {
        id: signId,
        codeOrType: signCode,
        category,
        title,
        meaning: 'Maximum legal driving speed on this road segment.',
        action:
          'Keep your speed at or below the posted limit (80 km/h on main avenues); slow down further in heavy traffic.',
        penalties,
        isRuleEntry: false,
      };
    case 'sign_one_way':
      return {
        id: signId,
        codeOrType: signCode,
        category,
        title,
        meaning: 'Traffic on this street moves in only one designated direction.',
        action:
          'Follow the arrow direction shown on the sign; never enter or turn against the flow of one-way traffic.',
        penalties,
        isRuleEntry: false,
      };
    case 'sign_no_u_turn':
      return {
        id: signId,
        codeOrType: signCode,
        category,
        title,
        meaning: 'Making a 180-degree U-turn is strictly prohibited here.',
        action:
          'Continue straight ahead and use a designated intersection or rotunda to reverse direction safely.',
        penalties,
        isRuleEntry: false,
      };
    case 'sign_traffic_light':
      return {
        id: signId,
        codeOrType: signCode,
        category,
        title,
        meaning:
          'Controls right-of-way at busy intersections using Red, Yellow, and Green signals.',
        action:
          'Stop behind the white line on Red, prepare to stop on Yellow, and proceed with caution on Green without blocking the yellow box.',
        penalties,
        isRuleEntry: false,
      };
    case 'sign_school_zone':
      return {
        id: signId,
        codeOrType: signCode,
        category,
        title,
        meaning:
          'Indicates a school zone ahead with children and pedestrians crossing.',
        action:
          'Slow down immediately to 20 km/h or below, stay alert for students, and be ready to stop.',
        penalties,
        isRuleEntry: false,
      };
    case 'sign_pedestrian_crossing':
      return {
        id: signId,
        codeOrType: signCode,
        category,
        title,
        meaning: 'A marked pedestrian crosswalk is ahead.',
        action:
          'Reduce speed, scan both sidewalks, and yield right-of-way to any pedestrian crossing the lane.',
        penalties,
        isRuleEntry: false,
      };
    case 'marking_double_yellow':
      return {
        id: signId,
        codeOrType: signCode,
        category,
        title,
        meaning:
          'Separates opposing lanes where overtaking is strictly prohibited.',
        action:
          'Stay inside your lane; never cross the double solid yellow line to overtake or counterflow.',
        penalties,
        isRuleEntry: false,
      };
    case 'marking_solid_white':
      return {
        id: signId,
        codeOrType: signCode,
        category,
        title,
        meaning:
          'Separates lanes moving in the same direction where lane changes are discouraged or prohibited.',
        action: 'Maintain your current lane until a broken white line appears.',
        penalties,
        isRuleEntry: false,
      };
    default:
      return {
        id: signId,
        codeOrType: signCode,
        category,
        title,
        meaning: fallbackMeaning,
        action: 'Obey posted LTO traffic regulations at all times.',
        penalties,
        isRuleEntry: false,
      };
  }
}

export function ManualScreen({ onBack }: { onBack: () => void }) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [items, setItems] = useState<ManualEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [signRows, ruleRows] = await Promise.all([
          databaseHelper.getAllTrafficSignsWithRules(),
          databaseHelper.getAllLtoRules(),
        ]);

        const combined: ManualEntry[] = signRows.map(enrichSignEntry);

        for (const r of ruleRows) {
          const demerit = Number(r.demerit_penalty ?? 10);
          const fine = Number(r.fine_amount ?? 1000);
          combined.push({
            id: String(r.rule_id ?? ''),
            codeOrType: String(r.violation_type ?? 'Traffic Rule'),
            category: 'Rules & Fines',
            title: String(r.title ?? r.rule_id ?? ''),
            meaning: String(r.description ?? ''),
            action: '',
            penalties: `-${demerit} demerit pts • ₱${fine.toFixed(0)} LTO fine`,
            isRuleEntry: true,
          });
        }

        if (active) setItems(combined);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filtered =
    selectedCategory === 'All'
      ? items.filter((item) => !item.isRuleEntry)
      : items.filter((item) => item.category === selectedCategory);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>LTO Driver&apos;s Manual</Text>
      </View>

      <Text style={styles.subHeader}>
        Learn road signs, pavement markings, proper driving actions, and LTO rules &amp; fines.
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chipRow}
      >
        {CATEGORIES.map((cat) => {
          const active = cat === selectedCategory;
          return (
            <TouchableOpacity
              key={cat}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setSelectedCategory(cat)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#F59E0B" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {filtered.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>
                  {item.isRuleEntry
                    ? item.title
                    : `${item.title} (${item.codeOrType})`}
                </Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {item.isRuleEntry ? item.codeOrType : item.category}
                  </Text>
                </View>
              </View>
              <Text style={styles.meaning}>
                {item.isRuleEntry
                  ? `Violation: ${item.meaning}`
                  : `What it is: ${item.meaning}`}
              </Text>
              {!item.isRuleEntry && item.action ? (
                <Text style={styles.action}>What to do: {item.action}</Text>
              ) : null}
              <Text style={styles.penalties}>Penalties: {item.penalties}</Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0B1020', paddingTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  backBtn: { paddingVertical: 6, paddingRight: 12 },
  backText: { color: '#93C5FD', fontSize: 15, fontWeight: '700' },
  headerTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '800' },
  subHeader: { color: '#CBD5E1', fontSize: 13, paddingHorizontal: 16, marginTop: 6 },
  chipScroll: { maxHeight: 46, marginTop: 12 },
  chipRow: { paddingHorizontal: 16, alignItems: 'center', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  chipActive: { backgroundColor: '#2563EB' },
  chipText: { color: '#CBD5E1', fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16, gap: 12, paddingBottom: 32 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  cardTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', flex: 1 },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeText: { color: '#CBD5E1', fontSize: 11 },
  meaning: { color: '#CBD5E1', fontSize: 13, marginTop: 8 },
  action: { color: '#86EFAC', fontSize: 13, marginTop: 6, fontWeight: '500' },
  penalties: { color: '#FDBA74', fontSize: 13, marginTop: 6, fontWeight: '600' },
});