import { PropKind, TileType, WorldProp } from './mode7Engine';

export class PlayerCarState {
  // Position, orientation, and velocity
  x = 0.0;
  y = 0.0;
  angle = 0.0;
  speed = 0.0;

  // Vehicle physics constants (exact match to car.dart)
  static readonly maxSpeed = 750.0;
  static readonly offRoadMaxSpeed = 220.0;
  static readonly maxReverseSpeed = -240.0;
  static readonly accel = 420.0;
  static readonly braking = 850.0;
  static readonly friction = 240.0;
  static readonly offRoadDrag = 600.0;
  static readonly turnRate = 2.1;

  // Keyboard input flags (for Web / desktop testing)
  keyUp = false;
  keyDown = false;
  keyLeft = false;
  keyRight = false;

  // On-screen touch button flags
  touchGas = false;
  touchBrake = false;
  touchLeft = false;
  touchRight = false;

  gear = 1; // 0 = Reverse (R), 1..6 = Forward Gears

  static readonly gearMaxKmh = [
    20,  // Gear 0 (R - Reverse)
    20,  // Gear 1
    30,  // Gear 2
    40,  // Gear 3
    60,  // Gear 4
    80,  // Gear 5
    100, // Gear 6
  ];

  static readonly gearAccelFactor = [
    0.75, // Gear 0 (R - Reverse)
    1.15, // Gear 1
    1.05, // Gear 2
    0.95, // Gear 3
    0.85, // Gear 4
    0.75, // Gear 5
    0.65, // Gear 6
  ];

  get displayKmh(): number {
    return Math.round((Math.abs(this.speed) / PlayerCarState.maxSpeed) * 120);
  }

  get currentGear(): string {
    return this.gear === 0 ? 'R' : `${this.gear}`;
  }

  get isBraking(): boolean {
    return this.keyDown || this.touchBrake;
  }

  get isTurningLeft(): boolean {
    return this.keyLeft || this.touchLeft;
  }

  get isTurningRight(): boolean {
    return this.keyRight || this.touchRight;
  }

  shiftGearUp(): void {
    this.gear = Math.min(6, Math.max(0, this.gear + 1));
  }

  shiftGearDown(): void {
    this.gear = Math.min(6, Math.max(0, this.gear - 1));
  }

