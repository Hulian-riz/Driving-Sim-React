export interface RoadSegment {
  length: number;
  curve: number;
  speedLimit?: number;
  label: string;
}

interface TiledProperty {
  name: string;
  value: string | number | boolean;
}

interface TiledObject {
  name?: string;
  type?: string;
  x?: number;
  y?: number;
  properties?: TiledProperty[];
}

interface TiledLayer {
  name?: string;
  type: string;
  data?: number[];
  objects?: TiledObject[];
  properties?: TiledProperty[];
}

export interface TiledMapJson {
  width?: number;
  height?: number;
  layers?: TiledLayer[];
}

function getProp(props: TiledProperty[] | undefined, key: string): string | number | boolean | undefined {
  return props?.find((p) => p.name === key)?.value;
}

/**
 * Converts a Tiled JSON map into road segments for the pseudo-3D canvas.
 * Supports either an Object Layer ("TrackSegments" / "Road") or a Tile Layer ("RoadTiles").
 */
export function parseTiledMapToSegments(
  tiledJson: TiledMapJson | null | undefined,
  fallbackSegments: RoadSegment[]
): RoadSegment[] {
  if (!tiledJson?.layers?.length) return fallbackSegments;

  // 1. Check Object Layers first (great for placing curves, speed zones & LTO checkpoints)
  const objectLayers = tiledJson.layers.filter((l) => l.type === 'objectgroup' && l.objects?.length);
  for (const layer of objectLayers) {
    const parsed: RoadSegment[] = [];
    for (const obj of layer.objects ?? []) {
      const curveVal = Number(getProp(obj.properties, 'curve') ?? 0);
      const lengthVal = Number(getProp(obj.properties, 'length') ?? 24);
      const speedVal = getProp(obj.properties, 'speedLimit');
      const labelVal =
        String(getProp(obj.properties, 'label') ?? obj.name ?? obj.type ?? 'ROAD SECTION');

      parsed.push({
        length: Number.isFinite(lengthVal) && lengthVal > 0 ? lengthVal : 24,
        curve: Number.isFinite(curveVal) ? curveVal : 0,
        speedLimit: speedVal !== undefined ? Number(speedVal) : undefined,
        label: labelVal.toUpperCase(),
      });
    }
    if (parsed.length > 0) return parsed;
  }

  // 2. Otherwise read a Tile Layer (maps tile IDs/properties along the road)
  const tileLayer = tiledJson.layers.find((l) => l.type === 'tilelayer' && Array.isArray(l.data));
  if (tileLayer?.data?.length) {
    const parsed: RoadSegment[] = [];
    for (const gid of tileLayer.data) {
      if (!gid) continue;
      // Customize these tile IDs to match your Tiled tileset:
      // e.g. gid 1 = straight, gid 2 = left curve, gid 3 = right curve
      let curve = 0;
      let label = 'TILED ROAD SEGMENT';
      if (gid === 2) {
        curve = -0.85;
        label = 'LEFT CURVE (TILED)';
      } else if (gid === 3) {
        curve = 0.85;
        label = 'RIGHT CURVE (TILED)';
      }

      // Merge consecutive identical segments so long roads stay smooth
      const prev = parsed[parsed.length - 1];
      if (prev && prev.curve === curve && prev.label === label) {
        prev.length += 6;
      } else {
        parsed.push({ length: 6, curve, label });
      }
    }
    if (parsed.length > 0) return parsed;
  }

  return fallbackSegments;
}