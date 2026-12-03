import { Asset } from 'expo-asset';
import {
  mapLocalTileGidToType,
  PropKind,
  RoadMarkingZone,
  TileType,
  WorldProp,
} from '../../game/mode7Engine';
import { RectBox } from '../../game/scenarioManager';

export interface LoadedCityMap {
  mapCols: number;
  mapRows: number;
  tileSize: number;
  worldGrid: TileType[][];
  worldProps: WorldProp[];
  scenarioZones: Record<string, RectBox>;
  roadZones: RoadMarkingZone[];
}

const FLIP_MASK = 0x1fffffff;
const ROTATE_90_FLAG = 0x20000000;

function getAttr(tag: string, name: string): string | null {
  const regex = new RegExp(`\\b${name}=["']([^"']*)["']`, 'i');
  const match = tag.match(regex);
  return match ? match[1] : null;
}

function parseTiledFacingAngle(rawType: string, rotationDeg: number): number {
  if (rotationDeg !== 0) {
    return (rotationDeg * Math.PI) / 180.0;
  }
  if (rawType.endsWith('_n')) return -Math.PI / 2;
  if (rawType.endsWith('_s')) return Math.PI / 2;
  if (rawType.endsWith('_w')) return Math.PI;
  if (rawType.endsWith('_e')) return 0.0;
  return Math.PI / 2;
}

