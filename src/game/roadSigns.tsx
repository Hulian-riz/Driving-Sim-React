import {
    Circle,
    Group,
    Line,
    Path,
    Rect,
    RoundedRect,
    SkFont,
    Text,
} from '@shopify/react-native-skia';

export function isSignPointingAtPlayer(params: {
  signX: number;
  signY: number;
  facingAngle: number;
  playerX: number;
  playerY: number;
}): boolean {
  const { signX, signY, facingAngle, playerX, playerY } = params;
  const toPlayerX = playerX - signX;
  const toPlayerY = playerY - signY;
  return (
    toPlayerX * Math.cos(facingAngle) + toPlayerY * Math.sin(facingAngle) > 0
  );
}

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
  const poleHeight = 135 * scale;
  const poleWidth = Math.max(2, 4.5 * scale);
  const boardW = Math.max(16, 52 * scale);
  const boardH = Math.max(7, 20 * scale);
  const centerY = baseY - poleHeight + boardH * 0.5;
  const dir = pointsRight ? 1 : -1;
  const arrowHalfW = boardW * 0.36;
  const shaftH = boardH * 0.16;
  const headW = boardW * 0.18;
  const headH = boardH * 0.34;

  const x0 = x - dir * arrowHalfW;
  const xHeadBase = x + dir * (arrowHalfW - headW);
  const xTip = x + dir * arrowHalfW;

  const arrowSvgPath = `M ${x0.toFixed(1)} ${(centerY - shaftH).toFixed(1)} L ${xHeadBase.toFixed(1)} ${(centerY - shaftH).toFixed(1)} L ${xHeadBase.toFixed(1)} ${(centerY - headH).toFixed(1)} L ${xTip.toFixed(1)} ${centerY.toFixed(1)} L ${xHeadBase.toFixed(1)} ${(centerY + headH).toFixed(1)} L ${xHeadBase.toFixed(1)} ${(centerY + shaftH).toFixed(1)} L ${x0.toFixed(1)} ${(centerY + shaftH).toFixed(1)} Z`;

  return (
    <Group>
      <Rect
        x={x - poleWidth / 2}
        y={centerY}
        width={poleWidth}
        height={Math.max(0, baseY - centerY)}
        color="#757575"
      />
      <RoundedRect
        x={x - boardW / 2}
        y={centerY - boardH / 2}
        width={boardW}
        height={boardH}
        r={Math.max(1, 2.5 * scale)}
        color={isFacingPlayer ? '#1A237E' : '#616161'}
      />
      {isFacingPlayer && (
        <>
          <RoundedRect
            x={x - boardW / 2}
            y={centerY - boardH / 2}
            width={boardW}
            height={boardH}
            r={Math.max(1, 2.5 * scale)}
            color="#FFFFFF"
            style="stroke"
            strokeWidth={Math.max(0.8, 1.5 * scale)}
          />
          <Path path={arrowSvgPath} color="#FFFFFF" />
        </>
      )}
    </Group>
  );
}

export function DiamondWarningSignSkia({
  x,
  baseY,
  scale,
  kind,
  isFacingPlayer = true,
}: {
  x: number;
  baseY: number;
  scale: number;
  kind: 'pedestrian' | 'school';
  isFacingPlayer?: boolean;
}) {
  const poleHeight = 135 * scale;
  const poleWidth = Math.max(2, 4.5 * scale);
  const radius = Math.max(8, 23 * scale);
  const centerY = baseY - poleHeight + radius * 0.65;
  const headY = centerY - radius * 0.34;
  const strokeW = Math.max(1.2, 2.5 * scale);

  const diamondSvgPath = `M ${x.toFixed(1)} ${(centerY - radius).toFixed(1)} L ${(x + radius).toFixed(1)} ${centerY.toFixed(1)} L ${x.toFixed(1)} ${(centerY + radius).toFixed(1)} L ${(x - radius).toFixed(1)} ${centerY.toFixed(1)} Z`;

  return (
    <Group>
      <Rect
        x={x - poleWidth / 2}
        y={centerY}
        width={poleWidth}
        height={Math.max(0, baseY - centerY)}
        color="#757575"
      />
      <Path
        path={diamondSvgPath}
        color={isFacingPlayer ? '#FFD600' : '#616161'}
      />
      {isFacingPlayer && (
        <Path
          path={diamondSvgPath}
          color="#000000"
          style="stroke"
          strokeWidth={Math.max(1, 2.2 * scale)}
        />
      )}
      {isFacingPlayer && scale > 0.2 && kind === 'pedestrian' && (
        <Group>
          <Circle cx={x} cy={headY} r={radius * 0.11} color="#000000" />
          <Line
            p1={{ x, y: headY + radius * 0.11 }}
            p2={{ x, y: centerY + radius * 0.1 }}
            color="#000000"
            strokeWidth={strokeW}
          />
          <Line
            p1={{ x, y: centerY + radius * 0.1 }}
            p2={{ x: x - radius * 0.18, y: centerY + radius * 0.36 }}
            color="#000000"
            strokeWidth={strokeW}
          />
          <Line
            p1={{ x, y: centerY + radius * 0.1 }}
            p2={{ x: x + radius * 0.18, y: centerY + radius * 0.36 }}
            color="#000000"
            strokeWidth={strokeW}
          />
        </Group>
      )}
      {isFacingPlayer && scale > 0.2 && kind === 'school' && (
        <Group>
          <Circle
            cx={x - radius * 0.18}
            cy={centerY - radius * 0.32}
            r={radius * 0.11}
            color="#000000"
          />
          <Line
            p1={{ x: x - radius * 0.18, y: centerY - radius * 0.21 }}
            p2={{ x: x - radius * 0.18, y: centerY + radius * 0.14 }}
            color="#000000"
            strokeWidth={strokeW}
          />
          <Circle
            cx={x + radius * 0.18}
            cy={centerY - radius * 0.2}
            r={radius * 0.095}
            color="#000000"
          />
          <Line
            p1={{ x: x + radius * 0.18, y: centerY - radius * 0.105 }}
            p2={{ x: x + radius * 0.18, y: centerY + radius * 0.18 }}
            color="#000000"
            strokeWidth={strokeW}
          />
        </Group>
      )}
    </Group>
  );
}

