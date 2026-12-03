import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  buildMode7Scanlines,
  findBottomRightRoadSpawn,
  MODE7_CONFIG,
  projectWorldProps25D,
  TileType,
  WorldProp,
} from '../game/mode7Engine';
import { AuthScreens } from '../screens/AuthScreens';
import { GameScreen } from '../screens/GameScreen';
import { MainMenuScreen } from '../screens/MainMenuScreen';

function createFallbackGrid(rows: number, cols: number): TileType[][] {
  const grid: TileType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => TileType.grass)
  );

  const midRow = Math.floor(rows * 0.65);
  const midCol = Math.floor(cols * 0.55);

  for (let r = 10; r < rows - 10; r++) {
    for (let c = midCol - 2; c <= midCol + 2; c++) {
      grid[r][c] = c === midCol ? TileType.centerLineV : TileType.asphalt;
    }
  }

  for (let c = 10; c < cols - 10; c++) {
    for (let r = midRow - 2; r <= midRow + 2; r++) {
      grid[r][c] = r === midRow ? TileType.centerLineH : TileType.asphalt;
    }
  }

  return grid;
}

function WebFallbackDrivingView({
  speedRatio,
  gear,
  isTurningLeft,
  isTurningRight,
}: {
  speedRatio: number;
  gear: number;
  isTurningLeft: boolean;
  isTurningRight: boolean;
}) {
  const tiltDeg = isTurningLeft ? -8 : isTurningRight ? 8 : 0;

  return (
    <View style={styles.webStage}>
      <View style={styles.webSky} />
      <View style={styles.webGround}>
        <View
          style={[
            styles.webRoad,
            { transform: [{ rotate: `${tiltDeg}deg` }] },
          ]}
        >
          <View style={styles.webLaneLine} />
        </View>
      </View>
      <View style={styles.webHudNote}>
        <Text style={styles.webHudText}>
          Web Preview Mode • Gear {gear} • Power {Math.round(speedRatio * 100)}%
        </Text>
      </View>
    </View>
  );
}

