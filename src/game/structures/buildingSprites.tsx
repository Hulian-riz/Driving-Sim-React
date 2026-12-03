import { Circle, Group, Path, Rect } from '@shopify/react-native-skia';

interface BuildingSkiaProps {
  x: number;
  baseY: number;
  scale: number;
}

export function ApartmentSkia({ x, baseY, scale }: BuildingSkiaProps) {
  const srcW = 320;
  const srcH = 380;
  const w = Math.max(8, srcW * scale);
  const h = Math.max(12, srcH * scale);
  const left = x - w / 2;
  const top = baseY - h;
  const sx = w / srcW;
  const sy = h / srcH;

  return (
    <Group>
      <Rect
        x={left + 20 * sx}
        y={top + 20 * sy}
        width={(srcW - 40) * sx}
        height={(srcH - 20) * sy}
        color="#90A4AE"
      />
      <Rect
        x={left + 14 * sx}
        y={top + 12 * sy}
        width={(srcW - 28) * sx}
        height={16 * sy}
        color="#455A64"
      />

      {Array.from({ length: 4 }).map((_, floor) =>
        Array.from({ length: 4 }).map((__, col) => {
          const wx = left + (40 + col * 64.0) * sx;
          const wy = top + (46 + floor * 66.0) * sy;
          const lit = (floor + col) % 3 === 0;
          return (
            <Rect
              key={`${floor}-${col}`}
              x={wx}
              y={wy}
              width={42 * sx}
              height={42 * sy}
              color={lit ? '#FFF59D' : '#37474F'}
            />
          );
        })
      )}

      <Rect
        x={left + (srcW / 2 - 26) * sx}
        y={baseY - 62 * sy}
        width={52 * sx}
        height={62 * sy}
        color="#263238"
      />
    </Group>
  );
}

export function HospitalSkia({ x, baseY, scale }: BuildingSkiaProps) {
  const srcW = 580;
  const srcH = 340;
  const w = Math.max(12, srcW * scale);
  const h = Math.max(12, srcH * scale);
  const left = x - w / 2;
  const top = baseY - h;
  const sx = w / srcW;
  const sy = h / srcH;

  return (
    <Group>
      <Rect
        x={left + 20 * sx}
        y={top + 40 * sy}
        width={(srcW - 40) * sx}
        height={(srcH - 40) * sy}
        color="#FAFAFA"
      />
      <Rect
        x={left + 14 * sx}
        y={top + 30 * sy}
        width={(srcW - 28) * sx}
        height={16 * sy}
        color="#0277BD"
      />
      <Rect
        x={left + 20 * sx}
        y={top + 46 * sy}
        width={130 * sx}
        height={(srcH - 46) * sy}
        color="#ECEFF1"
      />
      <Rect
        x={left + (srcW - 150) * sx}
        y={top + 46 * sy}
        width={130 * sx}
        height={(srcH - 46) * sy}
        color="#ECEFF1"
      />

      {/* Red Cross emblem */}
      <Rect
        x={left + (srcW / 2 - 10) * sx}
        y={top + 52 * sy}
        width={20 * sx}
        height={48 * sy}
        color="#D32F2F"
      />
      <Rect
        x={left + (srcW / 2 - 24) * sx}
        y={top + 66 * sy}
        width={48 * sx}
        height={20 * sy}
        color="#D32F2F"
      />

      {Array.from({ length: 3 }).map((_, floor) =>
        Array.from({ length: 7 }).map((__, col) => (
          <Rect
            key={`${floor}-${col}`}
            x={left + (44 + col * 73.0) * sx}
            y={top + (114 + floor * 54.0) * sy}
            width={50 * sx}
            height={36 * sy}
            color="#B3E5FC"
          />
        ))
      )}

      {/* Emergency canopy */}
      <Rect
        x={left + (srcW / 2 - 80) * sx}
        y={baseY - 60 * sy}
        width={160 * sx}
        height={60 * sy}
        color="#0288D1"
      />
      <Rect
        x={left + (srcW / 2 - 44) * sx}
        y={baseY - 44 * sy}
        width={88 * sx}
        height={44 * sy}
        color="#E1F5FE"
      />
    </Group>
  );
}

