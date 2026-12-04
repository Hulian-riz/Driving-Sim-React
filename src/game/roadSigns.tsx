import { Circle, Group, Line, Path, Rect, Skia, vec } from '@shopify/react-native-skia';

export function isSignPointingAtPlayer(params: {
  signX: number;
  signY: number;
  facingAngle: number;
  playerX: number;
  playerY: number;
}): boolean {
  const { signX, signY, facingAngle, playerX, playerY } = params;
  const dx = playerX - signX;
  const dy = playerY - signY;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return false;
  const dot = (dx / dist) * Math.cos(facingAngle) + (dy / dist) * Math.sin(facingAngle);
  return dot >= 0.35;
}

function SignPole({
  x,
  baseY,
  topY,
  scale,
}: {
  x: number;
  baseY: number;
  topY: number;
  scale: number;
}) {
  const poleW = Math.max(2, 4.5 * scale);
  return (
    <>
      <Line
        p1={vec(x - 10 * scale, baseY)}
        p2={vec(x + 10 * scale, baseY)}
        color="rgba(0,0,0,0.35)"
        strokeWidth={Math.max(2, 5 * scale)}
      />
      <Rect
        x={x - poleW / 2}
        y={topY}
        width={poleW}
        height={Math.max(0, baseY - topY)}
        color="#616161"
      />
    </>
  );
}

// Vector 7-segment style digit renderer so numbers render crisply on Web & Android without external fonts
function VectorDigit({
  digit,
  x,
  y,
  w,
  h,
  strokeW,
  color,
}: {
  digit: string;
  x: number;
  y: number;
  w: number;
  h: number;
  strokeW: number;
  color: string;
}) {
  const midY = y + h * 0.5;
  const rightX = x + w;
  const botY = y + h;

  // Segments: [top, topLeft, topRight, mid, botLeft, botRight, bot]
  const map: Record<string, [boolean, boolean, boolean, boolean, boolean, boolean, boolean]> = {
    '0': [true, true, true, false, true, true, true],
    '1': [false, false, true, false, false, true, false],
    '2': [true, false, true, true, true, false, true],
    '3': [true, false, true, true, false, true, true],
    '4': [false, true, true, true, false, true, false],
    '5': [true, true, false, true, false, true, true],
    '6': [true, true, false, true, true, true, true],
    '7': [true, false, true, false, false, true, false],
    '8': [true, true, true, true, true, true, true],
    '9': [true, true, true, true, false, true, true],
  };

  const segs = map[digit];
  if (!segs) return null;

  return (
    <Group>
      {segs[0] && <Line p1={vec(x, y)} p2={vec(rightX, y)} color={color} strokeWidth={strokeW} />}
      {segs[1] && <Line p1={vec(x, y)} p2={vec(x, midY)} color={color} strokeWidth={strokeW} />}
      {segs[2] && <Line p1={vec(rightX, y)} p2={vec(rightX, midY)} color={color} strokeWidth={strokeW} />}
      {segs[3] && <Line p1={vec(x, midY)} p2={vec(rightX, midY)} color={color} strokeWidth={strokeW} />}
      {segs[4] && <Line p1={vec(x, midY)} p2={vec(x, botY)} color={color} strokeWidth={strokeW} />}
      {segs[5] && <Line p1={vec(rightX, midY)} p2={vec(rightX, botY)} color={color} strokeWidth={strokeW} />}
      {segs[6] && <Line p1={vec(x, botY)} p2={vec(rightX, botY)} color={color} strokeWidth={strokeW} />}
    </Group>
  );
}

