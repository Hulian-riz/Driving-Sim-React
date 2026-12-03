export enum TileType {
  grass = 'grass',
  asphalt = 'asphalt',
  centerLineH = 'centerLineH',
  centerLineV = 'centerLineV',
  laneLineH = 'laneLineH',
  laneLineV = 'laneLineV',
  intersection = 'intersection',
  crosswalkH = 'crosswalkH',
  crosswalkV = 'crosswalkV',
  sidewalk = 'sidewalk',
}

export enum PropKind {
  trafficLight = 'trafficLight',
  stopSign = 'stopSign',
  speedLimitSign = 'speedLimitSign',
  oneWaySign = 'oneWaySign',
  noUTurnSign = 'noUTurnSign',
  schoolZoneSign = 'schoolZoneSign',
  pedestrianCrossingSign = 'pedestrianCrossingSign',
  house = 'house',
  shop = 'shop',
  apartment = 'apartment',
  hospital = 'hospital',
  school = 'school',
  schoolSmall = 'schoolSmall',
  hotel = 'hotel',
  tree = 'tree',
}

export interface WorldProp {
  worldX: number;
  worldY: number;
  kind: PropKind;
  worldWidth: number;
  worldHeight: number;
  isHorizontalRoad?: boolean;
  facingAngle?: number;
  speedLimit?: number;
  oneWayRight?: boolean;
}

export interface RoadMarkingZone {
  bounds: { x: number; y: number; width: number; height: number };
  isHorizontal: boolean;
  isTwoWay: boolean;
  allowLaneChange: boolean;
  allowOvertake: boolean;
  oneWayAngle?: number;
}

export const MODE7_CONFIG = {
  horizonRatio: 0.44,
  cameraHeight: 118.0,
  focalLength: 290.0,
  camFollowDist: 36.0,
  tileSize: 64.0,
  defaultMapCols: 120,
  defaultMapRows: 120,
};

export function mapLocalTileGidToType(localId: number): TileType {
  switch (localId) {
    case 1:
      return TileType.grass;
    case 2:
    case 5:
      return TileType.asphalt;
    case 3:
      return TileType.centerLineV;
    case 4:
      return TileType.centerLineH;
    case 6:
      return TileType.crosswalkV;
    case 7:
      return TileType.sidewalk;
    case 8:
    case 9:
      return TileType.laneLineV;
    case 10:
    case 11:
      return TileType.laneLineH;
    default:
      return TileType.grass;
  }
}

export function getTileColor(tile: TileType, r: number, c: number): string {
  const alt = ((c + r) & 1) === 0;
  switch (tile) {
    case TileType.grass:
      return alt ? '#32CD32' : '#2DAA2D';
    case TileType.sidewalk:
      return alt ? '#D8D8D8' : '#C8C8C8';
    case TileType.asphalt:
    case TileType.intersection:
      return alt ? '#565656' : '#5C5C5C';
    case TileType.centerLineH:
    case TileType.centerLineV:
      return '#EAB308';
    case TileType.crosswalkH:
    case TileType.crosswalkV:
      return '#F8FAFC';
    case TileType.laneLineH:
    case TileType.laneLineV:
      return '#CBD5E1';
    default:
      return '#2DAA2D';
  }
}

export function isDrivableRoadTile(t: TileType): boolean {
  return (
    t === TileType.asphalt ||
    t === TileType.centerLineH ||
    t === TileType.centerLineV ||
    t === TileType.laneLineH ||
    t === TileType.laneLineV ||
    t === TileType.intersection ||
    t === TileType.crosswalkH ||
    t === TileType.crosswalkV
  );
}

export function findBottomRightRoadSpawn(params: {
  worldGrid: TileType[][];
  mapRows: number;
  mapCols: number;
  tileSize: number;
}): { x: number; y: number; angle: number } {
  const { worldGrid, mapRows, mapCols, tileSize } = params;
  for (let r = mapRows - 1; r >= 0; r--) {
    for (let c = mapCols - 1; c >= 0; c--) {
      if (isDrivableRoadTile(worldGrid[r][c])) {
        const spawnCol = Math.max(0, c - 1);
        const spawnRow = Math.max(0, r - 1);
        const x = spawnCol * tileSize + tileSize * 0.5;
        const y = spawnRow * tileSize + tileSize * 0.5;

        let angle = -Math.PI / 2;
        if (spawnRow - 3 >= 0 && isDrivableRoadTile(worldGrid[spawnRow - 3][spawnCol])) {
          angle = -Math.PI / 2;
        } else if (spawnCol - 3 >= 0 && isDrivableRoadTile(worldGrid[spawnRow][spawnCol - 3])) {
          angle = Math.PI;
        }
        return { x, y, angle };
      }
    }
  }
  return { x: 3560, y: 5568, angle: -Math.PI / 2 };
}

export interface ProjectedScanline {
  key: string;
  sy0: number;
  sy1: number;
  tlX: number;
  tlY: number;
  trX: number;
  trY: number;
  blX: number;
  blY: number;
  brX: number;
  brY: number;
  color: string;
}