export function SchoolSkia({ x, baseY, scale }: BuildingSkiaProps) {
  const srcW = 340;
  const srcH = 390;
  const w = Math.max(10, srcW * scale);
  const h = Math.max(12, srcH * scale);
  const left = x - w / 2;
  const top = baseY - h;
  const sx = w / srcW;
  const sy = h / srcH;

  return (
    <Group>
      <Rect
        x={left + 20 * sx}
        y={top + 44 * sy}
        width={(srcW - 40) * sx}
        height={(srcH - 44) * sy}
        color="#FFECB3"
      />
      <Rect
        x={left + 12 * sx}
        y={top + 34 * sy}
        width={(srcW - 24) * sx}
        height={14 * sy}
        color="#5D4037"
      />
      <Rect
        x={left + (srcW / 2 - 34) * sx}
        y={top + 8 * sy}
        width={68 * sx}
        height={36 * sy}
        color="#FFE082"
      />
      <Circle
        cx={left + (srcW / 2) * sx}
        cy={top + 26 * sy}
        r={14 * Math.min(sx, sy)}
        color="#FFFFFF"
      />
      <Circle
        cx={left + (srcW / 2) * sx}
        cy={top + 26 * sy}
        r={14 * Math.min(sx, sy)}
        color="#3E2723"
        style="stroke"
        strokeWidth={Math.max(0.8, 2.5 * scale)}
      />

      {Array.from({ length: 3 }).map((_, floor) =>
        Array.from({ length: 4 }).map((__, col) => (
          <Rect
            key={`${floor}-${col}`}
            x={left + (42 + col * 68.0) * sx}
            y={top + (68 + floor * 78.0) * sy}
            width={46 * sx}
            height={50 * sy}
            color="#81D4FA"
          />
        ))
      )}

      <Rect
        x={left + (srcW / 2 - 36) * sx}
        y={baseY - 72 * sy}
        width={72 * sx}
        height={72 * sy}
        color="#6D4C41"
      />
    </Group>
  );
}

export function SmallSchoolSkia({ x, baseY, scale }: BuildingSkiaProps) {
  const srcW = 280;
  const srcH = 210;
  const w = Math.max(8, srcW * scale);
  const h = Math.max(8, srcH * scale);
  const left = x - w / 2;
  const top = baseY - h;
  const sx = w / srcW;
  const sy = h / srcH;

  const roofPath = `M ${(left + 10 * sx).toFixed(1)} ${(top + 54 * sy).toFixed(
    1
  )} L ${(left + (srcW / 2) * sx).toFixed(1)} ${(top + 14 * sy).toFixed(
    1
  )} L ${(left + (srcW - 10) * sx).toFixed(1)} ${(top + 54 * sy).toFixed(1)} Z`;

  return (
    <Group>
      <Rect
        x={left + 20 * sx}
        y={top + 54 * sy}
        width={(srcW - 40) * sx}
        height={(srcH - 54) * sy}
        color="#FFECB3"
      />
      <Path path={roofPath} color="#5D4037" />
      <Circle
        cx={left + (srcW / 2) * sx}
        cy={top + 78 * sy}
        r={15 * Math.min(sx, sy)}
        color="#FFFFFF"
      />
      <Circle
        cx={left + (srcW / 2) * sx}
        cy={top + 78 * sy}
        r={15 * Math.min(sx, sy)}
        color="#3E2723"
        style="stroke"
        strokeWidth={Math.max(0.8, 2.5 * scale)}
      />
      <Rect
        x={left + 40 * sx}
        y={top + 108 * sy}
        width={46 * sx}
        height={42 * sy}
        color="#81D4FA"
      />
      <Rect
        x={left + (srcW - 86) * sx}
        y={top + 108 * sy}
        width={46 * sx}
        height={42 * sy}
        color="#81D4FA"
      />
      <Rect
        x={left + (srcW / 2 - 26) * sx}
        y={baseY - 64 * sy}
        width={52 * sx}
        height={64 * sy}
        color="#6D4C41"
      />
    </Group>
  );
}

export function HotelSkia({ x, baseY, scale }: BuildingSkiaProps) {
  const srcW = 360;
  const srcH = 520;
  const w = Math.max(10, srcW * scale);
  const h = Math.max(14, srcH * scale);
  const left = x - w / 2;
  const top = baseY - h;
  const sx = w / srcW;
  const sy = h / srcH;

  return (
    <Group>
      <Rect
        x={left + 24 * sx}
        y={top + 32 * sy}
        width={(srcW - 48) * sx}
        height={(srcH - 32) * sy}
        color="#37474F"
      />
      <Rect
        x={left + 16 * sx}
        y={top + 20 * sy}
        width={(srcW - 32) * sx}
        height={18 * sy}
        color="#FFB300"
      />
      <Rect
        x={left + (srcW / 2 - 48) * sx}
        y={top + 8 * sy}
        width={96 * sx}
        height={14 * sy}
        color="#FFCA28"
      />

      {Array.from({ length: 6 }).map((_, floor) =>
        Array.from({ length: 4 }).map((__, col) => {
          const lit = (floor + col) % 2 === 0;
          return (
            <Rect
              key={`${floor}-${col}`}
              x={left + (48 + col * 72.0) * sx}
              y={top + (56 + floor * 64.0) * sy}
              width={46 * sx}
              height={42 * sy}
              color={lit ? '#FFE082' : '#546E7A'}
            />
          );
        })
      )}

      <Rect
        x={left + (srcW / 2 - 54) * sx}
        y={baseY - 64 * sy}
        width={108 * sx}
        height={64 * sy}
        color="#FFA000"
      />
      <Rect
        x={left + (srcW / 2 - 24) * sx}
        y={baseY - 46 * sy}
        width={48 * sx}
        height={46 * sy}
        color="#C62828"
      />
    </Group>
  );
}