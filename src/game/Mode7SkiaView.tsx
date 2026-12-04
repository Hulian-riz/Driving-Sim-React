import {
  Canvas,
  Circle,
  Group,
  ImageShader,
  Line,
  Oval,
  Picture,
  Rect,
  RoundedRect,
  vec,
  Vertices,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { MODE7_CONFIG, PropKind, WorldProp } from './mode7Engine';
import { PedestrianNpc } from './npcManager';
import { NpcVehicle } from './npcTrafficManager';
import {
  DiamondWarningSignSkia,
  isSignPointingAtPlayer,
  OneWaySignSkia,
  SpeedLimitSignSkia,
  StopSignSkia,
} from './roadSigns';
import { BakedGameAssets } from './structures/spriteBakery';
import {
  getActiveSignal,
  isTrafficLightPointingAtPlayer,
  TrafficLightSkia,
} from './trafficLight';




interface Mode7SkiaViewProps {
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  playerAngle: number;
  speedRatio: number;
  gear: number;
  isBraking: boolean;
  isTurningLeft: boolean;
  isTurningRight: boolean;
  isOffRoad: boolean;
  signalTimer: number;
  worldProps: WorldProp[];
  npcs: PedestrianNpc[];
  vehicles: NpcVehicle[];
  mapCols: number;
  mapRows: number;
  tileSize: number;
  bakedAssets: BakedGameAssets;
}

type RenderableItem =
  | { dist: number; x: number; y: number; scale: number; kind: 'prop'; data: WorldProp; key: string }
  | { dist: number; x: number; y: number; scale: number; kind: 'npc'; data: PedestrianNpc; key: string }
  | { dist: number; x: number; y: number; scale: number; kind: 'car'; data: NpcVehicle; key: string };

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
  worldProps,
  npcs,
  vehicles,
  mapCols,
  mapRows,
  tileSize,
  bakedAssets,
}: Mode7SkiaViewProps) {
  const horizonY = height * MODE7_CONFIG.horizonRatio;
  const groundHeight = Math.max(1, height - horizonY);
  const texTileSize = 32;
  const worldToTex = texTileSize / tileSize;

  // Build textured Mode 7 perspective quads (1:1 with rendering.dart drawTexturedMode7Ground)
  const mode7Vertices = useMemo(() => {
    const strips = 140;
    const stepY = groundHeight / strips;
    const camX = playerX - Math.cos(playerAngle) * MODE7_CONFIG.camFollowDist;
    const camY = playerY - Math.sin(playerAngle) * MODE7_CONFIG.camFollowDist;
    const cosA = Math.cos(playerAngle);
    const sinA = Math.sin(playerAngle);
    const halfWidth = width * 0.5;

    const vertices: { x: number; y: number }[] = [];
    const textures: { x: number; y: number }[] = [];
    const indices: number[] = [];
    let vertBase = 0;

    for (let r = 0; r < strips; r++) {
      const sy0 = r * stepY + 1.0;
      const sy1 = (r + 1) * stepY + 1.0;
      const dist0 = (MODE7_CONFIG.cameraHeight * MODE7_CONFIG.focalLength) / sy0;
      const dist1 = (MODE7_CONFIG.cameraHeight * MODE7_CONFIG.focalLength) / sy1;

      const scale0 = dist0 / MODE7_CONFIG.focalLength;
      const scale1 = dist1 / MODE7_CONFIG.focalLength;

      const leftOff0 = -halfWidth * scale0;
      const rightOff0 = halfWidth * scale0;
      const tlX = (camX + dist0 * cosA - leftOff0 * sinA) * worldToTex;
      const tlY = (camY + dist0 * sinA + leftOff0 * cosA) * worldToTex;
      const trX = (camX + dist0 * cosA - rightOff0 * sinA) * worldToTex;
      const trY = (camY + dist0 * sinA + rightOff0 * cosA) * worldToTex;

      const leftOff1 = -halfWidth * scale1;
      const rightOff1 = halfWidth * scale1;
      const blX = (camX + dist1 * cosA - leftOff1 * sinA) * worldToTex;
      const blY = (camY + dist1 * sinA + leftOff1 * cosA) * worldToTex;
      const brX = (camX + dist1 * cosA - rightOff1 * sinA) * worldToTex;
      const brY = (camY + dist1 * sinA + rightOff1 * cosA) * worldToTex;

      const y0 = horizonY + sy0;
      const y1 = horizonY + sy1;

      vertices.push(
        { x: 0, y: y0 },
        { x: width, y: y0 },
        { x: width, y: y1 },
        { x: 0, y: y1 }
      );
      textures.push(
        { x: tlX, y: tlY },
        { x: trX, y: trY },
        { x: brX, y: brY },
        { x: blX, y: blY }
      );
      indices.push(
        vertBase,
        vertBase + 1,
        vertBase + 2,
        vertBase,
        vertBase + 2,
        vertBase + 3
      );
      vertBase += 4;
    }

    return { vertices, textures, indices };
  }, [width, groundHeight, horizonY, playerX, playerY, playerAngle, worldToTex]);

  // Project & Z-sort all 2.5D props, pedestrians, and AI vehicles
  const sortedItems = (() => {
    const camX = playerX - Math.cos(playerAngle) * MODE7_CONFIG.camFollowDist;
    const camY = playerY - Math.sin(playerAngle) * MODE7_CONFIG.camFollowDist;
    const cosA = Math.cos(playerAngle);
    const sinA = Math.sin(playerAngle);
    const list: RenderableItem[] = [];

    for (let i = 0; i < worldProps.length; i++) {
      const prop = worldProps[i];
      const dx = prop.worldX - camX;
      const dy = prop.worldY - camY;
      const forwardDist = dx * cosA + dy * sinA;
      const lateralDist = -dx * sinA + dy * cosA;
      if (forwardDist > 20 && forwardDist < 2800) {
        const sy = (MODE7_CONFIG.cameraHeight * MODE7_CONFIG.focalLength) / forwardDist;
        const screenY = horizonY + sy;
        const screenX = width * 0.5 + (lateralDist * MODE7_CONFIG.focalLength) / forwardDist;
        const scale = MODE7_CONFIG.focalLength / forwardDist;
        const drawW = prop.worldWidth * scale;
        if (screenX + drawW > -150 && screenX - drawW < width + 150) {
          list.push({
            dist: forwardDist,
            x: screenX,
            y: screenY,
            scale,
            kind: 'prop',
            data: prop,
            key: `prop-${i}`,
          });
        }
      }
    }

    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      const dx = npc.worldX - camX;
      const dy = npc.worldY - camY;
      const forwardDist = dx * cosA + dy * sinA;
      const lateralDist = -dx * sinA + dy * cosA;
      if (forwardDist > 15 && forwardDist < 2200) {
        const sy = (MODE7_CONFIG.cameraHeight * MODE7_CONFIG.focalLength) / forwardDist;
        const screenY = horizonY + sy;
        const screenX = width * 0.5 + (lateralDist * MODE7_CONFIG.focalLength) / forwardDist;
        const scale = MODE7_CONFIG.focalLength / forwardDist;
        if (screenX > -80 && screenX < width + 80) {
          list.push({
            dist: forwardDist,
            x: screenX,
            y: screenY,
            scale,
            kind: 'npc',
            data: npc,
            key: `npc-${i}`,
          });
        }
      }
    }

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const dx = v.worldX - camX;
      const dy = v.worldY - camY;
      const forwardDist = dx * cosA + dy * sinA;
      const lateralDist = -dx * sinA + dy * cosA;
      if (forwardDist > 18 && forwardDist < 2400) {
        const sy = (MODE7_CONFIG.cameraHeight * MODE7_CONFIG.focalLength) / forwardDist;
        const screenY = horizonY + sy;
        const screenX = width * 0.5 + (lateralDist * MODE7_CONFIG.focalLength) / forwardDist;
        const scale = MODE7_CONFIG.focalLength / forwardDist;
        if (screenX > -120 && screenX < width + 120) {
          list.push({
            dist: forwardDist,
            x: screenX,
            y: screenY,
            scale,
            kind: 'car',
            data: v,
            key: `car-${i}`,
          });
        }
      }
    }

    list.sort((a, b) => b.dist - a.dist);
    return list;
  })();


  // Responsive behind-the-car dimensions & lean (scales cleanly across mobile & desktop)
  const centerX = width * 0.5;
  const carScale = Math.max(0.65, Math.min(1.25, Math.min(width / 960, height / 540)));
  const drawW = 240 * carScale;
  const drawH = 150 * carScale;
  const baseY = height - Math.max(16, 22 * carScale);


  const steerLean =
    ((isTurningRight ? 1 : 0) - (isTurningLeft ? 1 : 0)) * speedRatio * 0.045;
  const bumpY =
    isOffRoad && speedRatio > 0.02
      ? Math.sin(playerX * 0.25 + playerY * 0.25) * 2.5
      : 0;

  // Minimap top-right placement
  const hudScale = Math.max(0.62, Math.min(1.0, width / 1100.0));
  const mapDim = 150 * hudScale;
  const margin = 16 * hudScale;
  const mapLeft = width - mapDim - margin;
  const mapTop = margin;
  const localPx = (playerX / (mapCols * tileSize)) * 150;
  const localPy = (playerY / (mapRows * tileSize)) * 150;

  return (
    <View style={[styles.wrap, { width, height }]}>
      <Canvas style={{ width, height }}>
        {/* Sky */}
        <Rect x={0} y={0} width={width} height={horizonY} color="#65B8FF" />

        {/* Base grass under horizon */}
        <Rect
          x={0}
          y={horizonY}
          width={width}
          height={groundHeight}
          color="#2DAA2D"
        />

        {/* Textured Mode 7 Ground */}
        <Group>
          <ImageShader
            image={bakedAssets.worldTexture}
            fit="none"
            tx="clamp"
            ty="clamp"
          />
          <Vertices
            vertices={mode7Vertices.vertices}
            textures={mode7Vertices.textures}
            indices={mode7Vertices.indices}
          />
        </Group>

        {/* Sorted 2.5D Props, Pedestrians & Traffic */}
        {sortedItems.map((item) => {
          if (item.kind === 'npc') {
            const npc = item.data;
            const frame = Math.floor(npc.animTimer) % 2;
            const sprite = bakedAssets.npcFrames[npc.outfitIndex]?.[frame];
            if (!sprite) return null;
            const dw = 40 * item.scale;
            const dh = 68 * item.scale;
            return (
              <Group key={item.key}>
                <Oval
                  x={item.x - dw * 0.375}
                  y={item.y - Math.max(1, dh * 0.05)}
                  width={dw * 0.75}
                  height={Math.max(2, dh * 0.1)}
                  color="rgba(0,0,0,0.35)"
                />
                <Group
                  transform={[
                    { translateX: item.x - dw * 0.5 },
                    { translateY: item.y - dh },
                    { scaleX: dw / 64 },
                    { scaleY: dh / 110 },
                  ]}
                >
                  <Picture picture={sprite} />
                </Group>
              </Group>
            );
          }

          if (item.kind === 'car') {
            const v = item.data;
            let relAngle = (v.angle - playerAngle) % (2 * Math.PI);
            if (relAngle > Math.PI) relAngle -= 2 * Math.PI;
            if (relAngle < -Math.PI) relAngle += 2 * Math.PI;
            const isSideView = Math.abs(relAngle) > 0.65 && Math.abs(relAngle) < 2.45;
            const isFacingPlayer = Math.abs(relAngle) >= 2.45;
            const view = isSideView ? 'side' : isFacingPlayer ? 'front' : 'rear';
            const sprite =
              bakedAssets.trafficSprites[`${v.colorIndex}-${v.bodyType}-${view}`];
            if (!sprite) return null;
            const rawW = isSideView
              ? v.bodyType === 'jeepney'
                ? 170
                : 140
              : v.bodyType === 'jeepney'
                ? 104
                : 96;
            const rawH = v.bodyType === 'jeepney' ? 92 : 76;
            const baseW = isSideView
              ? v.bodyType === 'jeepney'
                ? 150
                : 122
              : v.bodyType === 'jeepney'
                ? 88
                : 80;
            const baseH = v.bodyType === 'jeepney' ? 78 : 64;
            const dw = Math.max(16, baseW * item.scale);
            const dh = Math.max(12, baseH * item.scale);

            return (
              <Group key={item.key}>
                <Oval
                  x={item.x - dw * 0.525}
                  y={item.y - Math.max(1.5, 6 * item.scale)}
                  width={dw * 1.05}
                  height={Math.max(3, 12 * item.scale)}
                  color="rgba(0,0,0,0.35)"
                />
                <Group
                  transform={
                    isSideView && relAngle > 0
                      ? [
                        { translateX: item.x + dw * 0.5 },
                        { translateY: item.y - dh },
                        { scaleX: -(dw / rawW) },
                        { scaleY: dh / rawH },
                      ]
                      : [
                        { translateX: item.x - dw * 0.5 },
                        { translateY: item.y - dh },
                        { scaleX: dw / rawW },
                        { scaleY: dh / rawH },
                      ]
                  }
                >
                  <Picture picture={sprite} />
                </Group>
                {view === 'rear' && v.speed < 15 && (
                  <>
                    <Circle
                      cx={item.x - dw * 0.28}
                      cy={item.y - dh * 0.34}
                      r={Math.max(2, 5 * item.scale)}
                      color="rgba(255,23,68,0.85)"
                    />
                    <Circle
                      cx={item.x + dw * 0.28}
                      cy={item.y - dh * 0.34}
                      r={Math.max(2, 5 * item.scale)}
                      color="rgba(255,23,68,0.85)"
                    />
                  </>
                )}
              </Group>
            );
          }

          const prop = item.data;
          const facingPlayer = isSignPointingAtPlayer({
            signX: prop.worldX,
            signY: prop.worldY,
            facingAngle: prop.facingAngle ?? Math.PI / 2,
            playerX,
            playerY,
          });
          if (prop.kind === PropKind.trafficLight) {
            const lightFacingPlayer = isTrafficLightPointingAtPlayer({
              lightX: prop.worldX,
              lightY: prop.worldY,
              facingAngle: prop.facingAngle ?? Math.PI / 2,
              playerX,
              playerY,
              playerAngle,
            });
            return (
              <TrafficLightSkia
                key={item.key}
                x={item.x}
                baseY={item.y}
                scale={item.scale}
                activeColor={getActiveSignal(signalTimer, prop.isHorizontalRoad ?? true)}
                isFacingPlayer={lightFacingPlayer}
              />
            );
          }
   
          if (prop.kind === PropKind.stopSign) {
            return (
              <StopSignSkia
                key={item.key}
                x={item.x}
                baseY={item.y}
                scale={item.scale}
                isFacingPlayer={facingPlayer}
              />
            );
          }

          if (prop.kind === PropKind.speedLimitSign) {
            return (
              <SpeedLimitSignSkia
                key={item.key}
                x={item.x}
                baseY={item.y}
                scale={item.scale}
                limitKmh={prop.speedLimit ?? 40}
                isFacingPlayer={facingPlayer}
              />
            );
          }
          if (prop.kind === PropKind.oneWaySign) {
            return (
              <OneWaySignSkia
                key={item.key}
                x={item.x}
                baseY={item.y}
                scale={item.scale}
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
                x={item.x}
                baseY={item.y}
                scale={item.scale}
                kind={
                  prop.kind === PropKind.schoolZoneSign
                    ? 'school'
                    : prop.kind === PropKind.noUTurnSign
                    ? 'noUTurn'
                    : 'pedestrian'
                }
                isFacingPlayer={facingPlayer}
              />
            );
          }
          const sprite = bakedAssets.propPictures[prop.kind];
          if (!sprite) return null;
          const dw = prop.worldWidth * item.scale;
          const dh = prop.worldHeight * item.scale;

          return (
            <Group key={item.key}>
              <Oval
                x={item.x - dw * 0.45}
                y={item.y - Math.max(1.5, dh * 0.04)}
                width={dw * 0.9}
                height={Math.max(3, dh * 0.08)}
                color="rgba(0,0,0,0.25)"
              />
              <Group
                transform={[
                  { translateX: item.x - dw * 0.5 },
                  { translateY: item.y - dh },
                  { scale: item.scale },
                ]}
              >
                <Picture picture={sprite} />
              </Group>
            </Group>
          );
        })}
        {/* Behind-the-car Player Vehicle */}
        <Oval
          x={centerX - drawW * 0.48}
          y={baseY - 10}
          width={drawW * 0.96}
          height={24}
          color="rgba(0,0,0,0.42)"
        />
        <Group
          transform={[
            { translateX: centerX },
            { translateY: baseY + bumpY },
            { rotate: steerLean },
          ]}
        >
          {bakedAssets.playerCarPicture && (
            <Group
              transform={[
                { translateX: -drawW * 0.5 },
                { translateY: -drawH },
                { scaleX: drawW / 240 },
                { scaleY: drawH / 150 },
              ]}
            >
              <Picture picture={bakedAssets.playerCarPicture} />
            </Group>
          )}
          <RoundedRect
            x={-drawW * 0.5 + 28 * (drawW / 240)}
            y={-drawH + 76 * (drawH / 150)}
            width={38 * (drawW / 240)}
            height={14 * (drawH / 150)}
            r={3}
            color={isBraking ? '#FF1744' : 'rgba(213,0,0,0.85)'}
          />
          <RoundedRect
            x={drawW * 0.5 - 66 * (drawW / 240)}
            y={-drawH + 76 * (drawH / 150)}
            width={38 * (drawW / 240)}
            height={14 * (drawH / 150)}
            r={3}
            color={isBraking ? '#FF1744' : 'rgba(213,0,0,0.85)'}
          />
          {gear === 0 && (
            <>
              <Rect
                x={-drawW * 0.5 + 54 * (drawW / 240)}
                y={-drawH + 79 * (drawH / 150)}
                width={10 * (drawW / 240)}
                height={8 * (drawH / 150)}
                color="#FFFDE7"
              />
              <Rect
                x={drawW * 0.5 - 64 * (drawW / 240)}
                y={-drawH + 79 * (drawH / 150)}
                width={10 * (drawW / 240)}
                height={8 * (drawH / 150)}
                color="#FFFDE7"
              />
            </>
          )}
        </Group>

        {/* Top-Right Minimap */}
        <RoundedRect
          x={mapLeft - 4}
          y={mapTop - 4}
          width={mapDim + 8}
          height={mapDim + 8}
          r={10}
          color="rgba(0,0,0,0.7)"
        />
        <Group transform={[{ translateX: mapLeft }, { translateY: mapTop }, { scale: hudScale }]}>
          {bakedAssets.miniMapPicture && (
            <Picture picture={bakedAssets.miniMapPicture} />
          )}
          <Circle cx={localPx} cy={localPy} r={4} color="#FF1744" />
          <Line
            p1={vec(localPx, localPy)}
            p2={vec(
              localPx + Math.cos(playerAngle) * 9,
              localPy + Math.sin(playerAngle) * 9
            )}
            color="#FFFF00"
            strokeWidth={2}
          />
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