// ============================================================================
// 1. STOP SIGN (R1-1) WITH CRISP VECTOR "STOP" TEXT
// ============================================================================
export function StopSignSkia({
  x,
  baseY,
  scale,
  isFacingPlayer = true,
}: {
  x: number;
  baseY: number;
  scale: number;
  isFacingPlayer?: boolean;
}) {
  const poleH = 135 * scale;
  const r = Math.max(8, 22 * scale);
  const cy = baseY - poleH + r * 0.4;

  const makeOctagon = (radius: number) => {
    const p = Skia.PathBuilder.Make();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      const px = x + Math.cos(a) * radius;
      const py = cy + Math.sin(a) * radius;
      if (i === 0) p.moveTo(px, py);
      else p.lineTo(px, py);
    }
    p.close();
    return p.build();
  };

  // Vector "STOP" lettering centered inside octagon
  const stopTextPath = (() => {
    const p = Skia.PathBuilder.Make();
    const totalW = r * 1.38;
    const h = r * 0.56;
    const charW = totalW / 4.75;
    const gap = charW * 0.25;
    const startX = x - totalW * 0.5;
    const top = cy - h * 0.5;
    const mid = cy;
    const bot = cy + h * 0.5;

    // S
    const sx = startX;
    p.moveTo(sx + charW, top);
    p.lineTo(sx, top);
    p.lineTo(sx, mid);
    p.lineTo(sx + charW, mid);
    p.lineTo(sx + charW, bot);
    p.lineTo(sx, bot);

    // T
    const tx = startX + charW + gap;
    p.moveTo(tx, top);
    p.lineTo(tx + charW, top);
    p.moveTo(tx + charW * 0.5, top);
    p.lineTo(tx + charW * 0.5, bot);

    // O
    const ox = startX + (charW + gap) * 2;
    p.moveTo(ox, top);
    p.lineTo(ox + charW, top);
    p.lineTo(ox + charW, bot);
    p.lineTo(ox, bot);
    p.close();

    // P
    const px = startX + (charW + gap) * 3;
    p.moveTo(px, bot);
    p.lineTo(px, top);
    p.lineTo(px + charW, top);
    p.lineTo(px + charW, mid);
    p.lineTo(px, mid);

    return p.build();
  })();


  return (
    <Group>
      <SignPole x={x} baseY={baseY} topY={cy} scale={scale} />
      {isFacingPlayer ? (
        <>
          <Path path={makeOctagon(r)} color="#FFFFFF" />
          <Path path={makeOctagon(r * 0.9)} color="#D32F2F" />
          <Path
            path={stopTextPath}
            color="#FFFFFF"
            style="stroke"
            strokeWidth={Math.max(1.2, 2.3 * scale)}
          />
        </>
      ) : (
        <Path path={makeOctagon(r)} color="#9E9E9E" />
      )}
    </Group>
  );
}

// ============================================================================
// 2. SPEED LIMIT SIGN (R4-1) WITH CRISP VECTOR SPEED DIGITS
// ============================================================================
export function SpeedLimitSignSkia({
  x,
  baseY,
  scale,
  limitKmh = 40,
  isFacingPlayer = true,
}: {
  x: number;
  baseY: number;
  scale: number;
  limitKmh?: number;
  isFacingPlayer?: boolean;
}) {
  const poleH = 135 * scale;
  const r = Math.max(8, 21 * scale);
  const cy = baseY - poleH + r * 0.4;
  const digits = String(limitKmh).split('');

  const digitH = r * 0.78;
  const digitW = digits.length >= 3 ? r * 0.32 : r * 0.44;
  const gap = digits.length >= 3 ? r * 0.14 : r * 0.22;
  const totalW = digits.length * digitW + (digits.length - 1) * gap;
  const startX = x - totalW * 0.5;
  const startY = cy - digitH * 0.5;
  const strokeW = Math.max(1.3, (digits.length >= 3 ? 2.1 : 2.6) * scale);

  return (
    <Group>
      <SignPole x={x} baseY={baseY} topY={cy} scale={scale} />
      {isFacingPlayer ? (
        <>
          <Circle cx={x} cy={cy} r={r} color="#FFFFFF" />
          <Circle
            cx={x}
            cy={cy}
            r={r * 0.86}
            color="#D32F2F"
            style="stroke"
            strokeWidth={Math.max(1.5, 4 * scale)}
          />
          {digits.map((d, idx) => (
            <VectorDigit
              key={`${d}-${idx}`}
              digit={d}
              x={startX + idx * (digitW + gap)}
              y={startY}
              w={digitW}
              h={digitH}
              strokeW={strokeW}
              color="#111111"
            />
          ))}
        </>
      ) : (
        <Circle cx={x} cy={cy} r={r} color="#9E9E9E" />
      )}
    </Group>
  );
}

