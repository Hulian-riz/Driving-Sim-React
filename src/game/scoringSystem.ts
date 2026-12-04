import {
    PropKind,
    RoadMarkingZone,
    TileType,
    WorldProp,
} from './mode7Engine';
import { PlayerCarState } from './playerCar';
import { isSignPointingAtPlayer } from './roadSigns';
import { RectBox, rectsOverlap } from './scenarioManager';
import { getActiveSignal } from './trafficLight';
import { ViolationCatalog, ViolationDefinition } from './violationCatalog';

export interface ViolationRecord {
    violationId: string;
    scenarioId: string;
    component: string;
    title: string;
    message: string;
    deduction: number;
}

export interface PedestrianLike {
    worldX: number;
    worldY: number;
}

export class ScoringSystem {
    score = 100;

    static readonly defaultRoadLimit = 50;
    currentSpeedLimit = ScoringSystem.defaultRoadLimit;

    private currentTaskScenarioId = 'free_roam';
    private currentSpeedZoneId: string | null = null;
    private signOverrideLimit: number | null = null;
    private signOverrideOrigin: { x: number; y: number } | null = null;
    private signOverrideRange = 900.0;

    readonly violations: ViolationRecord[] = [];

    // Active HUD banner when a violation happens
    activeWarningText: string | null = null;
    private warningBannerTimer = 0.0;

    // Live Stop Sign HUD indicator state
    showStopSignHud = false;
    activeStopHoldSeconds = 0.0;
    activeStopCompleted = false;

    // State trackers so each sign/zone only triggers once per pass
    private resolvedProps = new Set<WorldProp>();
    private stoppedAtSign = new Set<WorldProp>();
    private stopSignHoldTimers = new Map<WorldProp, number>();
    private uTurnEntryAngles = new Map<WorldProp, number>();

    private speedViolationCooldown = 0.0;
    private offRoadCooldown = 0.0;
    private pedestrianCooldown = 0.0;
    private roadMarkingCooldown = 0.0;

    private lastRoadZone: RoadMarkingZone | null = null;
    private wasOnPositiveSideOfSolidWhite: boolean | null = null;

    private yellowBoxStopTimer = 0.0;
    private scenarioRuleCooldown = 0.0;
    private reachedExpresswaySpeed = false;

    get isPassed(): boolean {
        return this.score >= 80;
    }

    get uniqueViolationsByTask(): Record<string, ViolationRecord[]> {
        const grouped: Record<string, Record<string, ViolationRecord>> = {};
        for (const v of this.violations) {
            if (!grouped[v.scenarioId]) grouped[v.scenarioId] = {};
            if (!grouped[v.scenarioId][v.violationId]) {
                grouped[v.scenarioId][v.violationId] = v;
            }
        }
        const result: Record<string, ViolationRecord[]> = {};
        for (const [taskId, map] of Object.entries(grouped)) {
            result[taskId] = Object.values(map);
        }
        return result;
    }

    get uniqueOverallViolations(): ViolationRecord[] {
        const unique: Record<string, ViolationRecord> = {};
        for (const v of this.violations) {
            if (!unique[v.violationId]) unique[v.violationId] = v;
        }
        return Object.values(unique);
    }

    reset(): void {
        this.score = 100;
        this.currentSpeedLimit = ScoringSystem.defaultRoadLimit;
        this.currentTaskScenarioId = 'free_roam';
        this.currentSpeedZoneId = null;
        this.signOverrideLimit = null;
        this.signOverrideOrigin = null;
        this.signOverrideRange = 900.0;
        this.violations.length = 0;
        this.activeWarningText = null;
        this.warningBannerTimer = 0.0;
        this.showStopSignHud = false;
        this.activeStopHoldSeconds = 0.0;
        this.activeStopCompleted = false;
        this.resolvedProps.clear();
        this.stoppedAtSign.clear();
        this.stopSignHoldTimers.clear();
        this.uTurnEntryAngles.clear();
        this.speedViolationCooldown = 0.0;
        this.offRoadCooldown = 0.0;
        this.pedestrianCooldown = 0.0;
        this.roadMarkingCooldown = 0.0;
        this.lastRoadZone = null;
        this.wasOnPositiveSideOfSolidWhite = null;
        this.yellowBoxStopTimer = 0.0;
        this.scenarioRuleCooldown = 0.0;
        this.reachedExpresswaySpeed = false;
    }

