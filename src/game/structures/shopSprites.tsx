import { Group, Rect } from '@shopify/react-native-skia';

interface ShopSkiaProps {
  x: number;
  baseY: number;
  scale: number;
}

export function CornerShopSkia({ x, baseY, scale }: ShopSkiaProps) {
  const srcW = 280;
  const srcH = 190;
  const w = Math.max(8, srcW * scale);
  const h = Math.max(8, srcH * scale);
  const left = x - w / 2;
  const top = baseY - h;

  const sx = w / srcW;
  const sy = h / srcH;

  return (
    <Group>
      {/* Main commercial facade */}
      <Rect
        x={left + 16 * sx}
        y={top + 20 * sy}
        width={(srcW - 32) * sx}
        height={(srcH - 20) * sy}
        color="#ECEFF1"
      />

      {/* Roof parapet trim */}
      <Rect
        x={left + 10 * sx}
        y={top + 12 * sy}
        width={(srcW - 20) * sx}
        height={18 * sy}
        color="#37474F"
      />

      {/* Striped shop awning */}
      {Array.from({ length: 8 }).map((_, i) => (
        <Rect
          key={i}
          x={left + (16 + i * 31.0) * sx}
          y={top + 88 * sy}
          width={31.0 * sx}
          height={24 * sy}
          color={i % 2 === 0 ? '#1565C0' : '#FFFFFF'}
        />
      ))}

      {/* Storefront glass windows & entrance */}
      <Rect
        x={left + 32 * sx}
        y={top + 118 * sy}
        width={85 * sx}
        height={55 * sy}
        color="#80DEEA"
      />
      <Rect
        x={left + 163 * sx}
        y={top + 118 * sy}
        width={85 * sx}
        height={55 * sy}
        color="#80DEEA"
      />
      <Rect
        x={left + 125 * sx}
        y={top + 118 * sy}
        width={30 * sx}
        height={72 * sy}
        color="#455A64"
      />
    </Group>
  );
}