// ============================================================================
// 3. ONE-WAY SIGN (R2-1)
// ============================================================================
export function OneWaySignSkia({
  x,
  baseY,
  scale,
  pointsRight = true,
  isFacingPlayer = true,
}: {
  x: number;
  baseY: number;
  scale: number;
  pointsRight?: boolean;
  isFacingPlayer?: boolean;
}) {
  const poleH = 135 * scale;
  const w = Math.max(14, 52 * scale);
  const h = Math.max(8, 22 * scale);
  const cy = baseY - poleH + h * 0.4;
  const dir = pointsRight ? 1 : -1;

  const arrowBuilder = Skia.PathBuilder.Make();
  arrowBuilder.moveTo(x - dir * w * 0.35, cy - h * 0.14);
  arrowBuilder.lineTo(x + dir * w * 0.08, cy - h * 0.14);
  arrowBuilder.lineTo(x + dir * w * 0.08, cy - h * 0.32);
  arrowBuilder.lineTo(x + dir * w * 0.38, cy);
  arrowBuilder.lineTo(x + dir * w * 0.08, cy + h * 0.32);
  arrowBuilder.lineTo(x + dir * w * 0.08, cy + h * 0.14);
  arrowBuilder.lineTo(x - dir * w * 0.35, cy + h * 0.14);
  arrowBuilder.close();
  const arrow = arrowBuilder.build();


  return (
    <Group>
      <SignPole x={x} baseY={baseY} topY={cy} scale={scale} />
      {isFacingPlayer ? (
        <>
          <Rect x={x - w / 2} y={cy - h / 2} width={w} height={h} color="#1565C0" />
          <Path path={arrow} color="#FFFFFF" />
        </>
      ) : (
        <Rect x={x - w / 2} y={cy - h / 2} width={w} height={h} color="#9E9E9E" />
      )}
    </Group>
  );
}