export default function Index() {
  const { width, height } = useWindowDimensions();
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [isDriving, setIsDriving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [liveScore, setLiveScore] = useState(100);
  const [, setFrameTick] = useState(0);
  const [NativeSkiaView, setNativeSkiaView] =
    useState<React.ComponentType<any> | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let mounted = true;
    import('../game/Mode7SkiaView')
      .then((m) => {
        if (mounted) setNativeSkiaView(() => m.Mode7SkiaView);
      })
      .catch((e) => console.warn('Failed to load Mode7SkiaView:', e));
    return () => {
      mounted = false;
    };
  }, []);

  const worldGrid = useMemo(
    () =>
      createFallbackGrid(
        MODE7_CONFIG.defaultMapRows,
        MODE7_CONFIG.defaultMapCols
      ),
    []
  );

  const spawn = useMemo(
    () =>
      findBottomRightRoadSpawn({
        worldGrid,
        mapRows: MODE7_CONFIG.defaultMapRows,
        mapCols: MODE7_CONFIG.defaultMapCols,
        tileSize: MODE7_CONFIG.tileSize,
      }),
    [worldGrid]
  );

  const carRef = useRef({
    x: spawn.x,
    y: spawn.y,
    angle: spawn.angle,
    speed: 0,
    maxSpeed: 420,
    currentGear: 1,
    displayKmh: 0,
    isBraking: false,
    isTurningLeft: false,
    isTurningRight: false,
    isOffRoad: false,
    touchGas: false,
    touchBrake: false,
    touchLeft: false,
    touchRight: false,
    shiftGearUp() {
      this.currentGear = Math.min(6, this.currentGear + 1);
    },
    shiftGearDown() {
      this.currentGear = Math.max(0, this.currentGear - 1);
    },
  });

  const scenarioRef = useRef({
    isExamFinished: false,
    isExamPassed: false,
    finalAverageScore: 100,
    activeQuests: [] as {
      scenario: { id: string; title: string };
      recordedScore: number | null;
      isFailed: boolean;
    }[],
  });

  const worldPropsRef = useRef<WorldProp[]>([]);
  const signalTimerRef = useRef(0);

  const resetCarAndExam = () => {
    carRef.current.x = spawn.x;
    carRef.current.y = spawn.y;
    carRef.current.angle = spawn.angle;
    carRef.current.speed = 0;
    carRef.current.currentGear = 1;
    carRef.current.displayKmh = 0;
    carRef.current.isBraking = false;
    carRef.current.isTurningLeft = false;
    carRef.current.isTurningRight = false;
    carRef.current.touchGas = false;
    carRef.current.touchBrake = false;
    carRef.current.touchLeft = false;
    carRef.current.touchRight = false;

    scenarioRef.current.isExamFinished = false;
    scenarioRef.current.isExamPassed = false;
    scenarioRef.current.finalAverageScore = 100;
    setLiveScore(100);
    setPaused(false);
    setFrameTick((t) => t + 1);
  };

  useEffect(() => {
    if (!currentUser || !isDriving || paused) return;

    let rafId = 0;
    let lastTime = Date.now();

    const step = () => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      signalTimerRef.current += dt;
      const car = carRef.current;

      const accelRate = 260;
      const brakeDecel = 380;
      const naturalDrag = 140;
      const gearCap =
        car.currentGear === 0
          ? 120
          : Math.min(car.maxSpeed, car.currentGear * 75);

      car.isBraking = car.touchBrake;
      car.isTurningLeft = car.touchLeft;
      car.isTurningRight = car.touchRight;

      if (car.touchGas) {
        if (car.currentGear === 0) {
          car.speed = Math.max(-gearCap, car.speed - accelRate * dt);
        } else {
          car.speed = Math.min(gearCap, car.speed + accelRate * dt);
        }
      } else if (car.touchBrake) {
        if (car.speed > 0) {
          car.speed = Math.max(0, car.speed - brakeDecel * dt);
        } else if (car.speed < 0) {
          car.speed = Math.min(0, car.speed + brakeDecel * dt);
        } else if (car.currentGear === 0) {
          car.speed = Math.max(-gearCap, car.speed - accelRate * 0.6 * dt);
        }
      } else {
        if (car.speed > 0) {
          car.speed = Math.max(0, car.speed - naturalDrag * dt);
        } else if (car.speed < 0) {
          car.speed = Math.min(0, car.speed + naturalDrag * dt);
        }
      }

      if (Math.abs(car.speed) > 4) {
        const steerDir = car.speed >= 0 ? 1 : -1;
        const turnSpeed = 2.1 * steerDir;
        if (car.touchLeft) car.angle -= turnSpeed * dt;
        if (car.touchRight) car.angle += turnSpeed * dt;
      }

      const nextX = car.x + Math.cos(car.angle) * car.speed * dt;
      const nextY = car.y + Math.sin(car.angle) * car.speed * dt;
      const maxWorldX =
        MODE7_CONFIG.defaultMapCols * MODE7_CONFIG.tileSize - 32;
      const maxWorldY =
        MODE7_CONFIG.defaultMapRows * MODE7_CONFIG.tileSize - 32;

      car.x = Math.max(32, Math.min(maxWorldX, nextX));
      car.y = Math.max(32, Math.min(maxWorldY, nextY));
      car.displayKmh = Math.round((Math.abs(car.speed) / car.maxSpeed) * 100);

      setFrameTick((t) => (t + 1) % 1000000);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [currentUser, isDriving, paused]);

  if (!currentUser) {
    return (
      <View style={styles.root}>
        <StatusBar hidden />
        <AuthScreens
          onAuthenticated={(username) => {
            setCurrentUser(username);
            setIsDriving(false);
          }}
        />
      </View>
    );
  }

  if (isDriving) {
    const car = carRef.current;
    const speedRatio = Math.min(1, Math.abs(car.speed) / car.maxSpeed);

    const scanlines =
      Platform.OS === 'web'
        ? []
        : buildMode7Scanlines({
            width,
            height,
            playerX: car.x,
            playerY: car.y,
            playerAngle: car.angle,
            worldGrid,
            mapRows: MODE7_CONFIG.defaultMapRows,
            mapCols: MODE7_CONFIG.defaultMapCols,
            tileSize: MODE7_CONFIG.tileSize,
          });

    const projectedProps =
      Platform.OS === 'web'
        ? []
        : projectWorldProps25D({
            width,
            height,
            playerX: car.x,
            playerY: car.y,
            playerAngle: car.angle,
            worldProps: worldPropsRef.current,
          });

    return (
      <View style={styles.root}>
        <StatusBar hidden />
        <GameScreen
          username={currentUser}
          car={car as any}
          scenarioManager={scenarioRef.current as any}
          liveScore={liveScore}
          paused={paused}
          onTogglePause={setPaused}
          onResetExam={resetCarAndExam}
          onExitToMenu={() => {
            setIsDriving(false);
            setPaused(false);
          }}
        >
          {Platform.OS === 'web' || !NativeSkiaView ? (
            <WebFallbackDrivingView
              speedRatio={speedRatio}
              gear={car.currentGear}
              isTurningLeft={car.isTurningLeft}
              isTurningRight={car.isTurningRight}
            />
          ) : (
            <NativeSkiaView
              width={width}
              height={height}
              playerX={car.x}
              playerY={car.y}
              playerAngle={car.angle}
              speedRatio={speedRatio}
              gear={car.currentGear}
              isBraking={car.isBraking}
              isTurningLeft={car.isTurningLeft}
              isTurningRight={car.isTurningRight}
              isOffRoad={car.isOffRoad}
              signalTimer={signalTimerRef.current}
              scanlines={scanlines}
              projectedProps={projectedProps}
            />
          )}
        </GameScreen>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <MainMenuScreen
        username={currentUser}
        onStartDriving={() => {
          resetCarAndExam();
          setIsDriving(true);
        }}
        onLogout={() => {
          setIsDriving(false);
          setCurrentUser(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B1020' },
  webStage: { flex: 1, backgroundColor: '#0F172A' },
  webSky: { flex: 0.42, backgroundColor: '#1E3A8A' },
  webGround: {
    flex: 0.58,
    backgroundColor: '#14532D',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  webRoad: {
    width: '55%',
    height: '130%',
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webLaneLine: {
    width: 6,
    height: '100%',
    backgroundColor: '#FACC15',
  },
  webHudNote: {
    position: 'absolute',
    bottom: 96,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
  },
  webHudText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
});