    resetForNextQuest(): void {
        this.score = 100;
        this.currentSpeedLimit = ScoringSystem.defaultRoadLimit;
        this.currentSpeedZoneId = null;
        this.signOverrideLimit = null;
        this.signOverrideOrigin = null;
        this.signOverrideRange = 900.0;
        this.activeWarningText = null;
        this.warningBannerTimer = 0.0;
        this.showStopSignHud = false;
        this.activeStopHoldSeconds = 0.0;
        this.activeStopCompleted = false;
        this.resolvedProps.clear();
        this.stoppedAtSign.clear();
        this.stopSignHoldTimers.clear();
        this.uTurnEntryAngles.clear();
        this.speedViolationCooldown = 0.0;
        this.offRoadCooldown = 0.0;
        this.pedestrianCooldown = 0.0;
        this.roadMarkingCooldown = 0.0;
        this.lastRoadZone = null;
        this.wasOnPositiveSideOfSolidWhite = null;
        this.yellowBoxStopTimer = 0.0;
        this.scenarioRuleCooldown = 0.0;
        this.reachedExpresswaySpeed = false;
    }

    update(
        dt: number,
        params: {
            playerCar: PlayerCarState;
            worldProps: WorldProp[];
            npcs: PedestrianLike[];
            signalTimer: number;
            isOffRoad: boolean;
            getTileAtWorld: (wx: number, wy: number) => TileType;
            scenarioZones: Record<string, RectBox>;
            roadZones?: RoadMarkingZone[];
            activeScenarioId?: string | null;
        }
    ): void {
        const {
            playerCar,
            worldProps,
            npcs,
            signalTimer,
            isOffRoad,
            getTileAtWorld,
            scenarioZones,
            roadZones = [],
            activeScenarioId = null,
        } = params;

        this.currentTaskScenarioId =
            activeScenarioId ?? this.currentSpeedZoneId ?? 'free_roam';

        if (this.warningBannerTimer > 0) {
            this.warningBannerTimer -= dt;
            if (this.warningBannerTimer <= 0) this.activeWarningText = null;
        }
        if (this.speedViolationCooldown > 0) this.speedViolationCooldown -= dt;
        if (this.offRoadCooldown > 0) this.offRoadCooldown -= dt;
        if (this.pedestrianCooldown > 0) this.pedestrianCooldown -= dt;
        if (this.roadMarkingCooldown > 0) this.roadMarkingCooldown -= dt;

        this.showStopSignHud = false;
        this.activeStopHoldSeconds = 0.0;
        this.activeStopCompleted = false;

        // 1. Resolve road / zone / sign speed limit
        this.resolveRoadSpeedLimit(playerCar, scenarioZones);

        // 2. Evaluate component-specific rules
        for (const prop of worldProps) {
            const dist = Math.hypot(
                playerCar.x - prop.worldX,
                playerCar.y - prop.worldY
            );

            let maxEvalDist = 320.0;
            if (prop.kind === PropKind.trafficLight) {
                maxEvalDist = 750.0;
            } else if (prop.kind === PropKind.noUTurnSign) {
                maxEvalDist = 480.0;
            }

            if (dist > maxEvalDist) {
                this.resolvedProps.delete(prop);
                this.stoppedAtSign.delete(prop);
                this.stopSignHoldTimers.delete(prop);
                this.uTurnEntryAngles.delete(prop);
                continue;
            }

            switch (prop.kind) {
                case PropKind.trafficLight:
                    this.evaluateTrafficLightRule(prop, playerCar, signalTimer);
                    break;
                case PropKind.stopSign:
                    this.evaluateStopSignRule(dt, prop, playerCar);
                    break;
                case PropKind.speedLimitSign:
                    this.evaluateSpeedLimitSignRule(prop, dist, playerCar);
                    break;
                case PropKind.schoolZoneSign:
                    this.evaluateSchoolZoneSignRule(prop, dist, playerCar);
                    break;
                case PropKind.pedestrianCrossingSign:
                    this.evaluatePedestrianCrossingSignRule(prop, dist, playerCar, npcs);
                    break;
                case PropKind.oneWaySign:
                    this.evaluateOneWaySignRule(prop, dist, playerCar);
                    break;
                case PropKind.noUTurnSign:
                    this.evaluateNoUTurnSignRule(prop, dist, playerCar);
                    break;
                default:
                    break;
            }
        }

        // 3. Evaluate continuous speed, pedestrian, road-marking zone & discipline rules
        this.evaluateActiveSpeedLimitRule(playerCar);
        this.evaluatePedestrianRule(playerCar, npcs, getTileAtWorld);
        this.evaluateRoadDisciplineRule(playerCar, isOffRoad);
        this.evaluateRoadMarkingZones(playerCar, roadZones);

        // 4. Evaluate scenario-specific LTO rules
        this.evaluateScenarioSpecificRules(
            dt,
            activeScenarioId,
            playerCar,
            npcs,
            getTileAtWorld,
            scenarioZones
        );
    }