export function buildMode7Scanlines(params: {
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  playerAngle: number;
  worldGrid: TileType[][];
  mapRows: number;
  mapCols: number;
  tileSize: number;
  strips?: number;
}): ProjectedScanline[] {
  const {
    width,
    height,
    playerX,
    playerY,
    playerAngle,
    worldGrid,
    mapRows,
    mapCols,
    tileSize,
    strips = 72,
  } = params;

  const horizonY = height * MODE7_CONFIG.horizonRatio;
  const groundHeight = Math.max(1, height - horizonY);
  const camX = playerX - Math.cos(playerAngle) * MODE7_CONFIG.camFollowDist;
  const camY = playerY - Math.sin(playerAngle) * MODE7_CONFIG.camFollowDist;
  const cosA = Math.cos(playerAngle);
  const sinA = Math.sin(playerAngle);
  const halfWidth = width * 0.5;
  const stepY = groundHeight / strips;

  const lines: ProjectedScanline[] = [];

  for (let r = 0; r < strips; r++) {
    const sy0 = r * stepY + 1;
    const sy1 = (r + 1) * stepY + 1;
    const dist0 = (MODE7_CONFIG.cameraHeight * MODE7_CONFIG.focalLength) / sy0;
    const dist1 = (MODE7_CONFIG.cameraHeight * MODE7_CONFIG.focalLength) / sy1;

    const scale0 = dist0 / MODE7_CONFIG.focalLength;
    const scale1 = dist1 / MODE7_CONFIG.focalLength;

    const leftOff0 = -halfWidth * scale0;
    const rightOff0 = halfWidth * scale0;
    const tlX = camX + dist0 * cosA - leftOff0 * sinA;
    const tlY = camY + dist0 * sinA + leftOff0 * cosA;
    const trX = camX + dist0 * cosA - rightOff0 * sinA;
    const trY = camY + dist0 * sinA + rightOff0 * cosA;

    const leftOff1 = -halfWidth * scale1;
    const rightOff1 = halfWidth * scale1;
    const blX = camX + dist1 * cosA - leftOff1 * sinA;
    const blY = camY + dist1 * sinA + leftOff1 * cosA;
    const brX = camX + dist1 * cosA - rightOff1 * sinA;
    const brY = camY + dist1 * sinA + rightOff1 * cosA;

    const midWorldX = (tlX + trX + blX + brX) * 0.25;
    const midWorldY = (tlY + trY + blY + brY) * 0.25;
    const col = Math.floor(midWorldX / tileSize);
    const row = Math.floor(midWorldY / tileSize);

    const tile =
      row >= 0 && row < mapRows && col >= 0 && col < mapCols
        ? worldGrid[row][col]
        : TileType.grass;

    lines.push({
      key: `m7-${r}`,
      sy0: horizonY + sy0,
      sy1: horizonY + sy1,
      tlX,
      tlY,
      trX,
      trY,
      blX,
      blY,
      brX,
      brY,
      color: getTileColor(tile, Math.max(0, row), Math.max(0, col)),
    });
  }

  return lines;
}

export interface ProjectedWorldItem {
  key: string;
  dist: number;
  screenX: number;
  screenY: number;
  scale: number;
  prop: WorldProp;
}

export function projectWorldProps25D(params: {
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  playerAngle: number;
  worldProps: WorldProp[];
}): ProjectedWorldItem[] {
  const { width, height, playerX, playerY, playerAngle, worldProps } = params;
  const horizonY = height * MODE7_CONFIG.horizonRatio;
  const camX = playerX - Math.cos(playerAngle) * MODE7_CONFIG.camFollowDist;
  const camY = playerY - Math.sin(playerAngle) * MODE7_CONFIG.camFollowDist;
  const cosA = Math.cos(playerAngle);
  const sinA = Math.sin(playerAngle);

  const items: ProjectedWorldItem[] = [];

  for (let i = 0; i < worldProps.length; i++) {
    const prop = worldProps[i];
    const dx = prop.worldX - camX;
    const dy = prop.worldY - camY;
    const forwardDist = dx * cosA + dy * sinA;
    const lateralDist = -dx * sinA + dy * cosA;

    if (forwardDist > 20 && forwardDist < 2400) {
      const sy = (MODE7_CONFIG.cameraHeight * MODE7_CONFIG.focalLength) / forwardDist;
      const screenY = horizonY + sy;
      const screenX = width * 0.5 + (lateralDist * MODE7_CONFIG.focalLength) / forwardDist;
      const scale = MODE7_CONFIG.focalLength / forwardDist;
      const drawW = prop.worldWidth * scale;

      if (screenX + drawW > -150 && screenX - drawW < width + 150) {
        items.push({
          key: `prop-${i}-${prop.kind}`,
          dist: forwardDist,
          screenX,
          screenY,
          scale,
          prop,
        });
      }
    }
  }

  items.sort((a, b) => b.dist - a.dist);
  return items;
}