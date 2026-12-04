import {
    PropKind,
    RoadMarkingZone,
    TileType,
    WorldProp,
} from './mode7Engine';
import { PedestrianNpc } from './npcManager';
import { RectBox } from './scenarioManager';
import {
    getActiveSignal
} from './trafficLight';

export type VehicleBodyType = 'sedan' | 'jeepney';

export interface NpcVehicle {
    worldX: number;
    worldY: number;
    angle: number; // Radians: 0 = East, pi/2 = South, pi = West, -pi/2 = North
    speed: number;
    colorIndex: number;
    bodyType: VehicleBodyType;
    turnCooldown: number;
    hasTurnedInIntersection: boolean;
    npcWaitTimer: number;
    deadlockBypassTimer: number;
}

interface BorderEntrance {
    x: number;
    y: number;
    angle: number;
}

function pointInBox(
    x: number,
    y: number,
    box: { x: number; y: number; width: number; height: number }
): boolean {
    return (
        x >= box.x &&
        x <= box.x + box.width &&
        y >= box.y &&
        y <= box.y + box.height
    );
}

export class NpcTrafficManager {
    readonly vehicles: NpcVehicle[] = [];
    private borderEntrances: BorderEntrance[] = [];

    private isDrivableRoad(t: TileType): boolean {
        return (
            t === TileType.asphalt ||
            t === TileType.centerLineH ||
            t === TileType.centerLineV ||
            t === TileType.laneLineH ||
            t === TileType.laneLineV ||
            t === TileType.intersection ||
            t === TileType.crosswalkH ||
            t === TileType.crosswalkV
        );
    }

    private getRoadZoneAt(
        wx: number,
        wy: number,
        roadZones: RoadMarkingZone[],
        strictOrientationHeading?: number
    ): RoadMarkingZone | null {
        for (const z of roadZones) {
            if (pointInBox(wx, wy, z.bounds)) {
                if (strictOrientationHeading !== undefined) {
                    const headingHoriz =
                        Math.abs(Math.cos(strictOrientationHeading)) >
                        Math.abs(Math.sin(strictOrientationHeading));
                    if (z.isHorizontal !== headingHoriz) continue;
                }
                return z;
            }
        }
        return null;
    }

    private getRotundaCircle(rotundaRect: RectBox): {
        cx: number;
        cy: number;
        innerRadius: number;
        outerRadius: number;
    } {
        // In city_map.tmx, zone_rotunda includes a south-west approach tail;
        // the circular roundabout ring sits in the upper-right section of the polygon.
        const outerRadius = 490.0;
        const innerRadius = 250.0;
        const cx = rotundaRect.x + rotundaRect.width - outerRadius;
        const cy = rotundaRect.y + outerRadius;
        return { cx, cy, innerRadius, outerRadius };
    }

    private isInsideRotundaRing(
        wx: number,
        wy: number,
        rotundaRect?: RectBox
    ): boolean {
        if (!rotundaRect) return false;
        const { cx, cy, innerRadius, outerRadius } =
            this.getRotundaCircle(rotundaRect);
        const dist = Math.hypot(wx - cx, wy - cy);
        return dist >= innerRadius && dist <= outerRadius;
    }


    private isValidLaneForHeading(
        wx: number,
        wy: number,
        heading: number,
        params: {
            roadZones: RoadMarkingZone[];
            worldGrid: TileType[][];
            mapRows: number;
            mapCols: number;
            tileSize: number;
        }
    ): boolean {
        const { roadZones, worldGrid, mapRows, mapCols, tileSize } = params;
        const zone = this.getRoadZoneAt(wx, wy, roadZones, heading);
        if (zone) {
            if (!zone.isTwoWay && zone.oneWayAngle !== undefined) {
                const dot =
                    Math.cos(heading) * Math.cos(zone.oneWayAngle) +
                    Math.sin(heading) * Math.sin(zone.oneWayAngle);
                return dot > 0.7;
            }
            const centerX = zone.bounds.x + zone.bounds.width * 0.5;
            const centerY = zone.bounds.y + zone.bounds.height * 0.5;
            if (zone.isHorizontal) {
                return Math.cos(heading) > 0 ? wy >= centerY : wy <= centerY;
            } else {
                return Math.sin(heading) > 0 ? wx <= centerX : wx >= centerX;
            }
        }
        const col = Math.max(1, Math.min(mapCols - 2, Math.floor(wx / tileSize)));
        const row = Math.max(1, Math.min(mapRows - 2, Math.floor(wy / tileSize)));
        return this.isRightHandLaneTile(col, row, heading, {
            worldGrid,
            mapRows,
            mapCols,
        });
    }