    private getZoneSpeedLimit(zoneId: string | null): number {
        switch (zoneId) {
            case 'zone_expressway':
                return 100;
            case 'zone_multilane':
                return 80;
            case 'zone_rotunda':
                return 30;
            case 'zone_school_pedestrian':
                return 20;
            default:
                return ScoringSystem.defaultRoadLimit;
        }
    }

    private resolveRoadSpeedLimit(
        playerCar: PlayerCarState,
        scenarioZones: Record<string, RectBox>
    ): void {
        const playerRect: RectBox = {
            x: playerCar.x - 18,
            y: playerCar.y - 18,
            width: 36,
            height: 36,
        };

        let detectedZone: string | null = null;
        for (const [zoneId, box] of Object.entries(scenarioZones)) {
            if (rectsOverlap(playerRect, box)) {
                detectedZone = zoneId;
                break;
            }
        }

        if (detectedZone !== this.currentSpeedZoneId) {
            this.currentSpeedZoneId = detectedZone;
            this.signOverrideLimit = null;
            this.signOverrideOrigin = null;
        }

        if (this.signOverrideLimit !== null && this.signOverrideOrigin !== null) {
            const distFromSign = Math.hypot(
                playerCar.x - this.signOverrideOrigin.x,
                playerCar.y - this.signOverrideOrigin.y
            );
            if (distFromSign > this.signOverrideRange) {
                this.signOverrideLimit = null;
                this.signOverrideOrigin = null;
            }
        }

        this.currentSpeedLimit =
            this.signOverrideLimit ?? this.getZoneSpeedLimit(this.currentSpeedZoneId);
    }