  private isRoadTile(t: TileType): boolean {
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

  spawnOnRoad(params: {
    worldGrid: TileType[][];
    mapRows: number;
    mapCols: number;
    tileSize: number;
  }): void {
    const { worldGrid, mapRows, mapCols, tileSize } = params;
    for (let r = mapRows - 1; r >= 0; r--) {
      for (let c = mapCols - 1; c >= 0; c--) {
        if (this.isRoadTile(worldGrid[r][c])) {
          const spawnCol = Math.max(0, c - 1);
          const spawnRow = Math.max(0, r - 1);

          this.x = spawnCol * tileSize + tileSize / 2;
          this.y = spawnRow * tileSize + tileSize / 2;

          if (spawnRow - 3 >= 0 && this.isRoadTile(worldGrid[spawnRow - 3][spawnCol])) {
            this.angle = -Math.PI / 2;
          } else if (spawnCol - 3 >= 0 && this.isRoadTile(worldGrid[spawnRow][spawnCol - 3])) {
            this.angle = Math.PI;
          } else {
            this.angle = -Math.PI / 2;
          }

          this.speed = 0.0;
          this.gear = 1;
          this.touchGas = false;
          this.touchBrake = false;
          this.touchLeft = false;
          this.touchRight = false;
          this.keyUp = false;
          this.keyDown = false;
          this.keyLeft = false;
          this.keyRight = false;
          return;
        }
      }
    }
  }

  update(
    dt: number,
    params: {
      isOffRoad: boolean;
      worldProps: WorldProp[];
      mapCols: number;
      mapRows: number;
      tileSize: number;
    }
  ): void {
    const { isOffRoad, worldProps, mapCols, mapRows, tileSize } = params;

    const isAccelerating = this.keyUp || this.touchGas;
    const isBraking = this.keyDown || this.touchBrake;
    const isTurningLeft = this.keyLeft || this.touchLeft;
    const isTurningRight = this.keyRight || this.touchRight;

    const accelMult = PlayerCarState.gearAccelFactor[this.gear];
    const gearCapSpeed = isOffRoad
      ? PlayerCarState.offRoadMaxSpeed
      : (PlayerCarState.gearMaxKmh[this.gear] / 120.0) * PlayerCarState.maxSpeed;

    // Dedicated Throttle & Brake
    if (isAccelerating) {
      if (this.gear === 0) {
        if (this.speed > 0) {
          this.speed = Math.max(0, this.speed - PlayerCarState.braking * dt);
        } else {
          const targetRev = Math.max(PlayerCarState.maxReverseSpeed, -gearCapSpeed);
          if (this.speed > targetRev) {
            this.speed = Math.max(
              targetRev,
              this.speed - PlayerCarState.accel * accelMult * dt
            );
          } else {
            this.speed = Math.min(
              targetRev,
              this.speed + PlayerCarState.accel * 0.8 * dt
            );
          }
        }
      } else {
        if (this.speed < 0) {
          this.speed = Math.min(0, this.speed + PlayerCarState.braking * dt);
        } else if (this.speed < gearCapSpeed) {
          this.speed = Math.min(
            gearCapSpeed,
            this.speed + PlayerCarState.accel * accelMult * dt
          );
        } else {
          this.speed = Math.max(
            gearCapSpeed,
            this.speed - PlayerCarState.accel * 0.8 * dt
          );
        }
      }
    } else if (isBraking) {
      if (this.speed > 0) {
        this.speed = Math.max(0, this.speed - PlayerCarState.braking * dt);
      } else if (this.speed < 0) {
        this.speed = Math.min(0, this.speed + PlayerCarState.braking * dt);
      }
    } else {
      if (this.speed > 0) {
        this.speed = Math.max(0, this.speed - PlayerCarState.friction * dt);
      } else if (this.speed < 0) {
        this.speed = Math.min(0, this.speed + PlayerCarState.friction * dt);
      }
    }

    // Off-road drag
    if (isOffRoad && Math.abs(this.speed) > PlayerCarState.offRoadMaxSpeed) {
      this.speed =
        this.speed > 0
          ? Math.max(
              PlayerCarState.offRoadMaxSpeed,
              this.speed - PlayerCarState.offRoadDrag * dt
            )
          : Math.min(
              -PlayerCarState.offRoadMaxSpeed,
              this.speed + PlayerCarState.offRoadDrag * dt
            );
    }

    this.speed = Math.max(
      PlayerCarState.maxReverseSpeed,
      Math.min(PlayerCarState.maxSpeed, this.speed)
    );

    // Steering (only turns when moving)
    if (Math.abs(this.speed) > 5) {
      const speedFactor = Math.sqrt(Math.abs(this.speed) / PlayerCarState.maxSpeed);
      const reverseSign = this.speed >= 0 ? 1.0 : -1.0;
      if (isTurningLeft) {
        this.angle -= PlayerCarState.turnRate * dt * speedFactor * reverseSign;
      }
      if (isTurningRight) {
        this.angle += PlayerCarState.turnRate * dt * speedFactor * reverseSign;
      }
    }

    // Predict next position and check solid structure collisions
    const nextX = this.x + Math.cos(this.angle) * this.speed * dt;
    const nextY = this.y + Math.sin(this.angle) * this.speed * dt;

    let hitBuilding = false;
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
        const dx = nextX - prop.worldX;
        const dy = nextY - prop.worldY;
        if (
          Math.abs(dx) < prop.worldWidth * 0.35 &&
          Math.abs(dy) < prop.worldWidth * 0.35
        ) {
          hitBuilding = true;
          break;
        }
      }
    }

    if (hitBuilding) {
      this.speed = -this.speed * 0.35;
    } else {
      const maxX = (mapCols - 1) * tileSize;
      const maxY = (mapRows - 1) * tileSize;
      this.x = Math.max(0, Math.min(maxX, nextX));
      this.y = Math.max(0, Math.min(maxY, nextY));
    }
  }
}