    private alignToRoadZone(
        wx: number,
        wy: number,
        heading: number,
        params: {
            roadZones: RoadMarkingZone[];
            worldGrid: TileType[][];
            mapRows: number;
            mapCols: number;
            tileSize: number;
        }
    ): { x: number; y: number } {
        const { roadZones, worldGrid, mapRows, mapCols, tileSize } = params;
        const zone = this.getRoadZoneAt(wx, wy, roadZones, heading);
        if (zone) {
            const centerX = zone.bounds.x + zone.bounds.width * 0.5;
            const centerY = zone.bounds.y + zone.bounds.height * 0.5;
            if (zone.isTwoWay) {
                if (zone.isHorizontal) {
                    const halfH = zone.bounds.height * 0.25;
                    const targetY =
                        Math.cos(heading) > 0 ? centerY + halfH : centerY - halfH;
                    return { x: wx, y: targetY };
                } else {
                    const halfW = zone.bounds.width * 0.25;
                    const targetX =
                        Math.sin(heading) > 0 ? centerX - halfW : centerX + halfW;
                    return { x: targetX, y: wy };
                }
            } else {
                if (zone.isHorizontal) {
                    const clampedY = Math.max(
                        zone.bounds.y + tileSize * 0.5,
                        Math.min(zone.bounds.y + zone.bounds.height - tileSize * 0.5, wy)
                    );
                    return { x: wx, y: clampedY };
                } else {
                    const clampedX = Math.max(
                        zone.bounds.x + tileSize * 0.5,
                        Math.min(zone.bounds.x + zone.bounds.width - tileSize * 0.5, wx)
                    );
                    return { x: clampedX, y: wy };
                }
            }
        }
        return this.snapToRightHandLane(wx, wy, heading, {
            worldGrid,
            mapRows,
            mapCols,
            tileSize,
        });
    }

    private isRightHandLaneTile(
        col: number,
        row: number,
        heading: number,
        params: {
            worldGrid: TileType[][];
            mapRows: number;
            mapCols: number;
        }
    ): boolean {
        const { worldGrid, mapRows, mapCols } = params;
        if (row < 1 || row >= mapRows - 1 || col < 1 || col >= mapCols - 1) {
            return false;
        }
        const here = worldGrid[row][col];
        if (!this.isDrivableRoad(here)) return false;

        const movingHorizontally =
            Math.abs(Math.cos(heading)) > Math.abs(Math.sin(heading));
        const expectedCenterLine = movingHorizontally
            ? TileType.centerLineH
            : TileType.centerLineV;
        if (here === expectedCenterLine) return false;

        const rightDc = Math.round(-Math.sin(heading));
        const rightDr = Math.round(Math.cos(heading));
        const leftDc = -rightDc;
        const leftDr = -rightDr;

        for (let step = 1; step <= 4; step++) {
            const rc = col + rightDc * step;
            const rr = row + rightDr * step;
            if (rr >= 0 && rr < mapRows && rc >= 0 && rc < mapCols) {
                if (worldGrid[rr][rc] === expectedCenterLine) return false;
            }
        }
        for (let step = 1; step <= 4; step++) {
            const lc = col + leftDc * step;
            const lr = row + leftDr * step;
            if (lr >= 0 && lr < mapRows && lc >= 0 && lc < mapCols) {
                if (worldGrid[lr][lc] === expectedCenterLine) return true;
            }
        }
        return false;
    }

    private snapToRightHandLane(
        wx: number,
        wy: number,
        heading: number,
        params: {
            worldGrid: TileType[][];
            mapRows: number;
            mapCols: number;
            tileSize: number;
        }
    ): { x: number; y: number } {
        const { worldGrid, mapRows, mapCols, tileSize } = params;
        const col = Math.max(1, Math.min(mapCols - 2, Math.floor(wx / tileSize)));
        const row = Math.max(1, Math.min(mapRows - 2, Math.floor(wy / tileSize)));
        const rightDc = Math.round(-Math.sin(heading));
        const rightDr = Math.round(Math.cos(heading));

        for (const step of [0, 1, -1, 2, -2, 3, -3]) {
            const tc = col + rightDc * step;
            const tr = row + rightDr * step;
            if (
                this.isRightHandLaneTile(tc, tr, heading, {
                    worldGrid,
                    mapRows,
                    mapCols,
                })
            ) {
                const tileCenterX = tc * tileSize + tileSize * 0.5;
                const tileCenterY = tr * tileSize + tileSize * 0.5;
                const movingHorizontally =
                    Math.abs(Math.cos(heading)) > Math.abs(Math.sin(heading));
                return movingHorizontally
                    ? { x: wx, y: tileCenterY }
                    : { x: tileCenterX, y: wy };
            }
        }
        return { x: wx, y: wy };
    }

