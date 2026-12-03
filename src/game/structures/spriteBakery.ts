import type { SkImage, SkPicture } from '@shopify/react-native-skia';
import { PropKind, TileType, WorldProp } from '../mode7Engine';
import { VehicleBodyType } from '../npcTrafficManager';

function getSkia() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('@shopify/react-native-skia');
  return mod.Skia ?? mod.default?.Skia;
}

function makePaint(colorHex: string, alpha = 1) {
  const Skia = getSkia();
  const p = Skia.Paint();
  p.setColor(Skia.Color(colorHex));
  if (alpha < 1) p.setAlphaf(alpha);
  p.setAntiAlias(true);
  return p;
}

function makeStrokePaint(colorHex: string, strokeWidth: number) {
  const Skia = getSkia();
  const p = Skia.Paint();
  p.setColor(Skia.Color(colorHex));
  p.setStyle(1); // Stroke
  p.setStrokeWidth(strokeWidth);
  p.setAntiAlias(true);
  return p;
}

export interface BakedGameAssets {
    worldTexture: SkImage;
    worldShader: any;
    miniMapPicture: SkPicture;
    playerCarPicture: SkPicture;
    propPictures: Partial<Record<PropKind, SkPicture>>;
    npcFrames: [SkPicture, SkPicture][];
    trafficSprites: Record<string, SkPicture>;
  }  

// 1. Pre-bake the entire Mode 7 ground texture (matches rendering.dart)
export function bakeWorldTexture(params: {
    worldGrid: TileType[][];
    mapRows: number;
    mapCols: number;
    texTileSize?: number;
  }) {
    const Skia = getSkia();
    const { worldGrid, mapRows, mapCols, texTileSize = 32 } = params;
    // ... rest of function unchanged  
    const width = mapCols * texTileSize;
    const height = mapRows * texTileSize;

    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
    const paint = Skia.Paint();
    paint.setAntiAlias(false);

    const cGrass1 = Skia.Color('#32CD32');
    const cGrass2 = Skia.Color('#2DAA2D');
    const cSidewalk1 = Skia.Color('#D8D8D8');
    const cSidewalk2 = Skia.Color('#C8C8C8');
    const cSidewalkEdge = Skia.Color('#9E9E9E');
    const cAsphalt1 = Skia.Color('#565656');
    const cAsphalt2 = Skia.Color('#5C5C5C');
    const cRoadBase = Skia.Color('#585858');
    const cYellow = Skia.Color('#FFD54F');
    const cWhite = Skia.Color('#FFFFFF');

    for (let r = 0; r < mapRows; r++) {
        for (let c = 0; c < mapCols; c++) {
            const x = c * texTileSize;
            const y = r * texTileSize;
            const alt = ((c + r) & 1) === 0;
            const tile = worldGrid[r][c];

            switch (tile) {
                case TileType.grass:
                    paint.setColor(alt ? cGrass1 : cGrass2);
                    canvas.drawRect(Skia.XYWHRect(x, y, texTileSize, texTileSize), paint);
                    break;
                case TileType.sidewalk:
                    paint.setColor(alt ? cSidewalk1 : cSidewalk2);
                    canvas.drawRect(Skia.XYWHRect(x, y, texTileSize, texTileSize), paint);
                    paint.setColor(cSidewalkEdge);
                    canvas.drawRect(Skia.XYWHRect(x, y, texTileSize, 2), paint);
                    break;
                case TileType.asphalt:
                case TileType.intersection:
                    paint.setColor(alt ? cAsphalt1 : cAsphalt2);
                    canvas.drawRect(Skia.XYWHRect(x, y, texTileSize, texTileSize), paint);
                    break;
                case TileType.centerLineH:
                    paint.setColor(cRoadBase);
                    canvas.drawRect(Skia.XYWHRect(x, y, texTileSize, texTileSize), paint);
                    paint.setColor(cYellow);
                    canvas.drawRect(
                        Skia.XYWHRect(x, y + texTileSize * 0.46, texTileSize, 3.0),
                        paint
                    );
                    break;
                case TileType.centerLineV:
                    paint.setColor(cRoadBase);
                    canvas.drawRect(Skia.XYWHRect(x, y, texTileSize, texTileSize), paint);
                    paint.setColor(cYellow);
                    canvas.drawRect(
                        Skia.XYWHRect(x + texTileSize * 0.46, y, 3.0, texTileSize),
                        paint
                    );
                    break;
                case TileType.crosswalkH:
                    paint.setColor(cRoadBase);
                    canvas.drawRect(Skia.XYWHRect(x, y, texTileSize, texTileSize), paint);
                    paint.setColor(cWhite);
                    canvas.drawRect(Skia.XYWHRect(x + 6, y + 2, 6, texTileSize - 4), paint);
                    canvas.drawRect(Skia.XYWHRect(x + 20, y + 2, 6, texTileSize - 4), paint);
                    break;
                case TileType.crosswalkV:
                    paint.setColor(cRoadBase);
                    canvas.drawRect(Skia.XYWHRect(x, y, texTileSize, texTileSize), paint);
                    paint.setColor(cWhite);
                    canvas.drawRect(Skia.XYWHRect(x + 2, y + 6, texTileSize - 4, 6), paint);
                    canvas.drawRect(Skia.XYWHRect(x + 2, y + 20, texTileSize - 4, 6), paint);
                    break;
                case TileType.laneLineH:
                    paint.setColor(cRoadBase);
                    canvas.drawRect(Skia.XYWHRect(x, y, texTileSize, texTileSize), paint);
                    paint.setColor(cWhite);
                    canvas.drawRect(
                        Skia.XYWHRect(x + 4, y + texTileSize * 0.47, texTileSize - 8, 2.5),
                        paint
                    );
                    break;
                case TileType.laneLineV:
                    paint.setColor(cRoadBase);
                    canvas.drawRect(Skia.XYWHRect(x, y, texTileSize, texTileSize), paint);
                    paint.setColor(cWhite);
                    canvas.drawRect(
                        Skia.XYWHRect(x + texTileSize * 0.47, y + 4, 2.5, texTileSize - 8),
                        paint
                    );
                    break;
            }
        }
    }

    const picture = recorder.finishRecordingAsPicture();
    const surface = Skia.Surface.MakeOffscreen(width, height)!;
    surface.getCanvas().drawPicture(picture);
    const rawImg = surface.makeImageSnapshot();
    const image = rawImg.makeNonTextureImage ? rawImg.makeNonTextureImage() : rawImg;  
    const shader = image.makeShaderOptions(
        0, // TileMode.Clamp
        0, // TileMode.Clamp
        1, // FilterMode.Linear
        0  // MipmapMode.None
      );    
    return { image, shader };

}

