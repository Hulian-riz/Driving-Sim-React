import { Circle, Group, Path, Rect } from '@shopify/react-native-skia';

interface StructureSkiaProps {
  x: number;
  baseY: number;
  scale: number;
}

export function ClassicHouseSkia({ x, baseY, scale }: StructureSkiaProps) {
  const srcW = 240;
  const srcH = 200;
  const w = Math.max(8, srcW * scale);
  const h = Math.max(8, srcH * scale);
  const left = x - w / 2;
  const top = baseY - h;

  const sx = w / srcW;
  const sy = h / srcH;

  const roofPath = `M ${(left + 10 * sx).toFixed(1)} ${(top + 85 * sy).toFixed(
    1
  )} L ${(left + (srcW / 2) * sx).toFixed(1)} ${(top + 12 * sy).toFixed(
    1
  )} L ${(left + (srcW - 10) * sx).toFixed(1)} ${(top + 85 * sy).toFixed(1)} Z`;

  const winPositions = [48.0, srcW - 88.0];

  return (
    <Group>
      {/* Cream house walls */}
      <Rect
        x={left + 28 * sx}
        y={top + 85 * sy}
        width={(srcW - 56) * sx}
        height={(srcH - 85) * sy}
        color="#FFF8E1"
      />
      <Rect
        x={left + 28 * sx}
        y={top + 85 * sy}
        width={(srcW - 56) * sx}
        height={(srcH - 85) * sy}
        color="#BCAAA4"
        style="stroke"
        strokeWidth={Math.max(1, 3 * scale)}
      />

      {/* Pitched red-terracotta roof */}
      <Path path={roofPath} color="#C62828" />
      <Path
        path={roofPath}
        color="#8E0000"
        style="stroke"
        strokeWidth={Math.max(1, 4 * scale)}
      />

      {/* Front wooden door */}
      <Rect
        x={left + (srcW / 2 - 18) * sx}
        y={top + 130 * sy}
        width={36 * sx}
        height={70 * sy}
        color="#6D4C41"
      />

      {/* Left & right windows */}
      {winPositions.map((wx) => (
        <Group key={wx}>
          <Rect
            x={left + wx * sx}
            y={top + 110 * sy}
            width={40 * sx}
            height={40 * sy}
            color="#81D4FA"
          />
          <Rect
            x={left + wx * sx}
            y={top + 110 * sy}
            width={40 * sx}
            height={40 * sy}
            color="#4E342E"
            style="stroke"
            strokeWidth={Math.max(0.8, 3 * scale)}
          />
        </Group>
      ))}
    </Group>
  );
}

export function TreeSkia({ x, baseY, scale }: StructureSkiaProps) {
  const srcW = 140;
  const srcH = 180;
  const w = Math.max(6, srcW * scale);
  const h = Math.max(8, srcH * scale);
  const left = x - w / 2;
  const top = baseY - h;

  const sx = w / srcW;
  const sy = h / srcH;

  return (
    <Group>
      <Rect
        x={left + (srcW / 2 - 12) * sx}
        y={top + 105 * sy}
        width={24 * sx}
        height={75 * sy}
        color="#5D4037"
      />
      <Circle
        cx={left + (srcW / 2) * sx}
        cy={top + 78 * sy}
        r={52 * Math.min(sx, sy)}
        color="#1B5E20"
      />
      <Circle
        cx={left + (srcW / 2 - 18) * sx}
        cy={top + 66 * sy}
        r={38 * Math.min(sx, sy)}
        color="#2E7D32"
      />
      <Circle
        cx={left + (srcW / 2 + 16) * sx}
        cy={top + 62 * sy}
        r={36 * Math.min(sx, sy)}
        color="#388E3C"
      />
    </Group>
  );
}