    // SEGMENT 1: TRAFFIC LIGHT RULE
    private evaluateTrafficLightRule(
        prop: WorldProp,
        playerCar: PlayerCarState,
        signalTimer: number
    ): void {
        if (this.resolvedProps.has(prop)) return;
        const facingAngle = prop.facingAngle ?? 0;
        const faceX = Math.cos(facingAngle);
        const faceY = Math.sin(facingAngle);
        const headingDot =
            Math.cos(playerCar.angle) * faceX + Math.sin(playerCar.angle) * faceY;
        if (headingDot > -0.7) return;
        const dx = playerCar.x - prop.worldX;
        const dy = playerCar.y - prop.worldY;
        const forwardDistFromPole = dx * faceX + dy * faceY;
        const lateralDist = Math.abs(dx * -faceY + dy * faceX);
        if (lateralDist > 420) return;
        const signal = getActiveSignal(signalTimer, prop.isHorizontalRoad ?? true);
        if (
            signal === 'red' &&
            forwardDistFromPole >= 480 &&
            forwardDistFromPole <= 660 &&
            playerCar.displayKmh > 5
        ) {
            this.resolvedProps.add(prop);
            this.recordViolation(ViolationCatalog.beat_red_light);
        }
    }
    // SEGMENT 2: STOP SIGN RULE
    private evaluateStopSignRule(
        dt: number,
        prop: WorldProp,
        playerCar: PlayerCarState
    ): void {
        if (this.resolvedProps.has(prop)) return;
        const facingAngle = prop.facingAngle ?? 0;
        const faceX = Math.cos(facingAngle);
        const faceY = Math.sin(facingAngle);
        const headingDot =
            Math.cos(playerCar.angle) * faceX + Math.sin(playerCar.angle) * faceY;
        if (headingDot > -0.6) return;
        const dx = playerCar.x - prop.worldX;
        const dy = playerCar.y - prop.worldY;
        const forwardDist = dx * faceX + dy * faceY;
        const lateralDist = Math.abs(dx * -faceY + dy * faceX);
        if (lateralDist > 260) return;
        if (forwardDist >= -20 && forwardDist <= 240) {
            let held = this.stopSignHoldTimers.get(prop) ?? 0.0;
            if (playerCar.displayKmh <= 2) {
                held += dt;
                this.stopSignHoldTimers.set(prop, held);
                if (held >= 2.0) {
                    this.stoppedAtSign.add(prop);
                }
            }
            this.showStopSignHud = true;
            this.activeStopHoldSeconds = Math.max(0.0, Math.min(2.0, held));
            this.activeStopCompleted = this.stoppedAtSign.has(prop);
        }
        if (forwardDist < -25 && forwardDist >= -140) {
            if (!this.stoppedAtSign.has(prop) && playerCar.displayKmh > 4) {
                this.resolvedProps.add(prop);
                this.recordViolation(ViolationCatalog.disregarded_stop_sign);
            }
        }
    }
    // SEGMENT 3: SPEED LIMIT & SCHOOL ZONE SIGN RULES
    private evaluateSpeedLimitSignRule(
        prop: WorldProp,
        dist: number,
        playerCar: PlayerCarState
    ): void {
        const facingPlayer = isSignPointingAtPlayer({
            signX: prop.worldX,
            signY: prop.worldY,
            facingAngle: prop.facingAngle ?? 0,
            playerX: playerCar.x,
            playerY: playerCar.y,
        });
        if (facingPlayer && dist < 240) {
            const limit = prop.speedLimit ?? 40;
            this.signOverrideLimit = limit;
            this.signOverrideOrigin = { x: prop.worldX, y: prop.worldY };
            this.signOverrideRange = 900.0;
            this.currentSpeedLimit = limit;
        }
    }
    private evaluateSchoolZoneSignRule(
        prop: WorldProp,
        dist: number,
        playerCar: PlayerCarState
    ): void {
        const facingPlayer = isSignPointingAtPlayer({
            signX: prop.worldX,
            signY: prop.worldY,
            facingAngle: prop.facingAngle ?? 0,
            playerX: playerCar.x,
            playerY: playerCar.y,
        });
        if (facingPlayer && dist < 240) {
            this.signOverrideLimit = 20;
            this.signOverrideOrigin = { x: prop.worldX, y: prop.worldY };
            this.signOverrideRange = 1100.0;
            this.currentSpeedLimit = 20;
        }
    }
    private evaluateActiveSpeedLimitRule(playerCar: PlayerCarState): void {
        if (
            playerCar.displayKmh > this.currentSpeedLimit + 3 &&
            this.speedViolationCooldown <= 0
        ) {
            this.speedViolationCooldown = 5.0;
            this.recordViolation(
                ViolationCatalog.overspeeding,
                `OVERSPEEDING > ${this.currentSpeedLimit} KM/H (-${ViolationCatalog.overspeeding.deduction})`
            );
        }
    }

