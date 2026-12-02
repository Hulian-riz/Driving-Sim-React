import {
    Canvas,
    Circle,
    Group,
    LinearGradient,
    Path,
    Rect,
    RoundedRect,
    vec,
} from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';

export interface TileQuadDraw {
  key: string;
  path: string;
  color: string;
}

export interface WorldPropDraw {
  key: string;
  kind: 'tree' | 'building' | 'sign';
  sx: number;
  sy: number;
  w: number;
  h: number;
  wallColor: string;
  sideColor: string;
  roofColor: string;
  sidePathSvg: string;
}

interface Props {
  width: number;
  height: number;
  horizonY: number;
  carX: number;
  carY: number;
  carW: number;
  carH: number;
  steerAngle: number;
  tileQuads: TileQuadDraw[];
  props: WorldPropDraw[];
}

export function SkiaTileMat3D({
  width,
  height,
  horizonY,
  carX,
  carY,
  carW,
  carH,
  steerAngle,
  tileQuads,
  props,
}: Props) {
  return (
    <View style={[styles.wrap, { width, height }]}>
      <Canvas style={{ width, height }}>
        <Rect x={0} y={0} width={width} height={horizonY}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, horizonY)}
            colors={['#0f172a', '#38bdf8']}
          />
        </Rect>

        <Rect
          x={0}
          y={horizonY}
          width={width}
          height={Math.max(0, height - horizonY)}
          color="#1b4332"
        />

        {tileQuads.map((q) => (
          <Path key={q.key} path={q.path} color={q.color} />
        ))}

        {props.map((pr) => {
          if (pr.kind === 'tree') {
            return (
              <Group key={pr.key}>
                <Rect
                  x={pr.sx - pr.w * 0.14}
                  y={pr.sy - pr.h * 0.35}
                  width={pr.w * 0.28}
                  height={pr.h * 0.35}
                  color="#78350f"
                />
                <Circle
                  cx={pr.sx}
                  cy={pr.sy - pr.h * 0.58}
                  r={pr.w * 0.45}
                  color="#16a34a"
                />
              </Group>
            );
          }

          const leftX = pr.sx - pr.w * 0.5;
          const topY = pr.sy - pr.h;

          return (
            <Group key={pr.key}>
              <Path path={pr.sidePathSvg} color={pr.sideColor} />
              <Rect x={leftX} y={topY} width={pr.w} height={pr.h} color={pr.wallColor} />
              <Rect
                x={leftX + 1}
                y={topY + 1}
                width={Math.max(2, pr.w - 2)}
                height={Math.max(3, pr.h * 0.14)}
                color={pr.roofColor}
              />
            </Group>
          );
        })}

        <Group
          transform={[
            { translateX: width * 0.5 },
            { translateY: carY + carH * 0.5 },
            { rotate: steerAngle },
            { translateX: -width * 0.5 },
            { translateY: -(carY + carH * 0.5) },
          ]}
        >
          <RoundedRect
            x={carX - 4}
            y={carY + carH - 4}
            width={carW + 8}
            height={12}
            r={6}
            color="rgba(0,0,0,0.45)"
          />
          <RoundedRect x={carX} y={carY} width={carW} height={carH} r={8} color="#0284c7" />
          <RoundedRect
            x={carX + carW * 0.18}
            y={carY + carH * 0.14}
            width={carW * 0.64}
            height={carH * 0.36}
            r={5}
            color="#bae6fd"
          />
          <Rect
            x={carX + 8}
            y={carY + carH * 0.68}
            width={carW * 0.16}
            height={carH * 0.18}
            color="#f87171"
          />
          <Rect
            x={carX + carW - 8 - carW * 0.16}
            y={carY + carH * 0.68}
            width={carW * 0.16}
            height={carH * 0.18}
            color="#f87171"
          />
        </Group>
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    backgroundColor: '#0f172a',
  },
});