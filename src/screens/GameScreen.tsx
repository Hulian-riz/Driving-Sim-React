import React, { useState } from 'react';
import {
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { databaseHelper, ViolationLogInput } from '../db/databaseHelper';
import { PlayerCarState } from '../game/playerCar';
import { ScenarioManager } from '../game/scenarioManager';
import { ScoringSystem } from '../game/scoringSystem';

interface GameScreenProps {
  username: string;
  car: PlayerCarState;
  scoringSystem: ScoringSystem;
  scenarioManager: ScenarioManager;
  paused: boolean;
  onTogglePause: (paused: boolean) => void;
  onResetExam: () => void;
  onExitToMenu: () => void;
  children?: React.ReactNode;
}

const GEAR_LABELS = ['R', '1', '2', '3', '4', '5', '6'];

export function GameScreen({
  username,
  car,
  scoringSystem,
  scenarioManager,
  paused,
  onTogglePause,
  onResetExam,
  onExitToMenu,
  children,
}: GameScreenProps) {
  const { width, height } = useWindowDimensions();
  const isCompactTouch = Platform.OS !== 'web' || Math.min(width, height) < 700;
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

      const violationsByTask: Record<string, ViolationLogInput[]> = {};
      for (const [taskId, list] of Object.entries(
        scoringSystem.uniqueViolationsByTask
      )) {
        violationsByTask[taskId] = list.map((v) => ({
          ruleId: v.violationId,
          scenarioId: v.scenarioId,
          deduction: v.deduction,
          title: v.title,
          description: v.message,
          component: v.component,
        }));
      }

      await databaseHelper.saveExamResult({
        username,
        score: finalScore,
        passed,
        violations: scoringSystem.uniqueOverallViolations.map((v) => v.message),
        violationsByTask,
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

  const scoreColor =
    scoringSystem.score >= 80
      ? '#4ADE80'
      : scoringSystem.score >= 60
        ? '#FB923C'
        : '#F87171';

  return (
    <View style={styles.container}>
      {children}

      {/* Top-Left HUD: Speedometer + Gear Strip & Score/Limit Box */}
      <View style={styles.topLeftHud} pointerEvents="none">
        <View style={styles.hudCard}>
          <View style={styles.speedRow}>
            <Text style={styles.speedText}>
              {String(car.displayKmh).padStart(3, '0')}
            </Text>
            <Text style={styles.gearUnit}>{car.currentGear} • KM/H</Text>
          </View>
          <View style={styles.gearStrip}>
            {GEAR_LABELS.map((lbl, idx) => {
              const active = car.gear === idx;
              return (
                <View
                  key={lbl}
                  style={[
                    styles.gearCell,
                    active && styles.gearCellActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.gearCellText,
                      active && styles.gearCellTextActive,
                    ]}
                  >
                    {lbl}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.hudCard}>
          <Text style={[styles.scoreVal, { color: scoreColor }]}>
            SCORE: {scoringSystem.score}
          </Text>
          <Text style={styles.limitVal}>
            LIMIT: {scoringSystem.currentSpeedLimit} KM/H
          </Text>
        </View>
      </View>

      {/* Top-Center Violation & Stop Sign Alert Banners */}
      <View style={styles.topCenterBanners} pointerEvents="none">
        {scoringSystem.activeWarningText && (
          <View style={styles.violationBanner}>
            <Text style={styles.bannerText}>
              ⚠ {scoringSystem.activeWarningText}
            </Text>
          </View>
        )}

        {scoringSystem.showStopSignHud && (
          <View
            style={[
              styles.stopBanner,
              {
                backgroundColor: scoringSystem.activeStopCompleted
                  ? 'rgba(27,94,32,0.92)'
                  : scoringSystem.activeStopHoldSeconds > 0
                    ? 'rgba(230,81,0,0.92)'
                    : 'rgba(183,28,28,0.92)',
              },
            ]}
          >
            <Text style={styles.bannerText}>
              {scoringSystem.activeStopCompleted
                ? '✅ STOP COMPLETE — SAFE TO PROCEED'
                : scoringSystem.activeStopHoldSeconds > 0
                  ? `🛑 FULL STOP: ${scoringSystem.activeStopHoldSeconds.toFixed(1)}s / 2.0s`
                  : '🛑 STOP SIGN AHEAD — HOLD 2.0s'}
            </Text>
            <View style={styles.stopBarTrack}>
              <View
                style={[
                  styles.stopBarFill,
                  {
                    width: `${Math.min(
                      100,
                      (scoringSystem.activeStopHoldSeconds / 2.0) * 100
                    )}%`,
                  },
                ]}
              />
            </View>
          </View>
        )}

        {scenarioManager.instructorToast && (
          <View style={styles.instructorBanner}>
            <Text style={styles.instructorText}>
              {scenarioManager.instructorToast}
            </Text>
          </View>
        )}
      </View>

      {/* Right-Side Driving Tasks Panel (Below Minimap) */}
      <View style={styles.tasksPanel} pointerEvents="none">
        <Text style={styles.tasksTitle}>DRIVING TASKS</Text>
        {scenarioManager.activeQuests.map((q, idx) => {
          const isCurrent = idx === scenarioManager.currentQuestIndex;
          const isDone = q.recordedScore !== null;
          const isPassed = isDone && (q.recordedScore ?? 0) >= 60;
          const isFailed = isDone && (q.recordedScore ?? 0) < 60;
          const statusIcon = isPassed
            ? '✅ '
            : isFailed
              ? '❌ '
              : isCurrent
                ? '▶ '
                : '• ';

          return (
            <View
              key={q.scenario.id}
              style={[styles.taskRow, isCurrent && styles.taskRowActive]}
            >
              <Text
                style={[
                  styles.taskText,
                  isCurrent && styles.taskCurrentText,
                  isPassed && styles.taskDone,
                  isFailed && styles.taskFailed,
                ]}
                numberOfLines={2}
              >
                {statusIcon}
                {q.scenario.title}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Pause Button (Top-Left below HUD or next to Minimap) */}
      <TouchableOpacity
        style={styles.pauseBtn}
        onPress={() => onTogglePause(true)}
      >
        <Text style={styles.pauseText}>II</Text>
      </TouchableOpacity>
      {/* Touch Driving Controls (Also visible on narrow web windows) */}
      {isCompactTouch && (
        <View style={styles.controlsRow} pointerEvents="box-none">
          {/* Left Side: Brake & Gas */}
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
              <Text style={styles.holdLabel}>BRAKE</Text>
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
              <Text style={styles.holdLabel}>GAS</Text>
            </TouchableOpacity>
          </View>

          {/* Right Side: Gear Shift + Left/Right Steering */}
          <View style={styles.rightStack}>
            <View style={styles.gearRow}>
              <TouchableOpacity
                style={[styles.gearBtn, { borderColor: '#FBBF24' }]}
                onPress={() => car.shiftGearDown()}
              >
                <Text style={[styles.gearLabel, { color: '#FBBF24' }]}>
                  GEAR -
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.gearBtn, { borderColor: '#7DD3FC' }]}
                onPress={() => car.shiftGearUp()}
              >
                <Text style={[styles.gearLabel, { color: '#7DD3FC' }]}>
                  GEAR +
                </Text>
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
                <Text style={styles.holdLabel}>◀ LEFT</Text>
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
                <Text style={styles.holdLabel}>RIGHT ▶</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Web Keyboard Controls Hint */}
      {Platform.OS === 'web' && (
        <View style={styles.webHintBadge} pointerEvents="none">
          <Text style={styles.webHintText}>
            WASD / Arrows: Drive • Space: Brake • Q/E: Shift Gear
          </Text>
        </View>
      )}
      {/* Pause Modal */}
      <Modal visible={paused} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>EXAM PAUSED</Text>
            <Text style={styles.modalBody}>
              Take a breather or return to the main menu.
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
                <Text style={styles.menuBtnText}>EXIT TO MENU</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Exam Finished Overlay */}
      <Modal
        visible={scenarioManager.isExamFinished}
        transparent
        animationType="fade"
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text
              style={[
                styles.modalTitle,
                {
                  color: scenarioManager.isExamPassed ? '#4ADE80' : '#F87171',
                },
              ]}
            >
              {scenarioManager.isExamPassed
                ? '🎉 PRACTICAL EXAM PASSED'
                : '❌ PRACTICAL EXAM FAILED'}
            </Text>

            <Text style={styles.avgText}>
              Final Average: {Math.round(scenarioManager.finalAverageScore)}%
            </Text>

            {scenarioManager.activeQuests.map((q) => {
              const s = q.recordedScore ?? 0;
              return (
                <View key={q.scenario.id} style={styles.questRow}>
                  <Text style={styles.questName} numberOfLines={1}>
                    {q.scenario.title}
                  </Text>
                  <Text style={styles.questScore}>{Math.round(s)}%</Text>
                </View>
              );
            })}

            {scenarioManager.isExamPassed ? (
              <TouchableOpacity
                style={styles.passFinishBtn}
                onPress={() => handleSaveAndExit(true)}
              >
                <Text style={styles.passFinishText}>SAVE & EXIT TO MENU</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => handleSaveAndExit(false)}
              >
                <Text style={styles.retryText}>RETRY EXAM</Text>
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
  topLeftHud: {
    position: 'absolute',
    top: 14,
    left: 14,
    flexDirection: 'row',
    gap: 10,
  },
  hudCard: {
    backgroundColor: 'rgba(0,0,0,0.68)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  speedRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  speedText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  gearUnit: { color: '#4ADE80', fontSize: 12, fontWeight: '800' },
  gearStrip: { flexDirection: 'row', gap: 4, marginTop: 4 },
  gearCell: {
    width: 19,
    height: 17,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gearCellActive: { backgroundColor: '#4ADE80' },
  gearCellText: { color: '#CBD5E1', fontSize: 10, fontWeight: '900' },
  gearCellTextActive: { color: '#0F172A' },
  scoreVal: { fontSize: 17, fontWeight: '900', fontFamily: 'monospace' },
  limitVal: { color: '#E2E8F0', fontSize: 11.5, fontWeight: '700', marginTop: 4 },
  topCenterBanners: {
    position: 'absolute',
    top: 14,
    alignSelf: 'center',
    alignItems: 'center',
    gap: 6,
    maxWidth: 380,
  },
  violationBanner: {
    backgroundColor: 'rgba(211,47,47,0.92)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  stopBanner: {
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minWidth: 270,
  },
  bannerText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900', textAlign: 'center' },
  stopBarTrack: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 2,
    marginTop: 5,
    overflow: 'hidden',
  },
  stopBarFill: { height: '100%', backgroundColor: '#FACC15' },
  instructorBanner: {
    backgroundColor: 'rgba(15,23,42,0.88)',
    borderWidth: 1,
    borderColor: '#38BDF8',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  instructorText: { color: '#E0F2FE', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  tasksPanel: {
    position: 'absolute',
    top: 168,
    right: 14,
    width: 215,
    backgroundColor: 'rgba(0,0,0,0.68)',
    borderRadius: 10,
    padding: 8,
  },
  tasksTitle: { color: '#FBBF24', fontSize: 10.5, fontWeight: '900', marginBottom: 4 },
  taskRow: { paddingVertical: 2, paddingHorizontal: 4, borderRadius: 4 },
  taskRowActive: { backgroundColor: 'rgba(251,191,36,0.2)' },
  taskText: { color: '#CBD5E1', fontSize: 10.5 },
  taskCurrentText: { color: '#FFFFFF', fontWeight: '800' },
  taskDone: { color: '#4ADE80' },
  taskFailed: { color: '#F87171' },
  pauseBtn: {
    position: 'absolute',
    top: 98,
    left: 14,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(14,19,31,0.92)',
    borderWidth: 1.5,
    borderColor: '#FBBF24',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pauseText: { color: '#FBBF24', fontWeight: '900', fontSize: 14 },
  webHintBadge: {
    position: 'absolute',
    bottom: 10,
    left: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  webHintText: { color: '#CBD5E1', fontSize: 11, fontWeight: '600' },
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