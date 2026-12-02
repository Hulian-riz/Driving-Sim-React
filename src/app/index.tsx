
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  SkiaTileMat3D,
  TileQuadDraw,
  WorldPropDraw,
} from '../components/SkiaTileMat';
import { ParsedTmxMap, parseTmxXml, TiledMapObject } from './utils/tmxLoader';

const CITY_MAP_ASSET = require('../../assets/city_map.tmx');
const DEFAULT_SPEED_LIMIT = 60;

function getTileMatColor(gid: number, gx: number, gy: number): string {
  const checker = (gx + gy) % 2 === 0;
  switch (gid) {
    case 1:
    case 12:
      return checker ? '#1b4332' : '#214e3a';
    case 7:
    case 18:
      return '#64748b';
    case 2:
    case 3:
    case 4:
    case 5:
    case 6:
      return '#facc15';
    case 8:
    case 11:
    case 14:
    case 15:
    case 17:
    case 19:
    case 22:
      return '#e2e8f0';
    case 13:
    default:
      return checker ? '#2b303c' : '#323846';
  }
}

function pointInPolygon(
  px: number,
  py: number,
  poly: { x: number; y: number }[]
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 0.00001) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function findActiveTrigger(
  map: ParsedTmxMap | null,
  wx: number,
  wy: number
): TiledMapObject | null {
  if (!map?.triggers?.length) return null;
  for (const trig of map.triggers) {
    if (trig.points && trig.points.length >= 3) {
      const worldPoly = trig.points.map((pt) => ({
        x: trig.x + pt.x,
        y: trig.y + pt.y,
      }));
      if (pointInPolygon(wx, wy, worldPoly)) return trig;
    } else if (trig.width > 0 && trig.height > 0) {
      if (
        wx >= trig.x &&
        wx <= trig.x + trig.width &&
        wy >= trig.y &&
        wy <= trig.y + trig.height
      ) {
        return trig;
      }
    }
  }
  return null;
}

