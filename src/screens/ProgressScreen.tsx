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

interface ProgressScreenProps {
  username: string;
  onBack: () => void;
}

function formatDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatScenarioTitle(rawId: string, joinedName?: unknown): string {
  if (typeof joinedName === 'string' && joinedName.trim() && joinedName !== rawId) {
    return joinedName;
  }
  const map: Record<string, string> = {
    zone_intersection: 'Navigating Your First Busy Intersection',
    zone_expressway: 'Merging onto an Expressway',
    zone_overtaking: 'Overtaking Safely on a Two-Lane Provincial Road',
    zone_rotunda: 'Approaching a Rotunda (Roundabout)',
    zone_school_pedestrian: 'Driving Through a School & Pedestrian Zone',
    zone_roadworks: 'Navigating Road Construction (Roadworks)',
    zone_parking: 'Finding a Legal Place to Park or Drop Off',
    zone_multilane: 'Sharing Multi-Lane City Avenues',
    zone_narrow_bridge: 'Crossing Narrow Bridges & Two-Way Transitions',
    zone_railroad: 'Approaching a Railroad Crossing',
    free_roam: 'General City Driving',
  };
  return map[rawId] ?? rawId.replaceAll('_', ' ').toUpperCase();
}

export function ProgressScreen({ username, onBack }: ProgressScreenProps) {
  const [results, setResults] = useState<Record<string, unknown>[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [logsByAttempt, setLogsByAttempt] = useState<
    Record<number, Record<string, unknown>[]>
  >({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const rows = await databaseHelper.getExamResultsForUser(username);
        if (active) setResults(rows);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [username]);

  const toggleAttempt = async (attemptId: number) => {
    if (expandedId === attemptId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(attemptId);
    if (!logsByAttempt[attemptId]) {
      const logs = await databaseHelper.getViolationLogsForAttempt(attemptId);
      setLogsByAttempt((prev) => ({ ...prev, [attemptId]: logs }));
    }
  };

  const totalAttempts = results.length;
  const passedCount = results.filter((r) => Number(r.passed ?? 0) === 1).length;
  const bestScore =
    totalAttempts > 0
      ? Math.max(...results.map((r) => Number(r.score ?? 0)))
      : 0;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{username}&apos;s Driving Progress</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#F59E0B" />
        </View>
      ) : totalAttempts === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>No Exam Records Yet</Text>
          <Text style={styles.emptySub}>
            Complete a driving exam in the simulator to see your scores and LTO passing status here.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.statsCard}>
            <View style={styles.statCol}>
              <Text style={[styles.statVal, { color: '#7DD3FC' }]}>{totalAttempts}</Text>
              <Text style={styles.statLbl}>ATTEMPTS</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={[styles.statVal, { color: '#FBBF24' }]}>{bestScore} / 100</Text>
              <Text style={styles.statLbl}>BEST SCORE</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={[styles.statVal, { color: '#4ADE80' }]}>
                {passedCount} / {totalAttempts}
              </Text>
              <Text style={styles.statLbl}>PASSED</Text>
            </View>
          </View>

          {results.map((row) => {
            const attemptId = Number(row.id ?? 0);
            const score = Number(row.score ?? 0);
            const passed = Number(row.passed ?? 0) === 1;
            const isExpanded = expandedId === attemptId;
            const logs = logsByAttempt[attemptId] ?? [];

            const grouped: Record<string, Record<string, unknown>[]> = {};
            for (const log of logs) {
              const sId = String(log.scenario_id ?? 'free_roam');
              const sTitle = formatScenarioTitle(sId, log.scenario_name);
              const rId = String(log.rule_id ?? '');
              if (!grouped[sTitle]) grouped[sTitle] = [];
              if (!grouped[sTitle].some((existing) => String(existing.rule_id) === rId)) {
                grouped[sTitle].push(log);
              }
            }

            return (
              <View
                key={attemptId}
                style={[
                  styles.attemptCard,
                  { borderColor: passed ? 'rgba(74,222,128,0.4)' : 'rgba(248,113,113,0.4)' },
                ]}
              >
                <TouchableOpacity
                  style={styles.attemptHeader}
                  onPress={() => toggleAttempt(attemptId)}
                >
                  <View>
                    <View style={styles.scoreRow}>
                      <Text style={styles.scoreText}>Score: {score} / 100</Text>
                      <View
                        style={[
                          styles.statusTag,
                          { backgroundColor: passed ? '#16A34A' : '#EF4444' },
                        ]}
                      >
                        <Text style={styles.statusText}>{passed ? 'PASSED' : 'FAILED'}</Text>
                      </View>
                    </View>
                    <Text style={styles.dateText}>
                      {formatDate(String(row.played_at ?? ''))}
                    </Text>
                  </View>
                  <Text style={styles.expandHint}>{isExpanded ? 'Hide' : 'Logs'}</Text>
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.logsBox}>
                    {Object.keys(grouped).length === 0 ? (
                      <Text style={styles.cleanText}>
                        Clean drive! Zero traffic violations recorded.
                      </Text>
                    ) : (
                      Object.entries(grouped).map(([taskTitle, taskLogs]) => (
                        <View key={taskTitle} style={styles.taskGroup}>
                          <Text style={styles.taskTitle}>Scenario: {taskTitle}</Text>
                          {taskLogs.map((item, idx) => (
                            <View key={`${taskTitle}-${idx}`} style={styles.logItem}>
                              <Text style={styles.logRule}>
                                {String(item.rule_title ?? item.rule_id ?? '')} (-
                                {Number(item.demerit_penalty ?? 10)} pts)
                              </Text>
                              <Text style={styles.logCtx}>
                                Context:{' '}
                                {String(item.sign_name || item.violation_type || '')}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ))
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111625', paddingTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  backBtn: { paddingVertical: 6, paddingRight: 12 },
  backText: { color: '#93C5FD', fontSize: 15, fontWeight: '700' },
  headerTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  emptySub: { color: '#94A3B8', fontSize: 14, textAlign: 'center' },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  statsCard: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#1E2433',
    borderRadius: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  statCol: { alignItems: 'center' },
  statVal: { fontSize: 19, fontWeight: '900' },
  statLbl: { color: '#94A3B8', fontSize: 11, fontWeight: '700', marginTop: 4 },
  attemptCard: {
    backgroundColor: '#1A1F2E',
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  attemptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  scoreText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  statusTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  statusText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  dateText: { color: '#94A3B8', fontSize: 12, marginTop: 4 },
  expandHint: { color: '#FBBF24', fontWeight: '700', fontSize: 13 },
  logsBox: { paddingHorizontal: 16, paddingBottom: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  cleanText: { color: '#4ADE80', fontSize: 13, fontWeight: '700', marginTop: 10 },
  taskGroup: {
    backgroundColor: '#111625',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
  },
  taskTitle: { color: '#7DD3FC', fontSize: 13, fontWeight: '800', marginBottom: 6 },
  logItem: { marginTop: 6, backgroundColor: 'rgba(0,0,0,0.28)', padding: 8, borderRadius: 8 },
  logRule: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  logCtx: { color: '#CBD5E1', fontSize: 11.5, marginTop: 2 },
});