// 2. Pre-bake Minimap (matches rendering.dart)
export function bakeMiniMapPicture(params: {
    worldGrid: TileType[][];
    worldProps: WorldProp[];
    mapRows: number;
    mapCols: number;
    tileSize: number;
    miniMapSize?: number;
  }): SkPicture {
    const Skia = getSkia();
    const {
    // ... rest of function unchanged  
        worldGrid,
        worldProps,
        mapRows,
        mapCols,
        tileSize,
        miniMapSize = 150,
    } = params;

    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(
        Skia.XYWHRect(0, 0, miniMapSize, miniMapSize)
    );
    const cellW = miniMapSize / mapCols;
    const cellH = miniMapSize / mapRows;
    const sidewalkPaint = makePaint('#9E9E9E');
    const roadPaint = makePaint('#FFFFFF', 0.7);
    const bldgPaint = makePaint('#FF8A65');

    for (let r = 0; r < mapRows; r++) {
        for (let c = 0; c < mapCols; c++) {
            const t = worldGrid[r][c];
            if (t === TileType.grass) continue;
            canvas.drawRect(
                Skia.XYWHRect(c * cellW, r * cellH, cellW + 0.5, cellH + 0.5),
                t === TileType.sidewalk ? sidewalkPaint : roadPaint
            );
        }
    }

    for (const prop of worldProps) {
        if (
            prop.kind !== PropKind.trafficLight &&
            prop.kind !== PropKind.stopSign &&
            prop.kind !== PropKind.speedLimitSign &&
            prop.kind !== PropKind.oneWaySign &&
            prop.kind !== PropKind.noUTurnSign &&
            prop.kind !== PropKind.schoolZoneSign &&
            prop.kind !== PropKind.pedestrianCrossingSign &&
            prop.kind !== PropKind.tree
        ) {
            const mx = (prop.worldX / (mapCols * tileSize)) * miniMapSize;
            const my = (prop.worldY / (mapRows * tileSize)) * miniMapSize;
            canvas.drawRect(Skia.XYWHRect(mx - 1.75, my - 1.75, 3.5, 3.5), bldgPaint);
        }
    }

    return recorder.finishRecordingAsPicture();
}