    // SEGMENT 4: ONE-WAY SIGN RULE
    private evaluateOneWaySignRule(
        prop: WorldProp,
        dist: number,
        playerCar: PlayerCarState
    ): void {
        if (this.resolvedProps.has(prop) || dist > 220) return;
        const facingAngle = prop.facingAngle ?? 0;
        const facingPlayer = isSignPointingAtPlayer({
            signX: prop.worldX,
            signY: prop.worldY,
            facingAngle,
            playerX: playerCar.x,
            playerY: playerCar.y,
        });
        if (!facingPlayer || playerCar.displayKmh < 5) return;
        const driverHeading = facingAngle + Math.PI;
        const allowedAngle =
            driverHeading + ((prop.oneWayRight ?? true) ? Math.PI / 2 : -Math.PI / 2);
        const alignment =
            Math.cos(playerCar.angle) * Math.cos(allowedAngle) +
            Math.sin(playerCar.angle) * Math.sin(allowedAngle);
        if (alignment < -0.5) {
            this.resolvedProps.add(prop);
            this.recordViolation(ViolationCatalog.wrong_way_sign);
        }
    }
    // SEGMENT 5: NO U-TURN SIGN RULE
    private evaluateNoUTurnSignRule(
        prop: WorldProp,
        dist: number,
        playerCar: PlayerCarState
    ): void {
        if (this.resolvedProps.has(prop)) return;
        const facingPlayer = isSignPointingAtPlayer({
            signX: prop.worldX,
            signY: prop.worldY,
            facingAngle: prop.facingAngle ?? 0,
            playerX: playerCar.x,
            playerY: playerCar.y,
        });
        if (facingPlayer && dist < 260 && !this.uTurnEntryAngles.has(prop)) {
            this.uTurnEntryAngles.set(prop, playerCar.angle);
            return;
        }
        if (this.uTurnEntryAngles.has(prop) && dist < 450) {
            const entryAngle = this.uTurnEntryAngles.get(prop)!;
            const headingDot =
                Math.cos(playerCar.angle) * Math.cos(entryAngle) +
                Math.sin(playerCar.angle) * Math.sin(entryAngle);
            if (headingDot < -0.8 && playerCar.displayKmh > 4) {
                this.resolvedProps.add(prop);
                this.recordViolation(ViolationCatalog.illegal_u_turn);
            }
        }
    }
    // SEGMENT 6: PEDESTRIAN, CROSSWALK & ROAD DISCIPLINE RULES
    private evaluatePedestrianCrossingSignRule(
        prop: WorldProp,
        dist: number,
        playerCar: PlayerCarState,
        npcs: PedestrianLike[]
    ): void {
        if (this.resolvedProps.has(prop) || this.pedestrianCooldown > 0) return;
        const facingPlayer = isSignPointingAtPlayer({
            signX: prop.worldX,
            signY: prop.worldY,
            facingAngle: prop.facingAngle ?? 0,
            playerX: playerCar.x,
            playerY: playerCar.y,
        });
        if (!facingPlayer || dist > 220) return;
        const pedNearCrossing = npcs.some(
            (n) => Math.hypot(playerCar.x - n.worldX, playerCar.y - n.worldY) < 150
        );
        if (pedNearCrossing && playerCar.displayKmh > 12) {
            this.resolvedProps.add(prop);
            this.pedestrianCooldown = 4.0;
            this.recordViolation(ViolationCatalog.failed_to_yield_crosswalk);
        }
    }
    private evaluatePedestrianRule(
        playerCar: PlayerCarState,
        npcs: PedestrianLike[],
        getTileAtWorld: (wx: number, wy: number) => TileType
    ): void {
        if (this.pedestrianCooldown > 0 || playerCar.displayKmh <= 3) return;
        const currentTile = getTileAtWorld(playerCar.x, playerCar.y);
        const onCrosswalk =
            currentTile === TileType.crosswalkH ||
            currentTile === TileType.crosswalkV;
        for (const npc of npcs) {
            const dist = Math.hypot(
                playerCar.x - npc.worldX,
                playerCar.y - npc.worldY
            );
            if (dist < 48) {
                this.pedestrianCooldown = 4.0;
                this.recordViolation(ViolationCatalog.failed_to_yield_pedestrian);
                break;
            } else if (onCrosswalk && dist < 130 && playerCar.displayKmh > 10) {
                this.pedestrianCooldown = 4.0;
                this.recordViolation(ViolationCatalog.failed_to_yield_crosswalk);
                break;
            }
        }
    }
    private evaluateRoadDisciplineRule(
        playerCar: PlayerCarState,
        isOffRoad: boolean
    ): void {
        if (isOffRoad && playerCar.displayKmh > 5 && this.offRoadCooldown <= 0) {
            this.offRoadCooldown = 3.0;
            this.recordViolation(ViolationCatalog.off_road_driving);
        }
    }
    // SEGMENT 7: ROAD MARKING ZONES
    private evaluateRoadMarkingZones(
        playerCar: PlayerCarState,
        roadZones: RoadMarkingZone[]
    ): void {
        if (playerCar.displayKmh < 6) return;
        let activeZone: RoadMarkingZone | null = null;
        for (const z of roadZones) {
            if (
                playerCar.x >= z.bounds.x &&
                playerCar.x <= z.bounds.x + z.bounds.width &&
                playerCar.y >= z.bounds.y &&
                playerCar.y <= z.bounds.y + z.bounds.height
            ) {
                activeZone = z;
                break;
            }
        }
        if (!activeZone) {
            this.lastRoadZone = null;
            this.wasOnPositiveSideOfSolidWhite = null;
            return;
        }
        const centerX = activeZone.bounds.x + activeZone.bounds.width * 0.5;
        const centerY = activeZone.bounds.y + activeZone.bounds.height * 0.5;
        if (!activeZone.isTwoWay && activeZone.oneWayAngle !== undefined) {
            const dot =
                Math.cos(playerCar.angle) * Math.cos(activeZone.oneWayAngle) +
                Math.sin(playerCar.angle) * Math.sin(activeZone.oneWayAngle);
            if (dot < -0.5 && this.roadMarkingCooldown <= 0) {
                this.roadMarkingCooldown = 4.5;
                this.recordViolation(ViolationCatalog.wrong_way_one_way_road);
                return;
            }
            if (!activeZone.allowLaneChange) {
                const onPositiveSide = activeZone.isHorizontal
                    ? playerCar.y >= centerY
                    : playerCar.x >= centerX;
                if (
                    this.lastRoadZone === activeZone &&
                    this.wasOnPositiveSideOfSolidWhite !== null &&
                    this.wasOnPositiveSideOfSolidWhite !== onPositiveSide &&
                    this.roadMarkingCooldown <= 0
                ) {
                    this.roadMarkingCooldown = 4.0;
                    this.recordViolation(ViolationCatalog.illegal_solid_white_lane_change);
                }
                this.wasOnPositiveSideOfSolidWhite = onPositiveSide;
            } else {
                this.wasOnPositiveSideOfSolidWhite = null;
            }
        } else if (activeZone.isTwoWay) {
            this.wasOnPositiveSideOfSolidWhite = null;
            const roadSpan = activeZone.isHorizontal
                ? activeZone.bounds.height
                : activeZone.bounds.width;
            const centerBuffer = Math.max(28.0, roadSpan * 0.14);
            let inOncomingHalf = false;
            if (activeZone.isHorizontal) {
                const headingEast = Math.cos(playerCar.angle) > 0.65;
                const headingWest = Math.cos(playerCar.angle) < -0.65;
                if (headingEast && playerCar.y < centerY - centerBuffer) {
                    inOncomingHalf = true;
                } else if (headingWest && playerCar.y > centerY + centerBuffer) {
                    inOncomingHalf = true;
                }
            } else {
                const headingSouth = Math.sin(playerCar.angle) > 0.65;
                const headingNorth = Math.sin(playerCar.angle) < -0.65;
                if (headingSouth && playerCar.x > centerX + centerBuffer) {
                    inOncomingHalf = true;
                } else if (headingNorth && playerCar.x < centerX - centerBuffer) {
                    inOncomingHalf = true;
                }
            }
            if (inOncomingHalf && this.roadMarkingCooldown <= 0) {
                this.roadMarkingCooldown = 4.5;
                if (!activeZone.allowOvertake) {
                    this.recordViolation(ViolationCatalog.crossed_solid_yellow_line);
                } else {
                    this.recordViolation(ViolationCatalog.counterflow_oncoming_lane);
                }
            }
        }
        this.lastRoadZone = activeZone;
    }
    // SEGMENT 8: SCENARIO-SPECIFIC LTO RULES
    private evaluateScenarioSpecificRules(
        dt: number,
        activeScenarioId: string | null,
        playerCar: PlayerCarState,
        npcs: PedestrianLike[],
        getTileAtWorld: (wx: number, wy: number) => TileType,
        scenarioZones: Record<string, RectBox>
    ): void {
        if (this.scenarioRuleCooldown > 0) {
            this.scenarioRuleCooldown -= dt;
            return;
        }
        if (!activeScenarioId) return;
        const currentTile = getTileAtWorld(playerCar.x, playerCar.y);
        switch (activeScenarioId) {
            case 'zone_intersection':
                if (currentTile === TileType.intersection && playerCar.displayKmh <= 2) {
                    this.yellowBoxStopTimer += dt;
                    if (this.yellowBoxStopTimer >= 1.2) {
                        this.yellowBoxStopTimer = 0.0;
                        this.scenarioRuleCooldown = 4.0;
                        this.recordViolation(ViolationCatalog.stopped_in_yellow_box);
                    }
                } else {
                    this.yellowBoxStopTimer = 0.0;
                }
                break;
            case 'zone_expressway':
                if (playerCar.displayKmh >= 45) this.reachedExpresswaySpeed = true;
                if (this.reachedExpresswaySpeed && playerCar.displayKmh < 38) {
                    this.scenarioRuleCooldown = 5.0;
                    this.recordViolation(ViolationCatalog.expressway_below_min_speed);
                }
                break;
            case 'zone_school_pedestrian': {
                const onCrosswalk =
                    currentTile === TileType.crosswalkH ||
                    currentTile === TileType.crosswalkV;
                if (onCrosswalk && playerCar.displayKmh > 12) {
                    const pedNear = npcs.some(
                        (n) => Math.hypot(playerCar.x - n.worldX, playerCar.y - n.worldY) < 120
                    );
                    if (pedNear) {
                        this.scenarioRuleCooldown = 4.0;
                        this.recordViolation(ViolationCatalog.failed_to_yield_crosswalk);
                    }
                }
                break;
            }
            case 'zone_rotunda': {
                const rotunda = scenarioZones.zone_rotunda;
                if (rotunda && playerCar.displayKmh > 6) {
                    // Only check counter-clockwise circulation when physically inside the rotunda ring
                    const insideBounds =
                        playerCar.x >= rotunda.x &&
                        playerCar.x <= rotunda.x + rotunda.width &&
                        playerCar.y >= rotunda.y &&
                        playerCar.y <= rotunda.y + rotunda.height;

                    if (insideBounds) {
                        const outerRadius = 490.0;
                        const innerRadius = 250.0;
                        const centerX = rotunda.x + rotunda.width - outerRadius;
                        const centerY = rotunda.y + outerRadius;
                        const dx = playerCar.x - centerX;
                        const dy = playerCar.y - centerY;
                        const distFromCenter = Math.hypot(dx, dy);
            
                        if (distFromCenter >= innerRadius && distFromCenter <= outerRadius) {            

                            // Normalize radial vector so tangent dot product is unit-length
                            const rx = dx / distFromCenter;
                            const ry = dy / distFromCenter;
                            // In screen/world coords (Y down), counter-clockwise tangent is (ry, -rx)
                            const ccwDot =
                                Math.cos(playerCar.angle) * ry +
                                Math.sin(playerCar.angle) * -rx;
                            if (ccwDot < -0.55) {
                                this.scenarioRuleCooldown = 4.5;
                                this.recordViolation(ViolationCatalog.rotunda_wrong_way);
                            }
                        }
                    }
                }
                break;
            }

            case 'zone_parking':
                if (
                    (currentTile === TileType.intersection ||
                        currentTile === TileType.crosswalkH ||
                        currentTile === TileType.crosswalkV) &&
                    playerCar.displayKmh <= 1
                ) {
                    this.scenarioRuleCooldown = 4.0;
                    this.recordViolation(ViolationCatalog.illegal_no_parking_stop);
                }
                break;
            case 'zone_multilane':
                if (
                    (currentTile === TileType.laneLineH ||
                        currentTile === TileType.laneLineV) &&
                    playerCar.displayKmh > 55
                ) {
                    this.scenarioRuleCooldown = 4.0;
                    this.recordViolation(ViolationCatalog.unsafe_high_speed_lane_change);
                }
                break;
            default:
                break;
        }
    }
    private recordViolation(
        definition: ViolationDefinition,
        customBanner?: string
    ): void {
        const banner = customBanner ?? definition.hudBannerText;
        this.score = Math.max(0, this.score - definition.deduction);
        this.violations.push({
            violationId: definition.id,
            scenarioId: this.currentTaskScenarioId,
            component: definition.component,
            title: definition.title,
            message: banner,
            deduction: definition.deduction,
        });
        this.activeWarningText = banner;
        this.warningBannerTimer = 3.0;
    }
}