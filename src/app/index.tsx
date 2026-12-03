import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { databaseHelper } from '../db/databaseHelper';
import { TileType } from '../game/mode7Engine';
import { NpcManager } from '../game/npcManager';
import { NpcTrafficManager } from '../game/npcTrafficManager';
import { PlayerCarState } from '../game/playerCar';
import { ScenarioManager } from '../game/scenarioManager';
import { ScoringSystem } from '../game/scoringSystem';
import {
  bakeAllGameAssets,
  BakedGameAssets,
} from '../game/structures/spriteBakery';
import { AuthScreens } from '../screens/AuthScreens';
import { GameScreen } from '../screens/GameScreen';
import { MainMenuScreen } from '../screens/MainMenuScreen';
import { loadCityMapFromAssets, LoadedCityMap } from './utils/tmxLoader';

export default function Index() {
  const { width, height } = useWindowDimensions();
  const [booting, setBooting] = useState(true);
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [isDriving, setIsDriving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [skiaReady, setSkiaReady] = useState(Platform.OS !== 'web');
  const [mapLoading, setMapLoading] = useState(false);
  const [, setFrameTick] = useState(0);

  const [SkiaDrivingView, setSkiaDrivingView] =
    useState<React.ComponentType<any> | null>(null);

  const cityMapRef = useRef<LoadedCityMap | null>(null);
  const bakedAssetsRef = useRef<BakedGameAssets | null>(null);

  const carRef = useRef(new PlayerCarState());
  const npcManagerRef = useRef(new NpcManager());
  const trafficManagerRef = useRef(new NpcTrafficManager());
  const scoringSystemRef = useRef(new ScoringSystem());
  const scenarioManagerRef = useRef(new ScenarioManager());
  const signalTimerRef = useRef(0);

  // 1. Check saved session on boot so logged-in users go straight to MainMenuScreen
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const savedUser = await databaseHelper.getSavedSessionUsername();
        if (active && savedUser) {
          setCurrentUser(savedUser);
        }
      } catch (e) {
        console.warn('Session check failed:', e);
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // 2. Load Skia (including CanvasKit WASM on Web) + Mode7SkiaView
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (Platform.OS === 'web') {
          const { LoadSkiaWeb } = await import(
            '@shopify/react-native-skia/lib/module/web'
          );
          await LoadSkiaWeb();
        }
        const mod = await import('../game/Mode7SkiaView');
        if (active) {
          setSkiaDrivingView(() => mod.Mode7SkiaView);
          setSkiaReady(true);
        }
      } catch (e) {
        console.warn('Failed to initialize Skia:', e);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // 3. Web Keyboard Controls (WASD / Arrow keys + N / M gear shift)
  useEffect(() => {
    if (Platform.OS !== 'web' || !isDriving) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const car = carRef.current;
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') car.keyUp = true;
      if (k === 's' || e.key === 'ArrowDown') car.keyDown = true;
      if (k === 'a' || e.key === 'ArrowLeft') car.keyLeft = true;
      if (k === 'd' || e.key === 'ArrowRight') car.keyRight = true;
      if (k === 'n' && !e.repeat) car.shiftGearDown();
      if (k === 'm' && !e.repeat) car.shiftGearUp();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const car = carRef.current;
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') car.keyUp = false;
      if (k === 's' || e.key === 'ArrowDown') car.keyDown = false;
      if (k === 'a' || e.key === 'ArrowLeft') car.keyLeft = false;
      if (k === 'd' || e.key === 'ArrowRight') car.keyRight = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isDriving]);

  const getTileAtWorld = useCallback((wx: number, wy: number): TileType => {
    const map = cityMapRef.current;
    if (!map) return TileType.grass;
    const col = Math.floor(wx / map.tileSize);
    const row = Math.floor(wy / map.tileSize);
    if (row < 0 || row >= map.mapRows || col < 0 || col >= map.mapCols) {
      return TileType.grass;
    }
    return map.worldGrid[row][col];
  }, []);

  const initializeAndStartDrive = useCallback(async () => {
    setMapLoading(true);
    try {
      const map = await loadCityMapFromAssets();
      cityMapRef.current = map;

      if (!bakedAssetsRef.current) {
        bakedAssetsRef.current = bakeAllGameAssets({
          worldGrid: map.worldGrid,
          worldProps: map.worldProps,
          mapRows: map.mapRows,
          mapCols: map.mapCols,
          tileSize: map.tileSize,
        });
      }

      signalTimerRef.current = 0;
      carRef.current.spawnOnRoad({
        worldGrid: map.worldGrid,
        mapRows: map.mapRows,
        mapCols: map.mapCols,
        tileSize: map.tileSize,
      });

      npcManagerRef.current.spawnOnSidewalks({
        worldGrid: map.worldGrid,
        mapRows: map.mapRows,
        mapCols: map.mapCols,
        tileSize: map.tileSize,
        count: 45,
      });

      trafficManagerRef.current.spawnTraffic({
        worldGrid: map.worldGrid,
        mapRows: map.mapRows,
        mapCols: map.mapCols,
        tileSize: map.tileSize,
        playerX: carRef.current.x,
        playerY: carRef.current.y,
        roadZones: map.roadZones,
        count: 50,
      });

      scenarioManagerRef.current.startNewExam(
        scoringSystemRef.current,
        map.scenarioZones
      );

      setPaused(false);
      setIsDriving(true);
      setFrameTick((t) => t + 1);
    } catch (e) {
      console.error('Failed to load city_map.tmx:', e);
    } finally {
      setMapLoading(false);
    }
  }, []);

  const resetExam = useCallback(() => {
    const map = cityMapRef.current;
    if (!map) return;

    signalTimerRef.current = 0;
    carRef.current.spawnOnRoad({
      worldGrid: map.worldGrid,
      mapRows: map.mapRows,
      mapCols: map.mapCols,
      tileSize: map.tileSize,
    });
    trafficManagerRef.current.spawnTraffic({
      worldGrid: map.worldGrid,
      mapRows: map.mapRows,
      mapCols: map.mapCols,
      tileSize: map.tileSize,
      playerX: carRef.current.x,
      playerY: carRef.current.y,
      roadZones: map.roadZones,
      count: 50,
    });
    scenarioManagerRef.current.startNewExam(
      scoringSystemRef.current,
      map.scenarioZones
    );
    setPaused(false);
    setFrameTick((t) => t + 1);
  }, []);

  // 4. Main 60FPS Game Loop
  useEffect(() => {
    if (!currentUser || !isDriving || paused) return;

    let rafId = 0;
    let lastTime = Date.now();

    const step = () => {
      const now = Date.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const map = cityMapRef.current;
      const scenarioMgr = scenarioManagerRef.current;

      if (map && !scenarioMgr.isExamFinished) {
        signalTimerRef.current += dt;
        const car = carRef.current;
        const currentTile = getTileAtWorld(car.x, car.y);
        const isOffRoad =
          currentTile === TileType.grass || currentTile === TileType.sidewalk;

        npcManagerRef.current.update(dt, {
          getTileAtWorld,
          signalTimer: signalTimerRef.current,
        });

        car.update(dt, {
          isOffRoad,
          worldProps: map.worldProps,
          mapCols: map.mapCols,
          mapRows: map.mapRows,
          tileSize: map.tileSize,
        });

        scenarioMgr.update(dt, {
          playerCarRect: {
            x: car.x - 18,
            y: car.y - 18,
            width: 36,
            height: 36,
          },
          scenarioZones: map.scenarioZones,
          scoringSystem: scoringSystemRef.current,
        });

        scoringSystemRef.current.update(dt, {
          playerCar: car,
          worldProps: map.worldProps,
          npcs: npcManagerRef.current.npcs,
          signalTimer: signalTimerRef.current,
          isOffRoad,
          getTileAtWorld,
          scenarioZones: map.scenarioZones,
          roadZones: map.roadZones,
          activeScenarioId: scenarioMgr.currentQuest?.scenario.id ?? null,
        });

        trafficManagerRef.current.update(dt, {
          worldGrid: map.worldGrid,
          mapRows: map.mapRows,
          mapCols: map.mapCols,
          tileSize: map.tileSize,
          getTileAtWorld,
          worldProps: map.worldProps,
          scenarioZones: map.scenarioZones,
          signalTimer: signalTimerRef.current,
          playerX: car.x,
          playerY: car.y,
          pedestrians: npcManagerRef.current.npcs,
          roadZones: map.roadZones,
        });
      }

      setFrameTick((t) => (t + 1) % 1000000);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [currentUser, isDriving, paused, getTileAtWorld]);

  if (booting || mapLoading) {
    return (
      <View style={[styles.root, styles.center]}>
        <StatusBar hidden />
        <ActivityIndicator size="large" color="#38BDF8" />
        <Text style={styles.loadingText}>
          {mapLoading ? 'Baking City Map & LTO Assets...' : 'Loading Profile...'}
        </Text>
      </View>
    );
  }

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
  if (isDriving && cityMapRef.current) {
    const car = carRef.current;
    const map = cityMapRef.current;
    const currentTile = getTileAtWorld(car.x, car.y);
    const isOffRoad =
      currentTile === TileType.grass || currentTile === TileType.sidewalk;
    const speedRatio = Math.min(1, Math.abs(car.speed) / PlayerCarState.maxSpeed);

    return (
      <View style={styles.root}>
        <StatusBar hidden />
        <GameScreen
          username={currentUser}
          car={car}
          scoringSystem={scoringSystemRef.current}
          scenarioManager={scenarioManagerRef.current}
          paused={paused}
          onTogglePause={setPaused}
          onResetExam={resetExam}
          onExitToMenu={() => {
            setIsDriving(false);
            setPaused(false);
          }}
        >
          {skiaReady && SkiaDrivingView && bakedAssetsRef.current ? (
            <SkiaDrivingView
              width={width}
              height={height}
              playerX={car.x}
              playerY={car.y}
              playerAngle={car.angle}
              speedRatio={speedRatio}
              gear={car.gear}
              isBraking={car.isBraking}
              isTurningLeft={car.isTurningLeft}
              isTurningRight={car.isTurningRight}
              isOffRoad={isOffRoad}
              signalTimer={signalTimerRef.current}
              worldProps={map.worldProps}
              npcs={npcManagerRef.current.npcs}
              vehicles={trafficManagerRef.current.vehicles}
              mapCols={map.mapCols}
              mapRows={map.mapRows}
              tileSize={map.tileSize}
              bakedAssets={bakedAssetsRef.current}
            />
          ) : (
            <View style={[styles.root, styles.center]}>
              <ActivityIndicator size="large" color="#38BDF8" />
              <Text style={styles.loadingText}>Initializing Renderer...</Text>
            </View>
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
        onStartDriving={initializeAndStartDrive}
        onLogout={async () => {
          await databaseHelper.setSavedSessionUsername(null);
          setIsDriving(false);
          setCurrentUser(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B1020' },
  center: { justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#E2E8F0', marginTop: 12, fontSize: 14, fontWeight: '700' },
});