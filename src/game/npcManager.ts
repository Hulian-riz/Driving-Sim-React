import { TileType } from './mode7Engine';
import { getActiveSignal } from './trafficLight';

export interface PedestrianNpc {
  worldX: number;
  worldY: number;
  angle: number;
  walkSpeed: number;
  animTimer: number;
  outfitIndex: number;
}

export class NpcManager {
  readonly npcs: PedestrianNpc[] = [];

  spawnOnSidewalks(params: {
    worldGrid: TileType[][];
    mapRows: number;
    mapCols: number;
    tileSize: number;
    count: number;
  }): void {
    const { worldGrid, mapRows, mapCols, tileSize, count } = params;
    this.npcs.length = 0;

    const sidewalkTiles: { c: number; r: number }[] = [];
    for (let r = 2; r < mapRows - 2; r++) {
      for (let c = 2; c < mapCols - 2; c++) {
        if (worldGrid[r][c] === TileType.sidewalk) {
          sidewalkTiles.push({ c, r });
        }
      }
    }
    if (sidewalkTiles.length === 0) return;

    const cardinalAngles = [0.0, Math.PI / 2, Math.PI, -Math.PI / 2];
    for (let i = 0; i < count; i++) {
      const tile = sidewalkTiles[Math.floor(Math.random() * sidewalkTiles.length)];
      this.npcs.push({
        worldX: tile.c * tileSize + tileSize * 0.5,
        worldY: tile.r * tileSize + tileSize * 0.5,
        angle: cardinalAngles[Math.floor(Math.random() * cardinalAngles.length)],
        walkSpeed: 36.0 + Math.random() * 18.0,
        animTimer: Math.random() * 2.0,
        outfitIndex: Math.floor(Math.random() * 4),
      });
    }
  }

  update(
    dt: number,
    params: {
      getTileAtWorld: (wx: number, wy: number) => TileType;
      signalTimer: number;
      vehicles?: { worldX: number; worldY: number; speed: number }[];
      playerX?: number;
      playerY?: number;
    }
  ): void {
    const {
      getTileAtWorld,
      signalTimer,
      vehicles = [],
      playerX = -9999,
      playerY = -9999,
    } = params;

    for (const npc of this.npcs) {
      const lookAheadX = npc.worldX + Math.cos(npc.angle) * 28.0;
      const lookAheadY = npc.worldY + Math.sin(npc.angle) * 28.0;
      const currentTile = getTileAtWorld(npc.worldX, npc.worldY);
      const nextTile = getTileAtWorld(lookAheadX, lookAheadY);

      const nextIsCrosswalk =
        nextTile === TileType.crosswalkH || nextTile === TileType.crosswalkV;
      const currentIsCrosswalk =
        currentTile === TileType.crosswalkH ||
        currentTile === TileType.crosswalkV;
      const nextIsWalkable =
        nextTile === TileType.sidewalk || nextIsCrosswalk;

      // Walking North/South crosses a Horizontal road; walking East/West crosses a Vertical road
      const crossingHorizontalRoad =
        Math.abs(Math.sin(npc.angle)) > Math.abs(Math.cos(npc.angle));
      const roadSignal = getActiveSignal(signalTimer, crossingHorizontalRoad);

      // Check if red phase is about to expire within 1.5s so pedestrians don't start crossing late
      const redEndingSoon =
        getActiveSignal(signalTimer + 1.5, crossingHorizontalRoad) !== 'red';
   

      // Wait on the sidewalk until the road they are about to cross has a steady RED light
      if (!currentIsCrosswalk && nextIsCrosswalk) {
        if (roadSignal !== 'red' || redEndingSoon) {
          continue;
        }
        // Also check if a moving vehicle is already right on top of the crosswalk
        const carTooClose =
          Math.hypot(playerX - lookAheadX, playerY - lookAheadY) < 115 ||
          vehicles.some(
            (v) =>
              v.speed > 25 &&
              Math.hypot(v.worldX - lookAheadX, v.worldY - lookAheadY) < 115
          );
        if (carTooClose) {
          continue;
        }
      }

      if (!nextIsWalkable || (!currentIsCrosswalk && Math.random() < 0.004)) {
        const candidates = [
          npc.angle + Math.PI / 2,
          npc.angle - Math.PI / 2,
          npc.angle + Math.PI,
        ];
        for (let i = candidates.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }

        let turned = false;
        for (const candAngle of candidates) {
          const testX = npc.worldX + Math.cos(candAngle) * 28.0;
          const testY = npc.worldY + Math.sin(candAngle) * 28.0;
          const t = getTileAtWorld(testX, testY);
          if (
            t === TileType.sidewalk ||
            t === TileType.crosswalkH ||
            t === TileType.crosswalkV
          ) {
            npc.angle = candAngle;
            turned = true;
            break;
          }
        }
        if (!turned) {
          npc.angle += Math.PI;
        }
      } else {
        // Hurry across if already mid-crosswalk when the light turns green
        const speedMult =
          currentIsCrosswalk && roadSignal !== 'red' ? 1.55 : 1.0;
        npc.worldX += Math.cos(npc.angle) * npc.walkSpeed * speedMult * dt;
        npc.worldY += Math.sin(npc.angle) * npc.walkSpeed * speedMult * dt;
        npc.animTimer += dt * 6.0 * speedMult;
      }
    }
  }
}
