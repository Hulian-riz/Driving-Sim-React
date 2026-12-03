import { Circle, Group, Line, Rect, RoundedRect, vec } from '@shopify/react-native-skia';

export type LightColor = 'green' | 'yellow' | 'red';

export function getActiveSignal(
  signalTimer: number,
  isHorizontalRoad: boolean
): LightColor {
  const t = ((signalTimer % 18) + 18) % 18;
  if (isHorizontalRoad) {
    if (t < 7) return 'green';
    if (t < 9) return 'yellow';
    return 'red';
  } else {
    if (t < 9) return 'red';
    if (t < 16) return 'green';
    return 'yellow';
  }
}

export function isTrafficLightPointingAtPlayer(params: {
  lightX: number;
  lightY: number;
  facingAngle: number;
  playerX: number;
  playerY: number;
  playerAngle?: number;
}): boolean {
  const { lightX, lightY, facingAngle, playerX, playerY, playerAngle } = params;
  const dx = playerX - lightX;
  const dy = playerY - lightY;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return false;

  const faceX = Math.cos(facingAngle);
  const faceY = Math.sin(facingAngle);
  if ((dx / dist) * faceX + (dy / dist) * faceY < 0.707) return false;

  if (playerAngle !== undefined) {
    if (Math.cos(playerAngle) * faceX + Math.sin(playerAngle) * faceY > -0.707) {
      return false;
    }
  }
  return true;
}

export function TrafficLightSkia({
  x,
  baseY,
  scale,
  activeColor,
  isFacingPlayer = true,
}: {
  x: number;
  baseY: number;
  scale: number;
  activeColor: LightColor;
  isFacingPlayer?: boolean;
}) {
  const poleHeight = 155 * scale;
  const poleWidth = Math.max(2, 5.5 * scale);
  const boxWidth = Math.max(6, 22 * scale);
  const boxHeight = Math.max(14, 54 * scale);
  const topY = baseY - poleHeight;
  const centerY = topY + boxHeight * 0.5;
  const lensRadius = Math.max(1.5, 5.8 * scale);
  const spacing = boxHeight * 0.28;

  return (
    <Group>
      <Line
        p1={vec(x - boxWidth * 0.7, baseY)}
        p2={vec(x + boxWidth * 0.7, baseY)}
        color="rgba(0,0,0,0.35)"
        strokeWidth={Math.max(2, 6 * scale)}
      />
      <Rect
        x={x - poleWidth / 2}
        y={centerY}
        width={poleWidth}
        height={Math.max(0, baseY - centerY)}
        color="#424242"
      />
      <RoundedRect
        x={x - boxWidth / 2}
        y={topY}
        width={boxWidth}
        height={boxHeight}
        r={Math.max(2, 4 * scale)}
        color="#1E1E1E"
      />
      {isFacingPlayer ? (
        <>
          {scale > 0.15 && (
            <RoundedRect
              x={x - boxWidth / 2}
              y={topY}
              width={boxWidth}
              height={boxHeight}
              r={Math.max(2, 4 * scale)}
              color="#FFB300"
              style="stroke"
              strokeWidth={Math.max(1, 1.8 * scale)}
            />
          )}
          <Circle
            cx={x}
            cy={centerY - spacing}
            r={lensRadius}
            color={activeColor === 'red' ? '#FF1744' : '#4A1219'}
          />
          <Circle
            cx={x}
            cy={centerY}
            r={lensRadius}
            color={activeColor === 'yellow' ? '#FFEA00' : '#4D4610'}
          />
          <Circle
            cx={x}
            cy={centerY + spacing}
            r={lensRadius}
            color={activeColor === 'green' ? '#00E676' : '#0E4728'}
          />
        </>
      ) : (
        <RoundedRect
          x={x - boxWidth * 0.35}
          y={topY + boxHeight * 0.075}
          width={boxWidth * 0.7}
          height={boxHeight * 0.85}
          r={Math.max(1, 2.5 * scale)}
          color="#2E2E2E"
        />
      )}
    </Group>
  );
}