export function parseCityMapXml(xmlText: string): LoadedCityMap {
  const mapTagMatch = xmlText.match(/<map\b[^>]*>/i);
  const mapTag = mapTagMatch ? mapTagMatch[0] : '';

  const mapCols = Number(getAttr(mapTag, 'width') ?? 120);
  const mapRows = Number(getAttr(mapTag, 'height') ?? 120);
  const tileSize = Number(getAttr(mapTag, 'tilewidth') ?? 64);

  const worldGrid: TileType[][] = Array.from({ length: mapRows }, () =>
    Array.from({ length: mapCols }, () => TileType.grass)
  );

  // Collect tileset firstgids in descending order
  const firstGids: number[] = [];
  const tilesetRegex = /<tileset\b[^>]*>/gi;
  let tsMatch: RegExpExecArray | null;
  while ((tsMatch = tilesetRegex.exec(xmlText)) !== null) {
    const fg = Number(getAttr(tsMatch[0], 'firstgid') ?? 1);
    if (!Number.isNaN(fg)) firstGids.push(fg);
  }
  firstGids.sort((a, b) => b - a);

  // Extract CSV tile layer data
  const dataMatch = xmlText.match(/<data\b[^>]*>([\s\S]*?)<\/data>/i);
  const csvText = dataMatch ? dataMatch[1].trim() : '';
  const gids = csvText
    ? csvText.split(',').map((s) => Number(s.trim()) || 0)
    : [];

  for (let r = 0; r < mapRows; r++) {
    for (let c = 0; c < mapCols; c++) {
      const idx = r * mapCols + c;
      if (idx >= gids.length) continue;

      const fullGid = gids[idx];
      const isRotated90 = (fullGid & ROTATE_90_FLAG) !== 0;
      const rawGid = fullGid & FLIP_MASK;

      let localTileId = rawGid;
      for (const fg of firstGids) {
        if (rawGid >= fg) {
          localTileId = rawGid - fg + 1;
          break;
        }
      }

      let type = mapLocalTileGidToType(localTileId);
      if (isRotated90) {
        if (type === TileType.crosswalkV) type = TileType.crosswalkH;
        if (type === TileType.centerLineV) type = TileType.centerLineH;
        if (type === TileType.laneLineV) type = TileType.laneLineH;
      }
      worldGrid[r][c] = type;
    }
  }

  const worldProps: WorldProp[] = [];
  const scenarioZones: Record<string, RectBox> = {};
  const roadZones: RoadMarkingZone[] = [];

  // Parse all <object ...> tags (both self-closing and block elements)
  const objectRegex = /<object\b([^>]*?)(?:\/>|>([\s\S]*?)<\/object>)/gi;
  let objMatch: RegExpExecArray | null;

  while ((objMatch = objectRegex.exec(xmlText)) !== null) {
    const attrStr = objMatch[1] ?? '';
    const innerXml = objMatch[2] ?? '';

    const rawType = (
      getAttr(attrStr, 'type') ??
      getAttr(attrStr, 'name') ??
      ''
    ).toLowerCase();

    const ox = Number(getAttr(attrStr, 'x') ?? 0);
    const oy = Number(getAttr(attrStr, 'y') ?? 0);
    const ow = Number(getAttr(attrStr, 'width') ?? 0);
    const oh = Number(getAttr(attrStr, 'height') ?? 0);
    const rotDeg = Number(getAttr(attrStr, 'rotation') ?? 0);

    const centerX = ox + ow * 0.5;
    const centerY = oy + oh * 0.5;

    if (rawType.includes('house')) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.house,
        worldWidth: 260,
        worldHeight: 220,
      });
    } else if (rawType.includes('shop') || rawType.includes('store')) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.shop,
        worldWidth: 300,
        worldHeight: 210,
      });
    } else if (rawType.includes('hospital')) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.hospital,
        worldWidth: 580,
        worldHeight: 340,
      });
    } else if (
      rawType.includes('school_small') ||
      rawType.includes('small_school')
    ) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.schoolSmall,
        worldWidth: 280,
        worldHeight: 210,
      });
    } else if (rawType.includes('big_school')) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.school,
        worldWidth: 340,
        worldHeight: 390,
      });
    } else if (rawType.includes('hotel')) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.hotel,
        worldWidth: 360,
        worldHeight: 520,
      });
    } else if (
      rawType.includes('apartment') ||
      rawType.includes('building')
    ) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.apartment,
        worldWidth: 320,
        worldHeight: 380,
      });
    } else if (rawType.includes('tree')) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.tree,
        worldWidth: 140,
        worldHeight: 180,
      });
    } else if (rawType.startsWith('traffic_light')) {
      const angle = parseTiledFacingAngle(rawType, rotDeg);
      const isHorizontal = Math.abs(Math.cos(angle)) > Math.abs(Math.sin(angle));
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.trafficLight,
        worldWidth: 24,
        worldHeight: 155,
        isHorizontalRoad: isHorizontal,
        facingAngle: angle,
      });
    } else if (rawType.startsWith('stop_sign')) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.stopSign,
        worldWidth: 44,
        worldHeight: 135,
        facingAngle: parseTiledFacingAngle(rawType, rotDeg),
      });
    } else if (rawType.startsWith('speed_limit')) {
      const match = rawType.match(/(\d+)/);
      const parsedLimit = match ? Number(match[1]) : 40;
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.speedLimitSign,
        worldWidth: 42,
        worldHeight: 135,
        facingAngle: parseTiledFacingAngle(rawType, rotDeg),
        speedLimit: parsedLimit,
      });
    } else if (rawType.startsWith('one_way')) {
      const pointsRight = !rawType.includes('left');
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.oneWaySign,
        worldWidth: 52,
        worldHeight: 135,
        facingAngle: parseTiledFacingAngle(rawType, rotDeg),
        oneWayRight: pointsRight,
      });
    } else if (rawType.startsWith('no_u_turn')) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.noUTurnSign,
        worldWidth: 42,
        worldHeight: 135,
        facingAngle: parseTiledFacingAngle(rawType, rotDeg),
      });
    } else if (rawType.startsWith('school_zone')) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.schoolZoneSign,
        worldWidth: 46,
        worldHeight: 135,
        facingAngle: parseTiledFacingAngle(rawType, rotDeg),
      });
    } else if (
      rawType.startsWith('pedestrian_crossing') ||
      rawType.startsWith('ped_crossing')
    ) {
      worldProps.push({
        worldX: centerX,
        worldY: centerY,
        kind: PropKind.pedestrianCrossingSign,
        worldWidth: 46,
        worldHeight: 135,
        facingAngle: parseTiledFacingAngle(rawType, rotDeg),
      });
    } else if (rawType.startsWith('zone')) {
      const normalizedZone = rawType.replace('rotounda', 'rotunda');
      const polyMatch = innerXml.match(/<polygon\b[^>]*points=["']([^"']+)["']/i);
      if (polyMatch) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const pair of polyMatch[1].trim().split(/\s+/)) {
          const [pxStr, pyStr] = pair.split(',');
          const px = ox + (Number(pxStr) || 0);
          const py = oy + (Number(pyStr) || 0);
          if (px < minX) minX = px;
          if (py < minY) minY = py;
          if (px > maxX) maxX = px;
          if (py > maxY) maxY = py;
        }
        if (Number.isFinite(minX) && Number.isFinite(minY)) {
          scenarioZones[normalizedZone] = {
            x: minX,
            y: minY,
            width: maxX - minX,
            height: maxY - minY,
          };
        }
      } else {
        scenarioZones[normalizedZone] = { x: ox, y: oy, width: ow, height: oh };
      }
    } else if (
      rawType.startsWith('yellow_') ||
      rawType.startsWith('two_way_') ||
      rawType.startsWith('white_')
    ) {
      const isHorizontal =
        rawType.includes('_h') || (!rawType.includes('_v') && ow >= oh);
      const isTwoWay =
        rawType.startsWith('yellow_') || rawType.startsWith('two_way_');
      const isBroken = rawType.includes('broken');
      const isDoubleSolid = rawType.includes('double');

      let oneWayAngle: number | undefined;
      if (!isTwoWay) {
        if (rawType.endsWith('_e')) oneWayAngle = 0.0;
        if (rawType.endsWith('_w')) oneWayAngle = Math.PI;
        if (rawType.endsWith('_s')) oneWayAngle = Math.PI / 2;
        if (rawType.endsWith('_n')) oneWayAngle = -Math.PI / 2;
      }
      roadZones.push({
        bounds: { x: ox, y: oy, width: ow, height: oh },
        isHorizontal,
        isTwoWay,
        allowLaneChange: isBroken,
        allowOvertake: isTwoWay && isBroken && !isDoubleSolid,
        oneWayAngle,
      });
    }
  }
  return {
    mapCols,
    mapRows,
    tileSize,
    worldGrid,
    worldProps,
    scenarioZones,
    roadZones,
  };
}
let cachedMap: LoadedCityMap | null = null;
export async function loadCityMapFromAssets(): Promise<LoadedCityMap> {
  if (cachedMap) return cachedMap;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const asset = Asset.fromModule(require('../../../assets/city_map.tmx'));
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  const response = await fetch(uri);
  const xmlText = await response.text();
  cachedMap = parseCityMapXml(xmlText);
  return cachedMap;
}