import { useEffect, useRef } from 'react';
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pathCacheRef = useRef<Map<string, Path2D>>(new Map());

  const getPath2D = (svgPath: string) => {
    const cache = pathCacheRef.current;
    let cached = cache.get(svgPath);
    if (!cached) {
      cached = new Path2D(svgPath);
      cache.set(svgPath, cached);
      if (cache.size > 1500) {
        cache.clear();
      }
    }
    return cached;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.floor(width * dpr));
    const targetH = Math.max(1, Math.floor(height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#0f172a');
    skyGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, horizonY);

    ctx.fillStyle = '#1b4332';
    ctx.fillRect(0, horizonY, width, height - horizonY);

    for (const q of tileQuads) {
      ctx.fillStyle = q.color;
      ctx.fill(getPath2D(q.path));
    }

    for (const pr of props) {
      if (pr.kind === 'tree') {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(pr.sx - pr.w * 0.14, pr.sy - pr.h * 0.35, pr.w * 0.28, pr.h * 0.35);

        ctx.beginPath();
        ctx.arc(pr.sx, pr.sy - pr.h * 0.58, pr.w * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = '#16a34a';
        ctx.fill();
      } else {
        const leftX = pr.sx - pr.w * 0.5;
        const topY = pr.sy - pr.h;

        ctx.fillStyle = pr.sideColor;
        ctx.fill(getPath2D(pr.sidePathSvg));

        ctx.fillStyle = pr.wallColor;
        ctx.fillRect(leftX, topY, pr.w, pr.h);

        ctx.fillStyle = pr.roofColor;
        ctx.fillRect(
          leftX + 1,
          topY + 1,
          Math.max(2, pr.w - 2),
          Math.max(3, pr.h * 0.14)
        );
      }
    }

    ctx.save();
    ctx.translate(width * 0.5, carY + carH * 0.5);
    ctx.rotate(steerAngle);
    ctx.translate(-width * 0.5, -(carY + carH * 0.5));

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.roundRect(carX - 4, carY + carH - 4, carW + 8, 12, 6);
    ctx.fill();

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(carX, carY, carW, carH, 8);
    ctx.fill();

    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.roundRect(carX + carW * 0.18, carY + carH * 0.14, carW * 0.64, carH * 0.36, 5);
    ctx.fill();

    ctx.fillStyle = '#f87171';
    ctx.fillRect(carX + 8, carY + carH * 0.68, carW * 0.16, carH * 0.18);
    ctx.fillRect(carX + carW - 8 - carW * 0.16, carY + carH * 0.68, carW * 0.16, carH * 0.18);

    ctx.restore();
    ctx.restore();
  }, [width, height, horizonY, carX, carY, carW, carH, steerAngle, tileQuads, props]);

  return (
    <View style={[styles.wrap, { width, height }]}>
      <canvas
        ref={canvasRef}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          display: 'block',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    backgroundColor: '#0f172a',
  },
});