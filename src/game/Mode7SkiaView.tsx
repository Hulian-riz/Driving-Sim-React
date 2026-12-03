import {
    Canvas,
    Circle,
    Group,
    Path,
    Rect,
    RoundedRect,
    SkFont,
} from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';
import {
    MODE7_CONFIG,
    ProjectedScanline,
    ProjectedWorldItem,
    PropKind,
} from './mode7Engine';
import {
    DiamondWarningSignSkia,
    isSignPointingAtPlayer,
    OneWaySignSkia,
    SpeedLimitSignSkia,
    StopSignSkia,
} from './roadSigns';
import { getActiveSignal, TrafficLightSkia } from './trafficLight';

interface Mode7SkiaViewProps {
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  playerAngle: number;
  speedRatio: number; // abs(speed) / maxSpeed (0..1)
  gear: number; // 0 = R, 1..6 = Forward
  isBraking: boolean;
  isTurningLeft: boolean;
  isTurningRight: boolean;
  isOffRoad: boolean;
  signalTimer: number;
  scanlines: ProjectedScanline[];
  projectedProps: ProjectedWorldItem[];
  font?: SkFont | null;
}

function getStructurePalette(kind: PropKind): {
  wall: string;
  side: string;
  roof: string;
  isTree?: boolean;
} {
  switch (kind) {
    case PropKind.tree:
      return { wall: '#78350F', side: '#14532D', roof: '#22C55E', isTree: true };
    case PropKind.house:
      return { wall: '#F8FAFC', side: '#CBD5E1', roof: '#B91C1C' };
    case PropKind.shop:
      return { wall: '#FEF3C7', side: '#E2E8F0', roof: '#1D4ED8' };
    case PropKind.hospital:
      return { wall: '#FFFFFF', side: '#E2E8F0', roof: '#DC2626' };
    case PropKind.school:
    case PropKind.schoolSmall:
      return { wall: '#FEF9C3', side: '#E5E7EB', roof: '#D97706' };
    case PropKind.hotel:
      return { wall: '#E0F2FE', side: '#BAE6FD', roof: '#0F766E' };
    case PropKind.apartment:
    default:
      return { wall: '#E2E8F0', side: '#94A3B8', roof: '#334155' };
  }
}

