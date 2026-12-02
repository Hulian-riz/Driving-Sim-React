export interface TiledMapObject {
  id: number;
  name: string;
  layer: 'Objects' | 'Triggers';
  x: number;
  y: number;
  width: number;
  height: number;
  points?: { x: number; y: number }[];
}

export interface ParsedTmxMap {
  width: number;
  height: number;
  tileWidth: number;
  tileHeight: number;
  tiles: number[]; // length = width * height, flip flags masked out
  objects: TiledMapObject[];
  triggers: TiledMapObject[];
}

const FLIP_MASK = 0x1fffffff;

export function parseTmxXml(xmlText: string): ParsedTmxMap {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');
  const mapEl = doc.querySelector('map');

  const width = Number(mapEl?.getAttribute('width') ?? 120);
  const height = Number(mapEl?.getAttribute('height') ?? 120);
  const tileWidth = Number(mapEl?.getAttribute('tilewidth') ?? 64);
  const tileHeight = Number(mapEl?.getAttribute('tileheight') ?? 64);

  const dataEl = doc.querySelector('layer > data');
  const csvRaw = (dataEl?.textContent ?? '').trim();
  const tiles = csvRaw
    ? csvRaw
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((n) => Number(n) & FLIP_MASK)
    : new Array(width * height).fill(0);

  const parseGroup = (groupName: string, layer: 'Objects' | 'Triggers'): TiledMapObject[] => {
    const group = Array.from(doc.querySelectorAll('objectgroup')).find(
      (g) => g.getAttribute('name') === groupName
    );
    if (!group) return [];

    return Array.from(group.querySelectorAll('object')).map((obj) => {
      const polyEl = obj.querySelector('polygon, polyline');
      let points: { x: number; y: number }[] | undefined;
      if (polyEl?.getAttribute('points')) {
        points = polyEl
          .getAttribute('points')!
          .trim()
          .split(/\s+/)
          .map((pair) => {
            const [px, py] = pair.split(',').map(Number);
            return { x: px || 0, y: py || 0 };
          });
      }

      return {
        id: Number(obj.getAttribute('id') ?? 0),
        name: obj.getAttribute('name') ?? '',
        layer,
        x: Number(obj.getAttribute('x') ?? 0),
        y: Number(obj.getAttribute('y') ?? 0),
        width: Number(obj.getAttribute('width') ?? 0),
        height: Number(obj.getAttribute('height') ?? 0),
        points,
      };
    });
  };

  return {
    width,
    height,
    tileWidth,
    tileHeight,
    tiles,
    objects: parseGroup('Objects', 'Objects'),
    triggers: parseGroup('Triggers', 'Triggers'),
  };
}