    private getRotundaSmoothCcwAngle(
        wx: number,
        wy: number,
        rotunda: RectBox
    ): number {
        const { cx, cy, innerRadius, outerRadius } =
            this.getRotundaCircle(rotunda);
        const dx = wx - cx;
        const dy = wy - cy;
        const r = Math.max(1.0, Math.sqrt(dx * dx + dy * dy));

        // Middle of the paved circular asphalt ring (~370px from center)
        const idealRadius = (innerRadius + outerRadius) * 0.5;
        const radialError = r - idealRadius;
        const tx = dy / r;
        const ty = -dx / r;
        const inwardPull = Math.max(
            -0.8,
            Math.min(0.8, radialError / 90.0)
        );
        const vx = tx - (dx / r) * inwardPull;
        const vy = ty - (dy / r) * inwardPull;
        return Math.atan2(vy, vx);
    }


    private isAtIntersection(
        col: number,
        row: number,
        heading: number,
        params: {
            worldGrid: TileType[][];
            mapRows: number;
            mapCols: number;
        }
    ): boolean {
        const { worldGrid, mapRows, mapCols } = params;
        if (row < 3 || row >= mapRows - 3 || col < 3 || col >= mapCols - 3) {
            return false;
        }
        const rightDc = Math.round(-Math.sin(heading));
        const rightDr = Math.round(Math.cos(heading));
        const roadOnRight = this.isDrivableRoad(
            worldGrid[row + rightDr * 2][col + rightDc * 2]
        );
        const roadOnLeft = this.isDrivableRoad(
            worldGrid[row - rightDr * 2][col - rightDc * 2]
        );
        return roadOnRight && roadOnLeft;
    }