export function Mode7SkiaView({
  width,
  height,
  playerX,
  playerY,
  playerAngle,
  speedRatio,
  gear,
  isBraking,
  isTurningLeft,
  isTurningRight,
  isOffRoad,
  signalTimer,
  scanlines,
  projectedProps,
  font,
}: Mode7SkiaViewProps) {
  const horizonY = height * MODE7_CONFIG.horizonRatio;

  // Player car behind-the-car dimensions & lean matching car.dart
  const centerX = width * 0.5;
  const baseY = height - 18;
  const drawW = Math.min(180, Math.max(120, width * 0.18));
  const drawH = drawW * 0.63;
  const steerLean =
    ((isTurningRight ? 1 : 0) - (isTurningLeft ? 1 : 0)) * speedRatio * 0.045;
  const bumpY =
    isOffRoad && speedRatio > 0.02
      ? Math.sin(playerX * 0.25 + playerY * 0.25) * 2.2
      : 0;

  const carLeft = centerX - drawW * 0.5;
  const carTop = baseY - drawH;

  return (
    <View style={[styles.wrap, { width, height }]}>
      <Canvas style={{ width, height }}>
        {/* Sky */}
        <Rect x={0} y={0} width={width} height={horizonY} color="#65B8FF" />

        {/* Base ground fill behind scanlines */}
        <Rect
          x={0}
          y={horizonY}
          width={width}
          height={Math.max(0, height - horizonY)}
          color="#2DAA2D"
        />

        {/* Mode 7 horizontal perspective strips */}
        {scanlines.map((line) => {
          const stripH = Math.max(1.5, line.sy1 - line.sy0 + 0.6);
          return (
            <Rect
              key={line.key}
              x={0}
              y={line.sy0}
              width={width}
              height={stripH}
              color={line.color}
            />
          );
        })}

        {/* 2.5D sorted world props & signs */}
        {projectedProps.map((item) => {
          const { prop, screenX, screenY, scale } = item;
          const facingPlayer = isSignPointingAtPlayer({
            signX: prop.worldX,
            signY: prop.worldY,
            facingAngle: prop.facingAngle ?? Math.PI / 2,
            playerX,
            playerY,
          });

          if (prop.kind === PropKind.trafficLight) {
            return (
              <TrafficLightSkia
                key={item.key}
                x={screenX}
                baseY={screenY}
                scale={scale}
                activeColor={getActiveSignal(
                  signalTimer,
                  prop.isHorizontalRoad ?? true
                )}
                isFacingPlayer={facingPlayer}
              />
            );
          }

          if (prop.kind === PropKind.stopSign) {
            return (
              <StopSignSkia
                key={item.key}
                x={screenX}
                baseY={screenY}
                scale={scale}
                isFacingPlayer={facingPlayer}
                font={font}
              />
            );
          }

          if (prop.kind === PropKind.speedLimitSign) {
            return (
              <SpeedLimitSignSkia
                key={item.key}
                x={screenX}
                baseY={screenY}
                scale={scale}
                limitKmh={prop.speedLimit ?? 40}
                isFacingPlayer={facingPlayer}
                font={font}
              />
            );
          }

          if (prop.kind === PropKind.oneWaySign) {
            return (
              <OneWaySignSkia
                key={item.key}
                x={screenX}
                baseY={screenY}
                scale={scale}
                pointsRight={prop.oneWayRight ?? true}
                isFacingPlayer={facingPlayer}
              />
            );
          }

          if (
            prop.kind === PropKind.pedestrianCrossingSign ||
            prop.kind === PropKind.schoolZoneSign ||
            prop.kind === PropKind.noUTurnSign
          ) {
            return (
              <DiamondWarningSignSkia
                key={item.key}
                x={screenX}
                baseY={screenY}
                scale={scale}
                kind={
                  prop.kind === PropKind.schoolZoneSign ? 'school' : 'pedestrian'
                }
                isFacingPlayer={facingPlayer}
              />
            );
          }

          const pal = getStructurePalette(prop.kind);
          const w = Math.max(8, prop.worldWidth * scale);
          const h = Math.max(12, prop.worldHeight * scale);

          if (pal.isTree) {
            return (
              <Group key={item.key}>
                <Rect
                  x={screenX - w * 0.12}
                  y={screenY - h * 0.35}
                  width={w * 0.24}
                  height={h * 0.35}
                  color={pal.wall}
                />
                <Circle
                  cx={screenX}
                  cy={screenY - h * 0.62}
                  r={w * 0.42}
                  color={pal.roof}
                />
              </Group>
            );
          }

          const leftX = screenX - w * 0.5;
          const topY = screenY - h;
          const sideShiftX = w * 0.22;
          const sideShiftY = -h * 0.12;
          const sidePath = `M ${(leftX + w).toFixed(1)} ${topY.toFixed(1)} L ${(
            leftX +
            w +
            sideShiftX
          ).toFixed(1)} ${(topY + sideShiftY).toFixed(1)} L ${(
            leftX +
            w +
            sideShiftX
          ).toFixed(1)} ${(screenY + sideShiftY).toFixed(1)} L ${(
            leftX + w
          ).toFixed(1)} ${screenY.toFixed(1)} Z`;

          return (
            <Group key={item.key}>
              <Path path={sidePath} color={pal.side} />
              <Rect x={leftX} y={topY} width={w} height={h} color={pal.wall} />
              <Rect
                x={leftX}
                y={topY}
                width={w}
                height={Math.max(3, h * 0.14)}
                color={pal.roof}
              />
            </Group>
          );
        })}

        {/* Behind-the-car player vehicle */}
        <Group
          transform={[
            { translateX: centerX },
            { translateY: baseY + bumpY },
            { rotate: steerLean },
            { translateX: -centerX },
            { translateY: -(baseY + bumpY) },
          ]}
        >
          {/* Rear tires */}
          <Rect
            x={carLeft + drawW * 0.08}
            y={carTop + drawH * 0.78}
            width={drawW * 0.14}
            height={drawH * 0.18}
            color="#141414"
          />
          <Rect
            x={carLeft + drawW * 0.78}
            y={carTop + drawH * 0.78}
            width={drawW * 0.14}
            height={drawH * 0.18}
            color="#141414"
          />
          {/* Cabin & rear glass */}
          <RoundedRect
            x={carLeft + drawW * 0.2}
            y={carTop + drawH * 0.14}
            width={drawW * 0.6}
            height={drawH * 0.34}
            r={6}
            color="#0277BD"
          />
          <RoundedRect
            x={carLeft + drawW * 0.24}
            y={carTop + drawH * 0.19}
            width={drawW * 0.52}
            height={drawH * 0.22}
            r={4}
            color="#1C262B"
          />
          {/* Main rear body */}
          <RoundedRect
            x={carLeft + drawW * 0.08}
            y={carTop + drawH * 0.44}
            width={drawW * 0.84}
            height={drawH * 0.42}
            r={8}
            color="#0288D1"
          />
          {/* Tail / brake lights */}
          <RoundedRect
            x={carLeft + drawW * 0.13}
            y={carTop + drawH * 0.52}
            width={drawW * 0.16}
            height={drawH * 0.1}
            r={2}
            color={isBraking ? '#FF1744' : '#D50000'}
          />
          <RoundedRect
            x={carLeft + drawW * 0.71}
            y={carTop + drawH * 0.52}
            width={drawW * 0.16}
            height={drawH * 0.1}
            r={2}
            color={isBraking ? '#FF1744' : '#D50000'}
          />
          {/* Reverse light when gear === 0 */}
          {gear === 0 && (
            <>
              <Rect
                x={carLeft + drawW * 0.24}
                y={carTop + drawH * 0.54}
                width={drawW * 0.05}
                height={drawH * 0.06}
                color="#FFFDE7"
              />
              <Rect
                x={carLeft + drawW * 0.71}
                y={carTop + drawH * 0.54}
                width={drawW * 0.05}
                height={drawH * 0.06}
                color="#FFFDE7"
              />
            </>
          )}
        </Group>
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    backgroundColor: '#65B8FF',
  },
});