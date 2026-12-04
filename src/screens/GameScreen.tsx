import React, { useRef, useState } from 'react';
import {
  GestureResponderEvent,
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

interface HitRect {
  x: number;
  y: number;
  w: number;
  h: number;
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

  // Visual pressed states for multi-touch feedback
  const [pressedBtns, setPressedBtns] = useState({
    brake: false,
    gas: false,
    left: false,
    right: false,
    gearDown: false,
    gearUp: false,
  });

  // Track previous frame's gear button touch state so each tap shifts once
  const prevGearDownRef = useRef(false);
  const prevGearUpRef = useRef(false);

  // Calculate exact screen hitboxes for all 6 touch controls
  const pad = 16;
  const gap = 10;
  const pedalSize = 68;
  const gearW = 72;
  const gearH = 40;

  const hitBoxes: Record<keyof typeof pressedBtns, HitRect> = {
    brake: {
      x: pad,
      y: height - pad - pedalSize,
      w: pedalSize,
      h: pedalSize,
    },
    gas: {
      x: pad + pedalSize + gap,
      y: height - pad - pedalSize,
      w: pedalSize,
      h: pedalSize,
    },
    left: {
      x: width - pad - pedalSize * 2 - gap,
      y: height - pad - pedalSize,
      w: pedalSize,
      h: pedalSize,
    },
    right: {
      x: width - pad - pedalSize,
      y: height - pad - pedalSize,
      w: pedalSize,
      h: pedalSize,
    },
    gearDown: {
      x: width - pad - gearW * 2 - gap,
      y: height - pad - pedalSize - gap - gearH,
      w: gearW,
      h: gearH,
    },
    gearUp: {
      x: width - pad - gearW,
      y: height - pad - pedalSize - gap - gearH,
      w: gearW,
      h: gearH,
    },
  };

  // True multi-touch evaluator: reads ALL active fingers simultaneously
  const handleMultiTouch = (e: GestureResponderEvent) => {
    const touches = e.nativeEvent.touches ?? [];
    const next = {
      brake: false,
      gas: false,
      left: false,
      right: false,
      gearDown: false,
      gearUp: false,
    };

    const margin = 8; // Generous finger slop margin
    for (let i = 0; i < touches.length; i++) {
      const tx = touches[i].pageX;
      const ty = touches[i].pageY;

      (Object.keys(hitBoxes) as (keyof typeof hitBoxes)[]).forEach((key) => {
        const box = hitBoxes[key];
        if (
          tx >= box.x - margin &&
          tx <= box.x + box.w + margin &&
          ty >= box.y - margin &&
          ty <= box.y + box.h + margin
        ) {
          next[key] = true;
        }
      });
    }

    car.touchBrake = next.brake;
    car.touchGas = next.gas;
    car.touchLeft = next.left;
    car.touchRight = next.right;

    // Trigger gear shift once on finger-down edge
    if (next.gearDown && !prevGearDownRef.current) {
      car.shiftGearDown();
    }
    if (next.gearUp && !prevGearUpRef.current) {
      car.shiftGearUp();
    }
    prevGearDownRef.current = next.gearDown;
    prevGearUpRef.current = next.gearUp;

    setPressedBtns(next);
  };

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

      {/* Left-Side Driving Tasks Panel (Placed cleanly below Speedometer & Score HUD) */}
      <View style={styles.tasksPanel} pointerEvents="none">
        <Text style={styles.tasksTitle}>DRIVING TASKS</Text>
        {scenarioManager.activeQuests.map((q, idx) => {
          const isCurrent = idx === scenarioManager.currentQuestIndex;
          return (
            <View
              key={q.scenario.id}
              style={[styles.taskRow, isCurrent && styles.taskRowActive]}
            >
              <Text
                style={[
                  styles.taskText,
                  q.isCompleted &&
                  (q.isFailed ? styles.taskFailed : styles.taskDone),
                  isCurrent && styles.taskCurrentText,
                ]}
                numberOfLines={1}
              >
                {q.isCompleted ? (q.isFailed ? '✗ ' : '✓ ') : isCurrent ? '▶ ' : '• '}
                {q.scenario.title}
              </Text>
            </View>
          );
        })}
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

      {/* True Multi-Touch Overlay Layer (Supports 2+ fingers simultaneously) */}
      {isCompactTouch && (
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={handleMultiTouch}
          onResponderMove={handleMultiTouch}
          onResponderRelease={handleMultiTouch}
          onResponderTerminate={handleMultiTouch}
        >
          {/* BRAKE */}
          <View
            pointerEvents="none"
            style={[
              styles.holdBtn,
              {
                position: 'absolute',
                left: hitBoxes.brake.x,
                top: hitBoxes.brake.y,
                borderColor: '#F87171',
                backgroundColor: pressedBtns.brake
                  ? 'rgba(248,113,113,0.42)'
                  : 'rgba(0,0,0,0.62)',
              },
            ]}
          >
            <Text style={styles.holdLabel}>BRAKE</Text>
          </View>

          {/* GAS */}
          <View
            pointerEvents="none"
            style={[
              styles.holdBtn,
              {
                position: 'absolute',
                left: hitBoxes.gas.x,
                top: hitBoxes.gas.y,
                borderColor: '#4ADE80',
                backgroundColor: pressedBtns.gas
                  ? 'rgba(74,222,128,0.42)'
                  : 'rgba(0,0,0,0.62)',
              },
            ]}
          >
            <Text style={styles.holdLabel}>GAS</Text>
          </View>

          {/* GEAR DOWN */}
          <View
            pointerEvents="none"
            style={[
              styles.gearBtn,
              {
                position: 'absolute',
                left: hitBoxes.gearDown.x,
                top: hitBoxes.gearDown.y,
                borderColor: '#FBBF24',
                backgroundColor: pressedBtns.gearDown
                  ? 'rgba(251,191,36,0.42)'
                  : 'rgba(0,0,0,0.65)',
              },
            ]}
          >
            <Text style={[styles.gearLabel, { color: '#FBBF24' }]}>GEAR -</Text>
          </View>

          {/* GEAR UP */}
          <View
            pointerEvents="none"
            style={[
              styles.gearBtn,
              {
                position: 'absolute',
                left: hitBoxes.gearUp.x,
                top: hitBoxes.gearUp.y,
                borderColor: '#7DD3FC',
                backgroundColor: pressedBtns.gearUp
                  ? 'rgba(125,211,252,0.42)'
                  : 'rgba(0,0,0,0.65)',
              },
            ]}
          >
            <Text style={[styles.gearLabel, { color: '#7DD3FC' }]}>GEAR +</Text>
          </View>

          {/* LEFT */}
          <View
            pointerEvents="none"
            style={[
              styles.holdBtn,
              {
                position: 'absolute',
                left: hitBoxes.left.x,
                top: hitBoxes.left.y,
                borderColor: '#FFFFFF',
                backgroundColor: pressedBtns.left
                  ? 'rgba(255,255,255,0.38)'
                  : 'rgba(0,0,0,0.62)',
              },
            ]}
          >
            <Text style={styles.holdLabel}>LEFT</Text>
          </View>

          {/* RIGHT */}
          <View
            pointerEvents="none"
            style={[
              styles.holdBtn,
              {
                position: 'absolute',
                left: hitBoxes.right.x,
                top: hitBoxes.right.y,
                borderColor: '#FFFFFF',
                backgroundColor: pressedBtns.right
                  ? 'rgba(255,255,255,0.38)'
                  : 'rgba(0,0,0,0.62)',
              },
            ]}
          >
            <Text style={styles.holdLabel}>RIGHT</Text>
          </View>
        </View>
      )}
      {/* Pause Button (Rendered above touch layer so it is always tappable) */}
      <TouchableOpacity
        style={styles.pauseBtn}
        onPress={() => onTogglePause(true)}
      >
        <Text style={styles.pauseText}>II</Text>
      </TouchableOpacity>

      {/* Web Keyboard Controls Hint */}
      {Platform.OS === 'web' && (
        <View style={styles.webHintBadge} pointerEvents="none">
          <Text style={styles.webHintText}>
            WASD / Arrows: Drive • Q / E: Shift Gears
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
        animationType="slide"
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {scenarioManager.isExamPassed ? 'EXAM PASSED!' : 'EXAM FAILED'}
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
  tasksPanel: {
    position: 'absolute',
    top: 96,
    left: 14,
    width: 225,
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
  pauseBtn: {
    position: 'absolute',
    top: 14,
    left: 332,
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
  gearBtn: {
    width: 72,
    height: 40,
    borderRadius: 12,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gearLabel: { fontSize: 11, fontWeight: '900' },
  holdBtn: {
    width: 68,
    height: 68,
    borderRadius: 16,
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