export function SpeedLimitSignSkia({
  x,
  baseY,
  scale,
  limitKmh = 40,
  isFacingPlayer = true,
  font,
}: {
  x: number;
  baseY: number;
  scale: number;
  limitKmh?: number;
  isFacingPlayer?: boolean;
  font?: SkFont | null;
}) {
  const poleHeight = 135 * scale;
  const poleWidth = Math.max(2, 4.5 * scale);
  const radius = Math.max(7, 21 * scale);
  const centerY = baseY - poleHeight + radius * 0.6;

  return (
    <Group>
      <Rect
        x={x - poleWidth / 2}
        y={centerY}
        width={poleWidth}
        height={Math.max(0, baseY - centerY)}
        color="#757575"
      />
      <Circle
        cx={x}
        cy={centerY}
        r={radius}
        color={isFacingPlayer ? '#FFFFFF' : '#616161'}
      />
      {isFacingPlayer && (
        <Circle
          cx={x}
          cy={centerY}
          r={radius * 0.88}
          color="#D32F2F"
          style="stroke"
          strokeWidth={Math.max(1.5, 4.2 * scale)}
        />
      )}
      {isFacingPlayer && scale > 0.25 && font && (
        <Text
          x={x - radius * 0.45}
          y={centerY + radius * 0.2}
          text={`${limitKmh}`}
          font={font}
          color="#000000"
        />
      )}
    </Group>
  );
}

export function StopSignSkia({
  x,
  baseY,
  scale,
  isFacingPlayer = true,
  font,
}: {
  x: number;
  baseY: number;
  scale: number;
  isFacingPlayer?: boolean;
  font?: SkFont | null;
}) {
  const poleHeight = 135 * scale;
  const poleWidth = Math.max(2, 4.5 * scale);
  const signRadius = Math.max(7, 22 * scale);
  const signCenterY = baseY - poleHeight + signRadius * 0.6;

  const points: string[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI / 8 + (i * Math.PI) / 4;
    const px = x + signRadius * Math.cos(angle);
    const py = signCenterY + signRadius * Math.sin(angle);
    points.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
  }
  const octagonSvgPath = `${points.join(' ')} Z`;

  return (
    <Group>
      <Rect
        x={x - poleWidth / 2}
        y={signCenterY}
        width={poleWidth}
        height={Math.max(0, baseY - signCenterY)}
        color="#757575"
      />
      <Path
        path={octagonSvgPath}
        color={isFacingPlayer ? '#D32F2F' : '#616161'}
      />
      {isFacingPlayer && (
        <Path
          path={octagonSvgPath}
          color="#FFFFFF"
          style="stroke"
          strokeWidth={Math.max(1, 2.2 * scale)}
        />
      )}
      {isFacingPlayer && scale > 0.28 && font && (
        <Text
          x={x - signRadius * 0.58}
          y={signCenterY + signRadius * 0.2}
          text="STOP"
          font={font}
          color="#FFFFFF"
        />
      )}
    </Group>
  );
}