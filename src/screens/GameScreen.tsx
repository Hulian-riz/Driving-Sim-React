import React, { useState } from 'react';
import {
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from 'react-native';
import { databaseHelper } from '../db/databaseHelper';
import { PlayerCarState } from '../game/playerCar';
import { ScenarioManager } from '../game/scenarioManager';

interface GameScreenProps {
  username: string;
  car: PlayerCarState;
  scenarioManager: ScenarioManager;
  liveScore: number;
  paused: boolean;
  onTogglePause: (paused: boolean) => void;
  onResetExam: () => void;
  onExitToMenu: () => void;
  children?: React.ReactNode;
}

export function GameScreen({
  username,
  car,
  scenarioManager,
  liveScore,
  paused,
  onTogglePause,
  onResetExam,
  onExitToMenu,
  children,
}: GameScreenProps) {
  const { width, height } = useWindowDimensions();
  const isCompactPhone = Math.min(width, height) < 600;
  const [hasSaved, setHasSaved] = useState(false);

  const handleSaveAndExit = async (exitAfter: boolean) => {
    if (!hasSaved) {
      setHasSaved(true);
      const finalScore = Math.round(scenarioManager.finalAverageScore);
      const passed = scenarioManager.isExamPassed;
      const scenarioScores: Record<string, number> = {};
      for (const q of scenarioManager.activeQuests) {
        if (q.recordedScore !== null) {
          scenarioScores[q.scenario.id] = q.recordedScore;
        }
      }
      await databaseHelper.saveExamResult({
        username,
        score: finalScore,
        passed,
        violations: [],
        scenarioScores,
      });
    }
    if (exitAfter) {
      onExitToMenu();
    } else {
      setHasSaved(false);
      onResetExam();
    }
  };

  return (
    <View style={styles.container}>
      {children}

      {/* Top-right Pause button */}
      <TouchableOpacity
        style={styles.pauseBtn}
        onPress={() => onTogglePause(true)}
      >
        <Text style={styles.pauseText}>II</Text>
      </TouchableOpacity>

      {/* Live score badge */}
      <View style={styles.scoreBadge}>
        <Text style={styles.scoreBadgeText}>
          SCORE: {liveScore} | GEAR: {car.currentGear} | {car.displayKmh} KM/H
        </Text>
      </View>

      {/* Touch Driving Controls */}
      {isCompactPhone && (
        <View style={styles.controlsRow} pointerEvents="box-none">
          <View style={styles.sideGroup}>
            <TouchableOpacity
              style={[styles.holdBtn, { borderColor: '#F87171' }]}
              onPressIn={() => {
                car.touchBrake = true;
              }}
              onPressOut={() => {
                car.touchBrake = false;
              }}
            >
              <Text style={[styles.holdLabel, { color: '#F87171' }]}>BRAKE</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.holdBtn, { borderColor: '#4ADE80' }]}
              onPressIn={() => {
                car.touchGas = true;
              }}
              onPressOut={() => {
                car.touchGas = false;
              }}
            >
              <Text style={[styles.holdLabel, { color: '#4ADE80' }]}>GAS</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.rightStack}>
            <View style={styles.gearRow}>
              <TouchableOpacity
                style={[styles.gearBtn, { borderColor: '#FBBF24' }]}
                onPress={() => car.shiftGearDown()}
              >
                <Text style={[styles.gearLabel, { color: '#FBBF24' }]}>GEAR ▼</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.gearBtn, { borderColor: '#7DD3FC' }]}
                onPress={() => car.shiftGearUp()}
              >
                <Text style={[styles.gearLabel, { color: '#7DD3FC' }]}>GEAR ▲</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.sideGroup}>
              <TouchableOpacity
                style={[styles.holdBtn, { borderColor: '#FFFFFF' }]}
                onPressIn={() => {
                  car.touchLeft = true;
                }}
                onPressOut={() => {
                  car.touchLeft = false;
                }}
              >
                <Text style={styles.holdLabel}>LEFT</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.holdBtn, { borderColor: '#FFFFFF' }]}
                onPressIn={() => {
                  car.touchRight = true;
                }}
                onPressOut={() => {
                  car.touchRight = false;
                }}
              >
                <Text style={styles.holdLabel}>RIGHT</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Pause Modal */}
      <Modal visible={paused} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>GAME PAUSED</Text>
            <Text style={styles.modalBody}>
              Do you want to continue driving or return to the Main Menu?
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.resumeBtn}
                onPress={() => onTogglePause(false)}
              >
                <Text style={styles.resumeText}>RESUME</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.menuBtn}
                onPress={() => {
                  onTogglePause(false);
                  car.touchBrake = false;
                  car.touchGas = false;
                  car.touchLeft = false;
                  car.touchRight = false;
                  onExitToMenu();
                }}
              >
                <Text style={styles.menuBtnText}>BACK TO MAIN MENU</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Exam Finished Overlay */}
      <Modal visible={scenarioManager.isExamFinished} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text
              style={[
                styles.modalTitle,
                { color: scenarioManager.isExamPassed ? '#4ADE80' : '#F87171' },
              ]}
            >
              {scenarioManager.isExamPassed
                ? 'CONGRATULATIONS! PASSED'
                : 'EXAM FAILED'}
            </Text>
            <Text style={styles.avgText}>
              Final Average Score: {scenarioManager.finalAverageScore.toFixed(1)} / 100
            </Text>

            {scenarioManager.activeQuests.map((q) => {
              const s = q.recordedScore ?? 0;
              return (
                <View key={q.scenario.id} style={styles.questRow}>
                  <Text style={styles.questName} numberOfLines={1}>
                    {q.scenario.title}
                  </Text>
                  <Text style={styles.questScore}>
                    {s <= 60 || q.isFailed ? `${s} (Failed)` : `${s}`}
                  </Text>
                </View>
              );
            })}

            {scenarioManager.isExamPassed ? (
              <TouchableOpacity
                style={styles.passFinishBtn}
                onPress={() => handleSaveAndExit(true)}
              >
                <Text style={styles.passFinishText}>BACK TO MAIN MENU</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => handleSaveAndExit(false)}
              >
                <Text style={styles.retryText}>REPEAT EXAM (NEW QUESTS)</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1020' },
  pauseBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(14,19,31,0.92)',
    borderWidth: 1.5,
    borderColor: '#FBBF24',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pauseText: { color: '#FBBF24', fontWeight: '900', fontSize: 15 },
  scoreBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    backgroundColor: 'rgba(0,0,0,0.68)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  scoreBadgeText: { color: '#FFFFFF', fontFamily: 'monospace', fontSize: 12, fontWeight: '700' },
  controlsRow: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  sideGroup: { flexDirection: 'row', gap: 10 },
  rightStack: { alignItems: 'flex-end', gap: 10 },
  gearRow: { flexDirection: 'row', gap: 10 },
  gearBtn: {
    width: 72,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gearLabel: { fontSize: 11, fontWeight: '900' },
  holdBtn: {
    width: 68,
    height: 68,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.62)',
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  holdLabel: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#1E1E2C',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  modalTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', textAlign: 'center' },
  modalBody: { color: '#CBD5E1', fontSize: 14, textAlign: 'center', marginTop: 10 },
  avgText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', textAlign: 'center', marginTop: 8, marginBottom: 12 },
  questRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  questName: { color: '#CBD5E1', fontSize: 12.5, flex: 1, marginRight: 10 },
  questScore: { color: '#FBBF24', fontSize: 12.5, fontWeight: '700' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 18 },
  resumeBtn: { paddingVertical: 10, paddingHorizontal: 14 },
  resumeText: { color: '#4ADE80', fontWeight: '800' },
  menuBtn: { backgroundColor: '#FBBF24', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10 },
  menuBtnText: { color: '#0F172A', fontWeight: '900', fontSize: 12 },
  passFinishBtn: { backgroundColor: '#4ADE80', paddingVertical: 12, borderRadius: 10, marginTop: 16, alignItems: 'center' },
  passFinishText: { color: '#0F172A', fontWeight: '900' },
  retryBtn: { backgroundColor: '#EF4444', paddingVertical: 12, borderRadius: 10, marginTop: 16, alignItems: 'center' },
  retryText: { color: '#FFFFFF', fontWeight: '900' },
});