function recordPicture(
    w: number,
    h: number,
    draw: (canvas: any) => void
  ): SkPicture {
    const Skia = getSkia();
    const rec = Skia.PictureRecorder();
    const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, w, h));
    draw(canvas);
    return rec.finishRecordingAsPicture();
  }
  


// 3. Bake all structures, player car, pedestrians, and AI vehicles
export function bakeAllGameAssets(params: {
    worldGrid: TileType[][];
    worldProps: WorldProp[];
    mapRows: number;
    mapCols: number;
    tileSize: number;
  }): BakedGameAssets {
    const Skia = getSkia();
    const { image: worldTexture, shader: worldShader } = bakeWorldTexture({
        worldGrid: params.worldGrid,
        mapRows: params.mapRows,
        mapCols: params.mapCols,
        texTileSize: 32,
    });

    const miniMapPicture = bakeMiniMapPicture(params);

    // Player Car (240x150 behind-the-car sprite matching car.dart)
    const playerCarPicture = recordPicture(240, 150, (c) => {
        const w = 240;
        const h = 150;
        const body = makePaint('#0288D1');
        const mid = makePaint('#0273B2');
        const dark = makePaint('#015C8E');
        const hi = makePaint('#48A9DF');
        const tire = makePaint('#141414');
        const bumper = makePaint('#263238');
        const glass = makePaint('#1C262B');

        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(20, h - 34, 34, 28), 6, 6), tire);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(w - 54, h - 34, 34, 28), 6, 6), tire);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(16, 56, 22, 13), 4, 4), dark);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(w - 38, 56, 22, 13), 4, 4), dark);

        const cabin = Skia.PathBuilder.Make()
            .moveTo(52, 22)
            .lineTo(w - 52, 22)
            .lineTo(w - 34, 66)
            .lineTo(34, 66)
            .close()
            .build();
        c.drawPath(cabin, mid);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(56, 20, w - 112, 7), 4, 4), hi);

        const win = Skia.PathBuilder.Make()
            .moveTo(58, 28)
            .lineTo(w - 58, 28)
            .lineTo(w - 43, 62)
            .lineTo(43, 62)
            .close()
            .build();
        c.drawPath(win, glass);

        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(28, 60, w - 56, 8), 3, 3), dark);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(18, 65, w - 36, h - 83), 14, 14), body);
        c.drawRect(Skia.XYWHRect(30, 67, w - 60, 4), hi);

        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(w * 0.5 - 27, 85, 54, 22), 4, 4), dark);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(w * 0.5 - 23, 88, 46, 16), 2, 2), makePaint('#FFFFFF'));

        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(16, h - 24, w - 32, 16), 6, 6), bumper);
        const exh = makePaint('#90A4AE');
        c.drawCircle(52, h - 14, 5.5, exh);
        c.drawCircle(w - 52, h - 14, 5.5, exh);

        const housing = makePaint('#7F0000');
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(26, 76, 42, 16), 4, 4), housing);
        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(w - 68, 76, 42, 16), 4, 4), housing);
    });
    // Structure Sprites (matching houses.dart, shops.dart, buildings.dart)
    const propPictures: Partial<Record<PropKind, SkPicture>> = {};
    propPictures[PropKind.house] = recordPicture(240, 200, (c) => {
        const roof = Skia.PathBuilder.Make()
            .moveTo(10, 85)
            .lineTo(120, 12)
            .lineTo(230, 85)
            .close()
            .build();

        c.drawPath(roof, makePaint('#C62828'));
        c.drawPath(roof, makeStrokePaint('#8E0000', 4));
        c.drawRect(Skia.XYWHRect(28, 85, 184, 115), makePaint('#FFF8E1'));
        c.drawRect(Skia.XYWHRect(28, 85, 184, 115), makeStrokePaint('#BCAAA4', 3));
        c.drawRect(Skia.XYWHRect(102, 130, 36, 70), makePaint('#6D4C41'));
        for (const wx of [46, 154]) {
            c.drawRect(Skia.XYWHRect(wx, 110, 40, 40), makePaint('#81D4FA'));
            c.drawRect(Skia.XYWHRect(wx, 110, 40, 40), makeStrokePaint('#4E342E', 3));
        }
    });
    propPictures[PropKind.tree] = recordPicture(140, 180, (c) => {
        c.drawRect(Skia.XYWHRect(58, 105, 24, 75), makePaint('#5D4037'));
        c.drawCircle(70, 78, 52, makePaint('#1B5E20'));
        c.drawCircle(52, 66, 38, makePaint('#2E7D32'));
        c.drawCircle(86, 62, 36, makePaint('#388E3C'));
    });
    propPictures[PropKind.shop] = recordPicture(280, 190, (c) => {
        c.drawRect(Skia.XYWHRect(16, 20, 248, 170), makePaint('#ECEFF1'));
        c.drawRect(Skia.XYWHRect(10, 12, 260, 18), makePaint('#37474F'));
        for (let i = 0; i < 8; i++) {
            c.drawRect(
                Skia.XYWHRect(16 + i * 31, 88, 31, 24),
                makePaint(i % 2 === 0 ? '#1565C0' : '#FFFFFF')
            );
        }
        c.drawRect(Skia.XYWHRect(32, 118, 85, 55), makePaint('#80DEEA'));
        c.drawRect(Skia.XYWHRect(163, 118, 85, 55), makePaint('#80DEEA'));
        c.drawRect(Skia.XYWHRect(125, 118, 30, 72), makePaint('#455A64'));
    });
    propPictures[PropKind.apartment] = recordPicture(320, 380, (c) => {
        c.drawRect(Skia.XYWHRect(20, 20, 280, 360), makePaint('#90A4AE'));
        c.drawRect(Skia.XYWHRect(14, 12, 292, 16), makePaint('#455A64'));
        for (let floor = 0; floor < 4; floor++) {
            for (let col = 0; col < 4; col++) {
                const lit = (floor + col) % 3 === 0;
                c.drawRect(
                    Skia.XYWHRect(40 + col * 64, 46 + floor * 66, 42, 42),
                    makePaint(lit ? '#FFF59D' : '#37474F')
                );
            }
        }
        c.drawRect(Skia.XYWHRect(134, 318, 52, 62), makePaint('#263238'));
    });
    propPictures[PropKind.hospital] = recordPicture(580, 340, (c) => {
        c.drawRect(Skia.XYWHRect(20, 40, 540, 300), makePaint('#FAFAFA'));
        c.drawRect(Skia.XYWHRect(14, 30, 552, 16), makePaint('#0277BD'));
        const wing = makePaint('#ECEFF1');
        c.drawRect(Skia.XYWHRect(20, 46, 130, 294), wing);
        c.drawRect(Skia.XYWHRect(430, 46, 130, 294), wing);
        const cross = makePaint('#D32F2F');
        c.drawRect(Skia.XYWHRect(280, 52, 20, 48), cross);
        c.drawRect(Skia.XYWHRect(266, 66, 48, 20), cross);
        const win = makePaint('#B3E5FC');
        for (let floor = 0; floor < 3; floor++) {
            for (let col = 0; col < 7; col++) {
                c.drawRect(Skia.XYWHRect(44 + col * 73, 114 + floor * 54, 50, 36), win);
            }
        }
        c.drawRect(Skia.XYWHRect(210, 280, 160, 60), makePaint('#0288D1'));
        c.drawRect(Skia.XYWHRect(246, 296, 88, 44), makePaint('#E1F5FE'));
    });
    propPictures[PropKind.school] = recordPicture(340, 390, (c) => {
        c.drawRect(Skia.XYWHRect(20, 44, 300, 346), makePaint('#FFECB3'));
        c.drawRect(Skia.XYWHRect(12, 34, 316, 14), makePaint('#5D4037'));
        c.drawRect(Skia.XYWHRect(136, 8, 68, 36), makePaint('#FFE082'));
        c.drawCircle(170, 26, 14, makePaint('#FFFFFF'));
        c.drawCircle(170, 26, 14, makeStrokePaint('#3E2723', 2.5));
        const win = makePaint('#81D4FA');
        for (let floor = 0; floor < 3; floor++) {
            for (let col = 0; col < 4; col++) {
                c.drawRect(Skia.XYWHRect(42 + col * 68, 68 + floor * 78, 46, 50), win);
            }
        }
        c.drawRect(Skia.XYWHRect(134, 318, 72, 72), makePaint('#6D4C41'));
    });
    propPictures[PropKind.schoolSmall] = recordPicture(280, 210, (c) => {
        c.drawRect(Skia.XYWHRect(20, 54, 240, 156), makePaint('#FFECB3'));
        const roof = Skia.PathBuilder.Make()
            .moveTo(10, 54)
            .lineTo(140, 14)
            .lineTo(270, 54)
            .close()
            .build();
        c.drawPath(roof, makePaint('#5D4037'));
        c.drawCircle(140, 78, 15, makePaint('#FFFFFF'));
        c.drawCircle(140, 78, 15, makeStrokePaint('#3E2723', 2.5));
        const win = makePaint('#81D4FA');
        c.drawRect(Skia.XYWHRect(40, 108, 46, 42), win);
        c.drawRect(Skia.XYWHRect(194, 108, 46, 42), win);
        c.drawRect(Skia.XYWHRect(114, 146, 52, 64), makePaint('#6D4C41'));
    });
    propPictures[PropKind.hotel] = recordPicture(360, 520, (c) => {
        c.drawRect(Skia.XYWHRect(24, 32, 312, 488), makePaint('#37474F'));
        c.drawRect(Skia.XYWHRect(16, 20, 328, 18), makePaint('#FFB300'));
        c.drawRect(Skia.XYWHRect(132, 8, 96, 14), makePaint('#FFCA28'));
        for (let floor = 0; floor < 6; floor++) {
            for (let col = 0; col < 4; col++) {
                const lit = (floor + col) % 2 === 0;
                c.drawRect(
                    Skia.XYWHRect(48 + col * 72, 56 + floor * 64, 46, 42),
                    makePaint(lit ? '#FFE082' : '#546E7A')
                );
            }
        }
        c.drawRect(Skia.XYWHRect(126, 456, 108, 64), makePaint('#FFA000'));
        c.drawRect(Skia.XYWHRect(156, 474, 48, 46), makePaint('#C62828'));
    });
    // Pedestrian NPC Frames (4 outfits x 2 walking frames)
    const shirtColors = ['#E53935', '#1E88E5', '#FDD835', '#8E24AA'];
    const pantsColors = ['#263238', '#1A237E', '#3E2723', '#37474F'];
    const npcFrames: [SkPicture, SkPicture][] = shirtColors.map((shirt, idx) => {
        const pants = pantsColors[idx];
        const makeFrame = (stepLeft: boolean) =>
            recordPicture(64, 110, (c) => {
                const legP = makePaint(pants);
                c.drawRRect(Skia.RRectXY(Skia.XYWHRect(20, 64, 10, stepLeft ? 34 : 42), 4, 4), legP);
                c.drawRRect(Skia.RRectXY(Skia.XYWHRect(34, 64, 10, stepLeft ? 42 : 34), 4, 4), legP);
                c.drawRRect(Skia.RRectXY(Skia.XYWHRect(18, 32, 28, 36), 6, 6), makePaint(shirt));
                const skin = makePaint('#FFCC80');
                c.drawRRect(Skia.RRectXY(Skia.XYWHRect(10, stepLeft ? 38 : 32, 7, 26), 3, 3), skin);
                c.drawRRect(Skia.RRectXY(Skia.XYWHRect(47, stepLeft ? 32 : 38, 7, 26), 3, 3), skin);
                c.drawCircle(32, 18, 12, skin);
                c.drawArc(Skia.XYWHRect(19.5, 3.5, 25, 25), 180, 180, true, makePaint('#3E2723'));
            });
        return [makeFrame(true), makeFrame(false)];
    });
    // AI Traffic Vehicles (Sedans & Jeepneys in rear/front/side views)
    const carColors = ['#D32F2F', '#1976D2', '#FBC02D', '#388E3C', '#7B1FA2', '#F57C00', '#ECEFF1'];
    const trafficSprites: Record<string, SkPicture> = {};
    const types: VehicleBodyType[] = ['sedan', 'jeepney'];
    const views: ('rear' | 'front' | 'side')[] = ['rear', 'front', 'side'];
    for (let ci = 0; ci < carColors.length; ci++) {
        for (const type of types) {
            for (const view of views) {
                const isSide = view === 'side';
                const isJeepney = type === 'jeepney';
                const imgW = isSide ? (isJeepney ? 170 : 140) : isJeepney ? 104 : 96;
                const imgH = isJeepney ? 92 : 76;
                const key = `${ci}-${type}-${view}`;
                trafficSprites[key] = recordPicture(imgW, imgH, (c) => {
                    const body = makePaint(carColors[ci]);
                    const glass = makePaint('#263238');
                    const tire = makePaint('#151515');
                    const rim = makePaint('#B0BEC5');
                    const bumper = makePaint('#37474F');
                    if (isSide) {
                        const wheelR = isJeepney ? 12 : 11;
                        const chassisBottom = imgH - wheelR * 0.85;
                        const chassisTop = isJeepney ? imgH * 0.44 : imgH * 0.48;
                        const roofTop = isJeepney ? imgH * 0.14 : imgH * 0.2;
                        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(6, chassisTop, imgW - 12, chassisBottom - chassisTop), 8, 8), body);
                        const cabinLeft = isJeepney ? 26 : imgW * 0.22;
                        const cabinRight = isJeepney ? imgW - 10 : imgW * 0.8;
                        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(cabinLeft, roofTop, cabinRight - cabinLeft, chassisTop - roofTop + 4), 7, 7), body);
                        if (isJeepney) {
                            c.drawRRect(Skia.RRectXY(Skia.XYWHRect(cabinLeft + 4, roofTop + 5, 20, chassisTop - roofTop - 5), 3, 3), glass);
                            for (let wx = cabinLeft + 32; wx < cabinRight - 18; wx += 22) {
                                c.drawRect(Skia.XYWHRect(wx, roofTop + 6, 16, chassisTop - roofTop - 7), glass);
                            }
                            c.drawRect(Skia.XYWHRect(14, chassisTop + 10, imgW - 28, 5), makePaint('#D32F2F'));
                        } else {
                            c.drawRRect(Skia.RRectXY(Skia.XYWHRect(cabinLeft + 5, roofTop + 5, cabinRight - cabinLeft - 10, chassisTop - roofTop - 5), 4, 4), glass);
                        }
                        c.drawRect(Skia.XYWHRect(5, chassisTop + 5, 5, 7), makePaint('#FFF59D'));
                        c.drawRect(Skia.XYWHRect(imgW - 10, chassisTop + 5, 5, 7), makePaint('#E53935'));
                        for (const wx of [imgW * 0.23, imgW * 0.77]) {
                            c.drawCircle(wx, chassisBottom, wheelR, tire);
                            c.drawCircle(wx, chassisBottom, wheelR * 0.52, rim);
                        }
                    } else {
                        const isFront = view === 'front';
                        const bodyBottom = imgH - 7;
                        const bodyTop = isJeepney ? imgH * 0.4 : imgH * 0.46;
                        const roofTop = isJeepney ? imgH * 0.12 : imgH * 0.18;
                        const roofInset = isJeepney ? 15 : 18;
                        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(10, bodyBottom - 8, 14, 12), 3, 3), tire);
                        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(imgW - 24, bodyBottom - 8, 14, 12), 3, 3), tire);
                        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(roofInset, roofTop, imgW - roofInset * 2, bodyTop - roofTop + 6), 8, 8), body);
                        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(roofInset + 5, roofTop + 5, imgW - (roofInset + 5) * 2, bodyTop - roofTop - 4), 5, 5), glass);
                        if (isJeepney) {
                            c.drawRect(Skia.XYWHRect(imgW * 0.5 - 17, roofTop, 34, 6), makePaint('#FFEB3B'));
                        }
                        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(9, bodyTop, imgW - 18, bodyBottom - bodyTop), 7, 7), body);
                        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(8, bodyBottom - 7, imgW - 16, 7), 3, 3), bumper);
                        const lamp = makePaint(isFront ? '#FFF9C4' : '#D50000');
                        const lampY = bodyTop + (bodyBottom - bodyTop) * 0.36;
                        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(13, lampY, 14, 7), 2, 2), lamp);
                        c.drawRRect(Skia.RRectXY(Skia.XYWHRect(imgW - 27, lampY, 14, 7), 2, 2), lamp);
                    }
                });
            }
        }
    }
    return { worldTexture, worldShader, miniMapPicture, playerCarPicture, propPictures, npcFrames, trafficSprites };
}