    private findNearestDrivableTileCenter(
        wx: number,
        wy: number,
        params: {
            worldGrid: TileType[][];
            mapRows: number;
            mapCols: number;
            tileSize: number;
        }
    ): { x: number; y: number } | null {
        const { worldGrid, mapRows, mapCols, tileSize } = params;
        const baseCol = Math.max(1, Math.min(mapCols - 2, Math.floor(wx / tileSize)));
        const baseRow = Math.max(1, Math.min(mapRows - 2, Math.floor(wy / tileSize)));
        let best: { x: number; y: number } | null = null;
        let bestDist = Infinity;

        for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
                const r = baseRow + dr;
                const c = baseCol + dc;
                if (r < 1 || r >= mapRows - 1 || c < 1 || c >= mapCols - 1) continue;
                if (this.isDrivableRoad(worldGrid[r][c])) {
                    const cx = c * tileSize + tileSize * 0.5;
                    const cy = r * tileSize + tileSize * 0.5;
                    const d = Math.hypot(cx - wx, cy - wy);
                    if (d < bestDist) {
                        bestDist = d;
                        best = { x: cx, y: cy };
                    }
                }
            }
        }
        return best;
    }
    private buildBorderEntrances(params: {
        worldGrid: TileType[][];
        mapRows: number;
        mapCols: number;
        tileSize: number;
        roadZones: RoadMarkingZone[];
    }): void {
        const { worldGrid, mapRows, mapCols, tileSize, roadZones } = params;
        this.borderEntrances = [];
        const tryAddBorderTile = (r: number, c: number, inwardHeading: number) => {
            if (r < 0 || r >= mapRows || c < 0 || c >= mapCols) return;
            if (!this.isDrivableRoad(worldGrid[r][c])) return;
            const wx = c * tileSize + tileSize * 0.5;
            const wy = r * tileSize + tileSize * 0.5;
            const testX = wx + Math.cos(inwardHeading) * (tileSize * 2.0);
            const testY = wy + Math.sin(inwardHeading) * (tileSize * 2.0);
            const tc = Math.max(1, Math.min(mapCols - 2, Math.floor(testX / tileSize)));
            const tr = Math.max(1, Math.min(mapRows - 2, Math.floor(testY / tileSize)));
            if (
                this.isDrivableRoad(worldGrid[tr][tc]) &&
                this.isValidLaneForHeading(testX, testY, inwardHeading, {
                    roadZones,
                    worldGrid,
                    mapRows,
                    mapCols,
                    tileSize,
                })
            ) {
                const aligned = this.alignToRoadZone(testX, testY, inwardHeading, {
                    roadZones,
                    worldGrid,
                    mapRows,
                    mapCols,
                    tileSize,
                });
                const spawnX =
                    inwardHeading === 0.0 || inwardHeading === Math.PI ? wx : aligned.x;
                const spawnY =
                    inwardHeading === Math.PI / 2 || inwardHeading === -Math.PI / 2
                        ? wy
                        : aligned.y;
                this.borderEntrances.push({
                    x: spawnX,
                    y: spawnY,
                    angle: inwardHeading,
                });
            }
        };
        for (let c = 2; c < mapCols - 2; c++) tryAddBorderTile(1, c, Math.PI / 2);
        for (let c = 2; c < mapCols - 2; c++)
            tryAddBorderTile(mapRows - 2, c, -Math.PI / 2);
        for (let r = 2; r < mapRows - 2; r++) tryAddBorderTile(r, 1, 0.0);
        for (let r = 2; r < mapRows - 2; r++)
            tryAddBorderTile(r, mapCols - 2, Math.PI);
    }
    private teleportToBorderEntrance(
        v: NpcVehicle,
        playerX: number,
        playerY: number
    ): boolean {
        if (this.borderEntrances.length === 0) return false;
        const candidates = [...this.borderEntrances];
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }
        for (const entry of candidates) {
            if (Math.hypot(entry.x - playerX, entry.y - playerY) < 420) continue;
            if (
                this.vehicles.some(
                    (other) =>
                        other !== v &&
                        Math.hypot(other.worldX - entry.x, other.worldY - entry.y) < 220
                )
            ) {
                continue;
            }
            v.worldX = entry.x;
            v.worldY = entry.y;
            v.angle = entry.angle;
            v.speed = 130.0;
            v.turnCooldown = 1.5;
            v.hasTurnedInIntersection = false;
            v.npcWaitTimer = 0.0;
            v.deadlockBypassTimer = 0.0;
            return true;
        }
        return false;
    }
    spawnTraffic(params: {
        worldGrid: TileType[][];
        mapRows: number;
        mapCols: number;
        tileSize: number;
        playerX: number;
        playerY: number;
        roadZones?: RoadMarkingZone[];
        count?: number;
    }): void {
        const {
            worldGrid,
            mapRows,
            mapCols,
            tileSize,
            playerX,
            playerY,
            roadZones = [],
            count = 45,
        } = params;
        this.vehicles.length = 0;
        this.buildBorderEntrances({
            worldGrid,
            mapRows,
            mapCols,
            tileSize,
            roadZones,
        });
        const dirs = [0.0, Math.PI / 2, Math.PI, -Math.PI / 2];
        const validSpawns: { x: number; y: number; angle: number }[] = [];
        for (let r = 3; r < mapRows - 3; r++) {
            for (let c = 3; c < mapCols - 3; c++) {
                if (!this.isDrivableRoad(worldGrid[r][c])) continue;
                const wx = c * tileSize + tileSize * 0.5;
                const wy = r * tileSize + tileSize * 0.5;
                if (Math.hypot(wx - playerX, wy - playerY) < 450) continue;
                for (const d of dirs) {
                    if (
                        this.isValidLaneForHeading(wx, wy, d, {
                            roadZones,
                            worldGrid,
                            mapRows,
                            mapCols,
                            tileSize,
                        })
                    ) {
                        const aheadC = c + Math.round(Math.cos(d)) * 2;
                        const aheadR = r + Math.round(Math.sin(d)) * 2;
                        if (
                            aheadR >= 2 &&
                            aheadR < mapRows - 2 &&
                            aheadC >= 2 &&
                            aheadC < mapCols - 2 &&
                            this.isDrivableRoad(worldGrid[aheadR][aheadC])
                        ) {
                            validSpawns.push({ x: wx, y: wy, angle: d });
                        }
                    }
                }
            }
        }
        if (validSpawns.length === 0) return;
        for (let i = validSpawns.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [validSpawns[i], validSpawns[j]] = [validSpawns[j], validSpawns[i]];
        }
        for (const s of validSpawns) {
            if (this.vehicles.length >= count) break;
            if (
                this.vehicles.some(
                    (v) => Math.hypot(v.worldX - s.x, v.worldY - s.y) < 260
                )
            ) {
                continue;
            }
            this.vehicles.push({
                worldX: s.x,
                worldY: s.y,
                angle: s.angle,
                speed: 140.0,
                colorIndex: Math.floor(Math.random() * 7),
                bodyType: Math.random() < 0.25 ? 'jeepney' : 'sedan',
                turnCooldown: 0.0,
                hasTurnedInIntersection: false,
                npcWaitTimer: 0.0,
                deadlockBypassTimer: 0.0,
            });
        }
    }
    private snapToCardinal(angle: number): number {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        if (Math.abs(c) > Math.abs(s)) {
            return c >= 0 ? 0.0 : Math.PI;
        } else {
            return s >= 0 ? Math.PI / 2 : -Math.PI / 2;
        }
    }
    update(
        dt: number,
        params: {
            worldGrid: TileType[][];
            mapRows: number;
            mapCols: number;
            tileSize: number;
            getTileAtWorld: (wx: number, wy: number) => TileType;
            worldProps: WorldProp[];
            scenarioZones: Record<string, RectBox>;
            signalTimer: number;
            playerX: number;
            playerY: number;
            pedestrians?: PedestrianNpc[];
            roadZones?: RoadMarkingZone[];
        }
    ): void {
        const {
            worldGrid,
            mapRows,
            mapCols,
            tileSize,
            getTileAtWorld,
            worldProps,
            scenarioZones,
            signalTimer,
            playerX,
            playerY,
            pedestrians = [],
            roadZones = [],
        } = params;
        if (this.borderEntrances.length === 0) {
            this.buildBorderEntrances({
                worldGrid,
                mapRows,
                mapCols,
                tileSize,
                roadZones,
            });
        }
        const rotundaZone = scenarioZones.zone_rotunda;
        for (const v of this.vehicles) {
            if (v.turnCooldown > 0) v.turnCooldown -= dt;
            if (v.deadlockBypassTimer > 0) v.deadlockBypassTimer -= dt;
            const curCol = Math.floor(v.worldX / tileSize);
            const curRow = Math.floor(v.worldY / tileSize);
            const atMapEdge =
                (curCol <= 1 && Math.cos(v.angle) < -0.5) ||
                (curCol >= mapCols - 2 && Math.cos(v.angle) > 0.5) ||
                (curRow <= 1 && Math.sin(v.angle) < -0.5) ||
                (curRow >= mapRows - 2 && Math.sin(v.angle) > 0.5);
            if (atMapEdge) {
                if (this.teleportToBorderEntrance(v, playerX, playerY)) {
                    continue;
                }
            }
            let targetMaxSpeed = 165.0;
            const inRotunda = this.isInsideRotundaRing(
                v.worldX,
                v.worldY,
                rotundaZone
            );
            for (const [zoneId, box] of Object.entries(scenarioZones)) {
                if (pointInBox(v.worldX, v.worldY, box)) {
                    if (zoneId === 'zone_expressway') targetMaxSpeed = 300.0;
                    if (zoneId === 'zone_multilane') targetMaxSpeed = 240.0;
                    if (zoneId === 'zone_rotunda' && inRotunda) targetMaxSpeed = 115.0;
                    if (zoneId === 'zone_school_pedestrian') targetMaxSpeed = 75.0;
                    break;
                }
            }
            let mustStop = false;
            let stoppedForRedLight = false;
            let blockedByNpc = false;
            // 1. Stop for Red/Yellow Traffic Lights facing this vehicle (supports both near-side and far-side intersection poles)
            for (const prop of worldProps) {
                if (prop.kind !== PropKind.trafficLight) continue;

                const facingAngle = prop.facingAngle ?? 0;
                const faceX = Math.cos(facingAngle);
                const faceY = Math.sin(facingAngle);

                // Car must be driving opposite to the direction the traffic light faces
                const headingDot =
                    Math.cos(v.angle) * faceX + Math.sin(v.angle) * faceY;
                if (headingDot > -0.75) continue;

                const dx = v.worldX - prop.worldX;
                const dy = v.worldY - prop.worldY;
                const forwardDistFromPole = dx * faceX + dy * faceY;
                const lateralDist = Math.abs(dx * -faceY + dy * faceX);

                // Must be in the road lanes controlled by this pole
                if (lateralDist > 380) continue;

                const signal = getActiveSignal(
                    signalTimer,
                    prop.isHorizontalRoad ?? true
                );

                if (signal === 'red' || signal === 'yellow') {
                    // Stop zone before the crosswalk/stop line:
                    // - Far-side intersection poles sit ~480-660px past the stop line
                    // - Near-side poles sit ~80-250px past the stop line
                    const inFarSideStopZone =
                        forwardDistFromPole >= 470 && forwardDistFromPole <= 670;
                    const inNearSideStopZone =
                        forwardDistFromPole >= 80 && forwardDistFromPole <= 250;

                    if (inFarSideStopZone || inNearSideStopZone) {
                        mustStop = true;
                        stoppedForRedLight = true;
                        break;
                    }
                }
            }
            // 2. Yield to pedestrians ahead
            if (!mustStop) {
                for (const ped of pedestrians) {
                    const dx = ped.worldX - v.worldX;
                    const dy = ped.worldY - v.worldY;
                    const d = Math.hypot(dx, dy);
                    if (d < 120) {
                        const forwardDot =
                            (dx * Math.cos(v.angle) + dy * Math.sin(v.angle)) /
                            Math.max(1.0, d);
                        if (forwardDot > 0.85) {
                            mustStop = true;
                            break;
                        }
                    }
                }
            }
            // 3. Brake for PlayerCar ahead
            if (!mustStop) {
                const toPlayerX = playerX - v.worldX;
                const toPlayerY = playerY - v.worldY;
                const playerDist = Math.hypot(toPlayerX, toPlayerY);
                if (playerDist < 130) {
                    const dot =
                        (toPlayerX * Math.cos(v.angle) + toPlayerY * Math.sin(v.angle)) /
                        Math.max(1.0, playerDist);
                    if (dot > 0.92) mustStop = true;
                }
            }
            // 4. Brake for another NpcVehicle ahead in the same lane
            if (!mustStop && v.deadlockBypassTimer <= 0) {
                for (const other of this.vehicles) {
                    if (other === v) continue;
                    const dx = other.worldX - v.worldX;
                    const dy = other.worldY - v.worldY;
                    const d = Math.hypot(dx, dy);
                    if (d < 125) {
                        const forwardDot =
                            (dx * Math.cos(v.angle) + dy * Math.sin(v.angle)) /
                            Math.max(1.0, d);
                        const sameDirDot =
                            Math.cos(v.angle) * Math.cos(other.angle) +
                            Math.sin(v.angle) * Math.sin(other.angle);
                        if (forwardDot > 0.93 && sameDirDot > 0.8) {
                            mustStop = true;
                            blockedByNpc = true;
                            break;
                        }
                    }
                }
            }
            if (!stoppedForRedLight && blockedByNpc && v.speed < 8.0) {
                v.npcWaitTimer += dt;
                if (v.npcWaitTimer >= 1.8) {
                    v.deadlockBypassTimer = 1.4;
                    v.npcWaitTimer = 0.0;
                    mustStop = false;
                }
            } else {
                v.npcWaitTimer = 0.0;
            }
            // 5. Smooth acceleration or braking
            if (mustStop) {
                v.speed = Math.max(0.0, v.speed - 360.0 * dt);
            } else if (v.speed < targetMaxSpeed) {
                v.speed = Math.min(targetMaxSpeed, v.speed + 180.0 * dt);
            } else {
                v.speed = Math.max(targetMaxSpeed, v.speed - 200.0 * dt);
            }
            // 6. Structured Navigation
            const col = Math.max(
                1,
                Math.min(mapCols - 2, Math.floor(v.worldX / tileSize))
            );
            const row = Math.max(
                1,
                Math.min(mapRows - 2, Math.floor(v.worldY / tileSize))
            );
            const lookAheadX = v.worldX + Math.cos(v.angle) * (tileSize * 0.85);
            const lookAheadY = v.worldY + Math.sin(v.angle) * (tileSize * 0.85);
            const aheadTile = getTileAtWorld(lookAheadX, lookAheadY);
            const atIntersection = this.isAtIntersection(col, row, v.angle, {
                worldGrid,
                mapRows,
                mapCols,
            });
            if (!atIntersection && !inRotunda) {
                v.hasTurnedInIntersection = false;
            }
            const currentZone = this.getRoadZoneAt(
                v.worldX,
                v.worldY,
                roadZones,
                v.angle
            );
            if (
                currentZone &&
                !currentZone.isTwoWay &&
                currentZone.oneWayAngle !== undefined &&
                !inRotunda
            ) {
                v.angle = currentZone.oneWayAngle;
            }
            if (inRotunda && rotundaZone) {
                const smoothCcw = this.getRotundaSmoothCcwAngle(
                    v.worldX,
                    v.worldY,
                    rotundaZone
                );
                const cardinalTangential = this.snapToCardinal(smoothCcw);
                const rightExitAngle = cardinalTangential + Math.PI / 2;
                let exitedRotunda = false;

                const tangentAlignment =
                    Math.cos(smoothCcw) * Math.cos(cardinalTangential) +
                    Math.sin(smoothCcw) * Math.sin(cardinalTangential);

                if (tangentAlignment > 0.85 && v.turnCooldown <= 0) {
                    const { cx, cy, outerRadius } =
                        this.getRotundaCircle(rotundaZone);

                    // Probe 1.5 tiles past the outer curb (outerRadius + 96px) in the exit direction
                    const probeDist = outerRadius + tileSize * 1.5;
                    const exitCheckX = cx + Math.cos(rightExitAngle) * probeDist;
                    const exitCheckY = cy + Math.sin(rightExitAngle) * probeDist;

                    const ec = Math.max(
                        1,
                        Math.min(mapCols - 2, Math.floor(exitCheckX / tileSize))
                    );
                    const er = Math.max(
                        1,
                        Math.min(mapRows - 2, Math.floor(exitCheckY / tileSize))
                    );

                    if (this.isDrivableRoad(worldGrid[er][ec])) {
                        if (Math.random() < 0.65) {
                            const exitLanePos = this.alignToRoadZone(
                                exitCheckX,
                                exitCheckY,
                                rightExitAngle,
                                {
                                    roadZones,
                                    worldGrid,
                                    mapRows,
                                    mapCols,
                                    tileSize,
                                }
                            );

                            const useAligned = this.isDrivableRoad(
                                getTileAtWorld(exitLanePos.x, exitLanePos.y)
                            );
                            v.worldX = useAligned ? exitLanePos.x : exitCheckX;
                            v.worldY = useAligned ? exitLanePos.y : exitCheckY;
                            v.angle = rightExitAngle;
                            v.hasTurnedInIntersection = true;
                            v.turnCooldown = 2.5;
                            exitedRotunda = true;
                        } else {
                            v.turnCooldown = 0.75;
                        }
                    }
                }

                if (!exitedRotunda) {
                    v.angle = smoothCcw;
                }
            } else {
                v.angle = this.snapToCardinal(v.angle);
                if (!this.isDrivableRoad(aheadTile)) {
                    const turnChoices =
                        Math.random() < 0.5
                            ? [v.angle + Math.PI / 2, v.angle - Math.PI / 2]
                            : [v.angle - Math.PI / 2, v.angle + Math.PI / 2];
                    let foundTurn = false;
                    for (const cand of turnChoices) {
                        for (const mult of [2.0, 3.5, 5.0, 6.5]) {
                            const tx = v.worldX + Math.cos(cand) * (tileSize * mult);
                            const ty = v.worldY + Math.sin(cand) * (tileSize * mult);
                            const tc = Math.max(
                                1,
                                Math.min(mapCols - 2, Math.floor(tx / tileSize))
                            );
                            const tr = Math.max(
                                1,
                                Math.min(mapRows - 2, Math.floor(ty / tileSize))
                            );
                            if (!this.isDrivableRoad(worldGrid[tr][tc])) continue;
                            const targetZone = this.getRoadZoneAt(tx, ty, roadZones, cand);
                            const zoneAllows =
                                !targetZone ||
                                targetZone.isTwoWay ||
                                (targetZone.oneWayAngle !== undefined &&
                                    Math.cos(cand) * Math.cos(targetZone.oneWayAngle) +
                                    Math.sin(cand) * Math.sin(targetZone.oneWayAngle) >
                                    0.7);
                            if (!zoneAllows) continue;
                            const alignedTurn = this.alignToRoadZone(tx, ty, cand, {
                                roadZones,
                                worldGrid,
                                mapRows,
                                mapCols,
                                tileSize,
                            });
                            const newHoriz = Math.abs(Math.cos(cand)) > Math.abs(Math.sin(cand));
                            const turnX = newHoriz
                                ? v.worldX + Math.cos(cand) * tileSize
                                : alignedTurn.x;
                            const turnY = newHoriz
                                ? alignedTurn.y
                                : v.worldY + Math.sin(cand) * tileSize;
                            if (this.isDrivableRoad(getTileAtWorld(turnX, turnY))) {
                                v.worldX = turnX;
                                v.worldY = turnY;
                                v.angle = cand;
                                v.hasTurnedInIntersection = true;
                                v.turnCooldown = 1.5;
                                foundTurn = true;
                                break;
                            }
                        }
                        if (foundTurn) break;
                    }
                    if (!foundTurn) {
                        const uTurnAngle = v.angle + Math.PI;
                        const oppositeLane = this.alignToRoadZone(
                            v.worldX,
                            v.worldY,
                            uTurnAngle,
                            {
                                roadZones,
                                worldGrid,
                                mapRows,
                                mapCols,
                                tileSize,
                            }
                        );
                        if (
                            this.isDrivableRoad(
                                getTileAtWorld(oppositeLane.x, oppositeLane.y)
                            )
                        ) {
                            v.worldX = oppositeLane.x;
                            v.worldY = oppositeLane.y;
                        }
                        v.angle = uTurnAngle;
                        v.hasTurnedInIntersection = true;
                        v.turnCooldown = 1.5;
                    }
                } else if (
                    atIntersection &&
                    !v.hasTurnedInIntersection &&
                    v.turnCooldown <= 0 &&
                    Math.random() < 0.06
                ) {
                    const turnChoices =
                        Math.random() < 0.5
                            ? [v.angle + Math.PI / 2, v.angle - Math.PI / 2]
                            : [v.angle - Math.PI / 2, v.angle + Math.PI / 2];
                    for (const cand of turnChoices) {
                        const tx = v.worldX + Math.cos(cand) * (tileSize * 3.0);
                        const ty = v.worldY + Math.sin(cand) * (tileSize * 3.0);
                        const tc = Math.max(
                            1,
                            Math.min(mapCols - 2, Math.floor(tx / tileSize))
                        );
                        const tr = Math.max(
                            1,
                            Math.min(mapRows - 2, Math.floor(ty / tileSize))
                        );
                        if (
                            this.isDrivableRoad(worldGrid[tr][tc]) &&
                            this.isValidLaneForHeading(tx, ty, cand, {
                                roadZones,
                                worldGrid,
                                mapRows,
                                mapCols,
                                tileSize,
                            })
                        ) {
                            v.angle = cand;
                            const alignedTurn = this.alignToRoadZone(tx, ty, cand, {
                                roadZones,
                                worldGrid,
                                mapRows,
                                mapCols,
                                tileSize,
                            });
                            const newHoriz = Math.abs(Math.cos(cand)) > Math.abs(Math.sin(cand));
                            const snapX = newHoriz ? v.worldX : alignedTurn.x;
                            const snapY = newHoriz ? alignedTurn.y : v.worldY;
                            if (this.isDrivableRoad(getTileAtWorld(snapX, snapY))) {
                                v.worldX = snapX;
                                v.worldY = snapY;
                            }
                            v.hasTurnedInIntersection = true;
                            v.turnCooldown = 2.0;
                            break;
                        }
                    }
                }
            }
            // 7. Move forward & enforce lane alignment
            const nextX = Math.max(
                tileSize * 0.5,
                Math.min(
                    (mapCols - 1.5) * tileSize,
                    v.worldX + Math.cos(v.angle) * v.speed * dt
                )
            );
            const nextY = Math.max(
                tileSize * 0.5,
                Math.min(
                    (mapRows - 1.5) * tileSize,
                    v.worldY + Math.sin(v.angle) * v.speed * dt
                )
            );
            let finalX = nextX;
            let finalY = nextY;
            const nextZone = this.getRoadZoneAt(nextX, nextY, roadZones, v.angle);
            if (!inRotunda && nextZone) {
                const alreadyInValidLane = this.isValidLaneForHeading(
                    nextX,
                    nextY,
                    v.angle,
                    {
                        roadZones,
                        worldGrid,
                        mapRows,
                        mapCols,
                        tileSize,
                    }
                );
                if (!alreadyInValidLane) {
                    const laneAligned = this.alignToRoadZone(nextX, nextY, v.angle, {
                        roadZones,
                        worldGrid,
                        mapRows,
                        mapCols,
                        tileSize,
                    });
                    finalX = laneAligned.x;
                    finalY = laneAligned.y;
                }
            }
            if (this.isDrivableRoad(getTileAtWorld(finalX, finalY))) {
                v.worldX = finalX;
                v.worldY = finalY;
            } else if (this.isDrivableRoad(getTileAtWorld(nextX, nextY))) {
                v.worldX = nextX;
                v.worldY = nextY;
            } else {
                const safeRoad = this.findNearestDrivableTileCenter(
                    v.worldX,
                    v.worldY,
                    {
                        worldGrid,
                        mapRows,
                        mapCols,
                        tileSize,
                    }
                );
                if (safeRoad) {
                    v.worldX = safeRoad.x;
                    v.worldY = safeRoad.y;
                }
                v.angle = this.snapToCardinal(v.angle + Math.PI / 2);
            }
        }
    }
}