export default function DrivingSimScreen() {
  const [mounted, setMounted] = useState(false);
  const dims = useWindowDimensions();
  const width = dims.width > 0 ? dims.width : 1024;
  const height = dims.height > 0 ? dims.height : 768;
  const viewportHeight = Math.max(380, Math.min(height * 0.68, 540));

  const tmxMapRef = useRef<ParsedTmxMap | null>(null);

  const physics = useRef({
    worldX: 3560,
    worldY: 5568,
    heading: 0,
    speed: 0,
    steerInput: 0,
    pedalInput: 0,
    violations: 0,
    overSpeedCooldown: 0,
    zoneName: 'LOADING CITY_MAP.TMX...',
    speedLimit: DEFAULT_SPEED_LIMIT,
  });

  const [hud, setHud] = useState({
    speed: 0,
    violations: 0,
    speedLimit: DEFAULT_SPEED_LIMIT,
    zoneName: 'LOADING CITY_MAP.TMX...',
    statusText: 'LOADING TILED MAP...',
  });

  const [scene, setScene] = useState<{
    tileQuads: TileQuadDraw[];
    props: WorldPropDraw[];
  }>({
    tileQuads: [],
    props: [],
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadMap() {
      try {
        const asset = Asset.fromModule(CITY_MAP_ASSET);
        await asset.downloadAsync();
        const uri = asset.localUri || asset.uri;
        if (!uri) return;

        const res = await fetch(uri);
        const xmlText = await res.text();
        if (cancelled) return;

        const parsed = parseTmxXml(xmlText);
        tmxMapRef.current = parsed;
        physics.current.zoneName = `CITY_MAP (${parsed.width}x${parsed.height})`;
      } catch {
        if (!cancelled) {
          physics.current.zoneName = 'MAP FALLBACK';
        }
      }
    }

    loadMap();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A')
        physics.current.steerInput = -1;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D')
        physics.current.steerInput = 1;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W')
        physics.current.pedalInput = 1;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S')
        physics.current.pedalInput = -1;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'a', 'A', 'ArrowRight', 'd', 'D'].includes(e.key)) {
        physics.current.steerInput = 0;
      }
      if (['ArrowUp', 'w', 'W', 'ArrowDown', 's', 'S'].includes(e.key)) {
        physics.current.pedalInput = 0;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    let frameId: number;
    let lastTime = performance.now();

    const horizonY = viewportHeight * 0.32;
    const bottomY = viewportHeight;
    const focalLength = Math.max(220, width * 0.42);
    const cameraHeight = 92;

    const projectWorldPoint = (
      wx: number,
      wy: number,
      camX: number,
      camY: number,
      fwdX: number,
      fwdY: number,
      rightX: number,
      rightY: number
    ): { sx: number; sy: number; depth: number; visible: boolean } => {
      const dx = wx - camX;
      const dy = wy - camY;
      const forward = dx * fwdX + dy * fwdY;
      const lateral = dx * rightX + dy * rightY;

      if (forward <= 18) {
        return { sx: width * 0.5, sy: bottomY, depth: forward, visible: false };
      }

      const scale = focalLength / forward;
      const sx = width * 0.5 + lateral * scale;
      const sy = horizonY + cameraHeight * scale;
      return { sx, sy, depth: forward, visible: sy >= horizonY - 20 };
    };

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const p = physics.current;
      const map = tmxMapRef.current;

      if (p.pedalInput === 1) {
        p.speed = Math.min(120, p.speed + 50 * dt);
      } else if (p.pedalInput === -1) {
        p.speed = Math.max(0, p.speed - 85 * dt);
      } else {
        p.speed = Math.max(0, p.speed - 20 * dt);
      }

      if (p.speed > 0.5) {
        p.heading += p.steerInput * 1.65 * dt;
      }

      const fwdX = Math.cos(p.heading);
      const fwdY = Math.sin(p.heading);
      const rightX = -fwdY;
      const rightY = fwdX;

      const moveDist = p.speed * 2.5 * dt;
      const tileW = map?.tileWidth ?? 64;
      const tileH = map?.tileHeight ?? 64;
      const maxX = (map?.width ?? 120) * tileW - 64;
      const maxY = (map?.height ?? 120) * tileH - 64;

      p.worldX = Math.max(64, Math.min(maxX, p.worldX + fwdX * moveDist));
      p.worldY = Math.max(64, Math.min(maxY, p.worldY + fwdY * moveDist));

      const camX = p.worldX - fwdX * 95;
      const camY = p.worldY - fwdY * 95;

      const activeTrig = findActiveTrigger(map, p.worldX, p.worldY);
      const zoneLabel = activeTrig?.name
        ? activeTrig.name.toUpperCase()
        : 'CITY ROAD';
      const limit = zoneLabel.includes('EXPRESSWAY')
        ? 80
        : zoneLabel.includes('SCHOOL')
        ? 30
        : DEFAULT_SPEED_LIMIT;

      p.zoneName = zoneLabel;
      p.speedLimit = limit;

      if (p.overSpeedCooldown > 0) p.overSpeedCooldown -= dt;

      let status =
        p.speed === 0
          ? `STOPPED (${zoneLabel}) — HOLD W OR GAS`
          : `DRIVING ON 3D MAT (${zoneLabel}) — LIMIT ${limit} KM/H`;

      if (p.speed > limit) {
        status = `VIOLATION: OVER ${limit} KM/H IN ${zoneLabel}`;
        if (p.overSpeedCooldown <= 0) {
          p.violations += 1;
          p.overSpeedCooldown = 3.0;
        }
      }

      const tileQuads: TileQuadDraw[] = [];
      const cols = map?.width ?? 120;
      const rows = map?.height ?? 120;
      const centerGx = Math.floor(p.worldX / tileW);
      const centerGy = Math.floor(p.worldY / tileH);

      const rangeAhead = 14;
      const rangeSide = 9;
      const rangeBack = 2;

      const candidates: { gx: number; gy: number; distSq: number }[] = [];
      for (let dy = -rangeAhead; dy <= rangeBack; dy++) {
        for (let dx = -rangeSide; dx <= rangeSide; dx++) {
          const gx = centerGx + dx;
          const gy = centerGy + dy;
          if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
          const wx0 = gx * tileW;
          const wy0 = gy * tileH;
          const distSq =
            (wx0 + tileW * 0.5 - camX) ** 2 + (wy0 + tileH * 0.5 - camY) ** 2;
          candidates.push({ gx, gy, distSq });
        }
      }
      candidates.sort((a, b) => b.distSq - a.distSq);

      for (const { gx, gy } of candidates) {
        const wx0 = gx * tileW;
        const wy0 = gy * tileH;
        const wx1 = wx0 + tileW;
        const wy1 = wy0 + tileH;

        const p00 = projectWorldPoint(
          wx0,
          wy0,
          camX,
          camY,
          fwdX,
          fwdY,
          rightX,
          rightY
        );
        const p10 = projectWorldPoint(
          wx1,
          wy0,
          camX,
          camY,
          fwdX,
          fwdY,
          rightX,
          rightY
        );
        const p11 = projectWorldPoint(
          wx1,
          wy1,
          camX,
          camY,
          fwdX,
          fwdY,
          rightX,
          rightY
        );
        const p01 = projectWorldPoint(
          wx0,
          wy1,
          camX,
          camY,
          fwdX,
          fwdY,
          rightX,
          rightY
        );

        if (!p00.visible && !p10.visible && !p11.visible && !p01.visible)
          continue;

        const gid = map?.tiles?.[gy * cols + gx] ?? 13;
        const color = getTileMatColor(gid, gx, gy);

        const path = `M ${p00.sx.toFixed(1)} ${p00.sy.toFixed(1)} L ${p10.sx.toFixed(
          1
        )} ${p10.sy.toFixed(1)} L ${p11.sx.toFixed(1)} ${p11.sy.toFixed(
          1
        )} L ${p01.sx.toFixed(1)} ${p01.sy.toFixed(1)} Z`;

        tileQuads.push({
          key: `t-${gx}-${gy}`,
          path,
          color,
        });
      }

      const props: WorldPropDraw[] = [];
      if (map?.objects?.length) {
        const nearObjs = map.objects
          .map((obj) => {
            const proj = projectWorldPoint(
              obj.x,
              obj.y,
              camX,
              camY,
              fwdX,
              fwdY,
              rightX,
              rightY
            );
            return { obj, proj };
          })
          .filter(
            (item) =>
              item.proj.visible &&
              item.proj.depth > 50 &&
              item.proj.depth < 920 &&
              item.proj.sx > -120 &&
              item.proj.sx < width + 120
          )
          .sort((a, b) => b.proj.depth - a.proj.depth)
          .slice(0, 24);

        for (const { obj, proj } of nearObjs) {
          const scale = focalLength / proj.depth;
          const isTree = obj.name.includes('tree');
          const isSign =
            obj.name.includes('sign') ||
            obj.name.includes('light') ||
            obj.name.includes('speed') ||
            obj.name.includes('crossing');

          const baseW = isTree ? 42 : isSign ? 22 : 64;
          const baseH = isTree ? 58 : isSign ? 44 : 96;

          const w = Math.max(6, baseW * scale);
          const h = Math.max(10, baseH * scale);
          const leftX = proj.sx - w * 0.5;
          const topY = proj.sy - h;
          const sideShiftX = w * 0.25;
          const sideShiftY = -h * 0.14;

          const sidePathSvg = `M ${(leftX + w).toFixed(1)} ${topY.toFixed(
            1
          )} L ${(leftX + w + sideShiftX).toFixed(1)} ${(
            topY + sideShiftY
          ).toFixed(1)} L ${(leftX + w + sideShiftX).toFixed(1)} ${(
            proj.sy + sideShiftY
          ).toFixed(1)} L ${(leftX + w).toFixed(1)} ${proj.sy.toFixed(1)} Z`;

          props.push({
            key: `o-${obj.id}`,
            kind: isTree ? 'tree' : isSign ? 'sign' : 'building',
            sx: proj.sx,
            sy: proj.sy,
            w,
            h,
            wallColor: isSign ? '#facc15' : '#e2e8f0',
            sideColor: isSign ? '#ca8a04' : '#64748b',
            roofColor: isSign ? '#fef08a' : '#334155',
            sidePathSvg,
          });
        }
      }

      setScene({ tileQuads, props });
      setHud({
        speed: Math.round(p.speed),
        violations: p.violations,
        speedLimit: limit,
        zoneName: zoneLabel,
        statusText: status,
      });

      frameId = requestAnimationFrame(step);
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [width, viewportHeight]);

  if (!mounted) {
    return <View style={{ flex: 1, backgroundColor: '#0b0f19' }} />;
  }

  const horizonY = viewportHeight * 0.32;
  const carW = Math.min(116, width * 0.16);
  const carH = carW * 0.56;
  const carX = width * 0.5 - carW * 0.5;
  const carY = viewportHeight - carH - 22;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.hudBar}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>SPEED</Text>
          <Text
            style={[
              styles.statValue,
              hud.speed > hud.speedLimit && styles.dangerText,
            ]}
          >
            {hud.speed} <Text style={styles.unit}>km/h</Text>
          </Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>ZONE / LIMIT</Text>
          <Text style={styles.zoneValue} numberOfLines={1}>
            {hud.zoneName} ({hud.speedLimit})
          </Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>VIOLATIONS</Text>
          <Text
            style={[
              styles.statValue,
              hud.violations > 0 && styles.dangerText,
            ]}
          >
            {hud.violations}
          </Text>
        </View>
      </View>

      <View style={styles.banner}>
        <Text style={styles.bannerText}>{hud.statusText}</Text>
      </View>

      <View style={[styles.viewport, { height: viewportHeight }]}>
        <SkiaTileMat3D
          width={width}
          height={viewportHeight}
          horizonY={horizonY}
          carX={carX}
          carY={carY}
          carW={carW}
          carH={carH}
          steerAngle={physics.current.steerInput * 0.06}
          tileQuads={scene.tileQuads}
          props={scene.props}
        />
      </View>

      <View style={styles.controls}>
        <View style={styles.controlGroup}>
          <Pressable
            onPressIn={() => (physics.current.steerInput = -1)}
            onPressOut={() => (physics.current.steerInput = 0)}
            style={styles.btn}
          >
            <Text style={styles.btnText}>◀ LEFT</Text>
          </Pressable>
          <Pressable
            onPressIn={() => (physics.current.steerInput = 1)}
            onPressOut={() => (physics.current.steerInput = 0)}
            style={styles.btn}
          >
            <Text style={styles.btnText}>RIGHT ▶</Text>
          </Pressable>
        </View>

        <View style={styles.controlGroup}>
          <Pressable
            onPressIn={() => (physics.current.pedalInput = -1)}
            onPressOut={() => (physics.current.pedalInput = 0)}
            style={[styles.btn, styles.brakeBtn]}
          >
            <Text style={styles.btnText}>BRAKE</Text>
          </Pressable>
          <Pressable
            onPressIn={() => (physics.current.pedalInput = 1)}
            onPressOut={() => (physics.current.pedalInput = 0)}
            style={[styles.btn, styles.gasBtn]}
          >
            <Text style={styles.btnText}>GAS</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0b0f19',
    justifyContent: 'space-between',
  },
  hudBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#111827',
    borderBottomWidth: 1,
    borderBottomColor: '#1f2937',
  },
  statBox: {
    alignItems: 'center',
    maxWidth: '42%',
  },
  statLabel: {
    color: '#9ca3af',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  statValue: {
    color: '#f9fafb',
    fontSize: 20,
    fontWeight: '800',
  },
  zoneValue: {
    color: '#fbbf24',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  unit: {
    fontSize: 12,
    color: '#9ca3af',
  },
  dangerText: {
    color: '#f87171',
  },
  banner: {
    backgroundColor: '#1e293b',
    paddingVertical: 6,
    alignItems: 'center',
  },
  bannerText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  viewport: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#0f172a',
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#111827',
  },
  controlGroup: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    backgroundColor: '#1f2937',
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#374151',
  },
  brakeBtn: {
    backgroundColor: '#7f1d1d',
    borderColor: '#ef4444',
  },
  gasBtn: {
    backgroundColor: '#065f46',
    borderColor: '#10b981',
  },
  btnText: {
    color: '#f9fafb',
    fontWeight: '800',
    fontSize: 13,
  },
});