// ============================================================================
// 4. DIAMOND WARNING SIGNS (PEDESTRIAN CROSSING, SCHOOL ZONE, NO U-TURN)
// ============================================================================
export function DiamondWarningSignSkia({
  x,
  baseY,
  scale,
  kind = 'pedestrian',
  isFacingPlayer = true,
}: {
  x: number;
  baseY: number;
  scale: number;
  kind?: 'pedestrian' | 'school' | 'noUTurn';
  isFacingPlayer?: boolean;
}) {
  const poleH = 135 * scale;
  const r = Math.max(10, 24 * scale);
  const cy = baseY - poleH + r * 0.35;

  const makeDiamond = (radius: number) => {
    const p = Skia.PathBuilder.Make();
    p.moveTo(x, cy - radius);
    p.lineTo(x + radius, cy);
    p.lineTo(x, cy + radius);
    p.lineTo(x - radius, cy);
    p.close();
    return p.build();
  };

  // No U-Turn circular sign (R3-13)
  if (kind === 'noUTurn') {
    const ur = r * 0.88;
    const uBuilder = Skia.PathBuilder.Make();
    uBuilder.moveTo(x - ur * 0.32, cy + ur * 0.42);
    uBuilder.lineTo(x - ur * 0.32, cy - ur * 0.12);
    uBuilder.arcToOval(
      Skia.XYWHRect(x - ur * 0.32, cy - ur * 0.42, ur * 0.64, ur * 0.6),
      180,
      180,
      false
    );
    uBuilder.lineTo(x + ur * 0.32, cy + ur * 0.25);
    const uPath = uBuilder.build();

    return (
      <Group>
        <SignPole x={x} baseY={baseY} topY={cy} scale={scale} />
        {isFacingPlayer ? (
          <>
            <Circle cx={x} cy={cy} r={ur} color="#FFFFFF" />
            <Circle
              cx={x}
              cy={cy}
              r={ur * 0.86}
              color="#D32F2F"
              style="stroke"
              strokeWidth={Math.max(1.5, 3.6 * scale)}
            />
            <Path
              path={uPath}
              color="#111111"
              style="stroke"
              strokeWidth={Math.max(1.4, 2.5 * scale)}
            />
            <Line
              p1={vec(x - ur * 0.58, cy - ur * 0.58)}
              p2={vec(x + ur * 0.58, cy + ur * 0.58)}
              color="#D32F2F"
              strokeWidth={Math.max(1.5, 3.2 * scale)}
            />
          </>
        ) : (
          <Circle cx={x} cy={cy} r={ur} color="#9E9E9E" />
        )}
      </Group>
    );
  }

  return (
    <Group>
      <SignPole x={x} baseY={baseY} topY={cy} scale={scale} />
      {isFacingPlayer ? (
        <>
          <Path path={makeDiamond(r)} color="#FBC02D" />
          <Path
            path={makeDiamond(r * 0.86)}
            color="#111111"
            style="stroke"
            strokeWidth={Math.max(1.2, 2.2 * scale)}
          />
          {kind === 'school' ? (
            <>
              {/* Taller student + shorter child fitted cleanly inside diamond */}
              <Circle cx={x - r * 0.17} cy={cy - r * 0.34} r={Math.max(1.2, 2.6 * scale)} color="#111111" />
              <Line
                p1={vec(x - r * 0.17, cy - r * 0.24)}
                p2={vec(x - r * 0.17, cy + r * 0.12)}
                color="#111111"
                strokeWidth={Math.max(1.2, 2.4 * scale)}
              />
              <Line
                p1={vec(x - r * 0.17, cy + r * 0.12)}
                p2={vec(x - r * 0.3, cy + r * 0.38)}
                color="#111111"
                strokeWidth={Math.max(1, 2.0 * scale)}
              />
              <Line
                p1={vec(x - r * 0.17, cy + r * 0.12)}
                p2={vec(x - r * 0.04, cy + r * 0.38)}
                color="#111111"
                strokeWidth={Math.max(1, 2.0 * scale)}
              />
              <Circle cx={x + r * 0.19} cy={cy - r * 0.22} r={Math.max(1.1, 2.2 * scale)} color="#111111" />
              <Line
                p1={vec(x + r * 0.19, cy - r * 0.13)}
                p2={vec(x + r * 0.19, cy + r * 0.16)}
                color="#111111"
                strokeWidth={Math.max(1.1, 2.1 * scale)}
              />
              <Line
                p1={vec(x + r * 0.19, cy + r * 0.16)}
                p2={vec(x + r * 0.09, cy + r * 0.38)}
                color="#111111"
                strokeWidth={Math.max(1, 1.9 * scale)}
              />
              <Line
                p1={vec(x + r * 0.19, cy + r * 0.16)}
                p2={vec(x + r * 0.29, cy + r * 0.38)}
                color="#111111"
                strokeWidth={Math.max(1, 1.9 * scale)}
              />
            </>
          ) : (
            <>
              {/* Pedestrian crossing figure + crosswalk stripes fitted cleanly inside diamond */}
              <Circle cx={x} cy={cy - r * 0.38} r={Math.max(1.2, 2.7 * scale)} color="#111111" />
              {/* Torso */}
              <Line
                p1={vec(x, cy - r * 0.27)}
                p2={vec(x, cy + r * 0.06)}
                color="#111111"
                strokeWidth={Math.max(1.2, 2.5 * scale)}
              />
              {/* Arms */}
              <Line
                p1={vec(x - r * 0.22, cy - r * 0.08)}
                p2={vec(x + r * 0.22, cy - r * 0.16)}
                color="#111111"
                strokeWidth={Math.max(1, 2.0 * scale)}
              />
              {/* Walking legs (stay well inside diamond border) */}
              <Line
                p1={vec(x, cy + r * 0.06)}
                p2={vec(x - r * 0.18, cy + r * 0.34)}
                color="#111111"
                strokeWidth={Math.max(1, 2.1 * scale)}
              />
              <Line
                p1={vec(x, cy + r * 0.06)}
                p2={vec(x + r * 0.18, cy + r * 0.34)}
                color="#111111"
                strokeWidth={Math.max(1, 2.1 * scale)}
              />
              {/* Crosswalk dash lines at bottom of diamond */}
              <Line
                p1={vec(x - r * 0.26, cy + r * 0.44)}
                p2={vec(x - r * 0.08, cy + r * 0.44)}
                color="#111111"
                strokeWidth={Math.max(1, 1.8 * scale)}
              />
              <Line
                p1={vec(x + r * 0.08, cy + r * 0.44)}
                p2={vec(x + r * 0.26, cy + r * 0.44)}
                color="#111111"
                strokeWidth={Math.max(1, 1.8 * scale)}
              />
            </>
          )}
        </>
      ) : (
        <Path path={makeDiamond(r)} color="#9E9E9E" />
      )}
    </Group>
  );
}
