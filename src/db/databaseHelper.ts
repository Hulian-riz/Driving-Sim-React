import * as SQLite from 'expo-sqlite';

export interface UserRecord {
  user_id: number;
  username: string;
  email: string;
  password_hash: string;
  license_target: string;
  demerit_points: number;
  created_at: string;
}

export interface ViolationLogInput {
  ruleId: string;
  scenarioId: string;
  deduction: number;
  title?: string;
  description?: string;
  component?: string;
}

const DEFAULT_SCENARIOS = [
  { scenario_id: 'zone_intersection', name: 'Navigating Your First Busy Intersection', difficulty: 'Medium', base_passing_scr: 80 },
  { scenario_id: 'zone_expressway', name: 'Merging onto an Expressway', difficulty: 'Hard', base_passing_scr: 80 },
  { scenario_id: 'zone_overtaking', name: 'Overtaking Safely on a Two-Lane Provincial Road', difficulty: 'Medium', base_passing_scr: 80 },
  { scenario_id: 'zone_rotunda', name: 'Approaching a Rotunda (Roundabout)', difficulty: 'Medium', base_passing_scr: 80 },
  { scenario_id: 'zone_school_pedestrian', name: 'Driving Through a School & Pedestrian Zone', difficulty: 'Easy', base_passing_scr: 80 },
  { scenario_id: 'zone_roadworks', name: 'Navigating Road Construction (Roadworks)', difficulty: 'Medium', base_passing_scr: 80 },
  { scenario_id: 'zone_parking', name: 'Finding a Legal Place to Park or Drop Off', difficulty: 'Easy', base_passing_scr: 80 },
  { scenario_id: 'zone_multilane', name: 'Sharing Multi-Lane City Avenues', difficulty: 'Medium', base_passing_scr: 80 },
  { scenario_id: 'zone_narrow_bridge', name: 'Crossing Narrow Bridges & Two-Way Transitions', difficulty: 'Medium', base_passing_scr: 80 },
  { scenario_id: 'zone_railroad', name: 'Approaching a Railroad Crossing', difficulty: 'Hard', base_passing_scr: 80 },
  { scenario_id: 'free_roam', name: 'General City Driving', difficulty: 'Normal', base_passing_scr: 80 },
];

const DEFAULT_RULES = [
  {
    rule_id: 'beat_red_light',
    code_name: 'LTO-BEAT_RED_LIGHT',
    title: 'Disregarding Traffic Signal (Red Light)',
    description: 'Entered or crossed an intersection while the traffic light was red.',
    fine_amount: 1500.0,
    demerit_penalty: 15,
    violation_type: 'Traffic Signal',
  },
  {
    rule_id: 'disregarded_stop_sign',
    code_name: 'LTO-DISREGARDED_STOP_SIGN',
    title: 'Disregarding Stop Sign',
    description: 'Failed to come to a complete stop at a STOP sign or stop line.',
    fine_amount: 1500.0,
    demerit_penalty: 15,
    violation_type: 'Regulatory Sign',
  },
  {
    rule_id: 'overspeeding',
    code_name: 'LTO-OVERSPEEDING',
    title: 'Overspeeding',
    description: 'Exceeded the posted or zone speed limit.',
    fine_amount: 1000.0,
    demerit_penalty: 10,
    violation_type: 'Speed Limit',
  },
  {
    rule_id: 'wrong_way_sign',
    code_name: 'LTO-WRONG_WAY_SIGN',
    title: 'Disregarding One-Way / Entry Direction',
    description: 'Drove against the designated one-way traffic direction.',
    fine_amount: 1500.0,
    demerit_penalty: 15,
    violation_type: 'Directional Sign',
  },
  {
    rule_id: 'illegal_u_turn',
    code_name: 'LTO-ILLEGAL_U_TURN',
    title: 'Illegal U-Turn',
    description: 'Made a U-turn where prohibited or unsafe.',
    fine_amount: 1000.0,
    demerit_penalty: 10,
    violation_type: 'Turn Restriction',
  },
  {
    rule_id: 'failed_to_yield_pedestrian',
    code_name: 'LTO-FAILED_TO_YIELD_PEDESTRIAN',
    title: 'Failed to Yield to Pedestrian',
    description: 'Drove too close to a pedestrian without yielding right of way.',
    fine_amount: 2000.0,
    demerit_penalty: 20,
    violation_type: 'Pedestrian Safety',
  },
  {
    rule_id: 'failed_to_yield_crosswalk',
    code_name: 'LTO-FAILED_TO_YIELD_CROSSWALK',
    title: 'Failure to Yield at Pedestrian / School Zone',
    description: 'Did not slow down or yield to pedestrians near a crosswalk or school zone.',
    fine_amount: 1500.0,
    demerit_penalty: 15,
    violation_type: 'Pedestrian Safety',
  },
  {
    rule_id: 'off_road_driving',
    code_name: 'LTO-OFF_ROAD_DRIVING',
    title: 'Driving on Sidewalk / Grass',
    description: 'Drove off the paved roadway onto a sidewalk or grassy area.',
    fine_amount: 500.0,
    demerit_penalty: 5,
    violation_type: 'Road Discipline',
  },
  {
    rule_id: 'wrong_way_one_way_road',
    code_name: 'LTO-WRONG_WAY_ONE_WAY_ROAD',
    title: 'Wrong Way on One-Way Street',
    description: 'Drove against the designated traffic flow on a one-way street.',
    fine_amount: 1500.0,
    demerit_penalty: 15,
    violation_type: 'One-Way Road',
  },
  {
    rule_id: 'crossed_solid_yellow_line',
    code_name: 'LTO-CROSSED_SOLID_YELLOW_LINE',
    title: 'Crossing Solid / Double Yellow Line',
    description: 'Crossed a solid or double yellow center line to overtake or switch lanes.',
    fine_amount: 1500.0,
    demerit_penalty: 15,
    violation_type: 'Road Marking',
  },
  {
    rule_id: 'illegal_solid_white_lane_change',
    code_name: 'LTO-ILLEGAL_SOLID_WHITE_LANE_CHANGE',
    title: 'Illegal Lane Change Across Solid White Line',
    description: 'Changed lanes across a solid white lane divider.',
    fine_amount: 1000.0,
    demerit_penalty: 10,
    violation_type: 'Road Marking',
  },
  {
    rule_id: 'counterflow_oncoming_lane',
    code_name: 'LTO-COUNTERFLOW_ONCOMING_LANE',
    title: 'Counterflowing in Oncoming Lane',
    description: 'Drove in the opposing lane of a two-way road.',
    fine_amount: 1000.0,
    demerit_penalty: 10,
    violation_type: 'Road Discipline',
  },
  {
    rule_id: 'stopped_in_yellow_box',
    code_name: 'LTO-STOPPED_IN_YELLOW_BOX',
    title: 'Do Not Stop in Yellow Box',
    description: 'Stopped inside an intersection box junction.',
    fine_amount: 1500.0,
    demerit_penalty: 15,
    violation_type: 'Yellow Box',
  },
  {
    rule_id: 'expressway_below_min_speed',
    code_name: 'LTO-EXPRESSWAY_BELOW_MIN_SPEED',
    title: 'Below 40 km/h Min Speed',
    description: 'Drove below the minimum speed limit on the expressway.',
    fine_amount: 1000.0,
    demerit_penalty: 10,
    violation_type: 'Expressway',
  },
  {
    rule_id: 'rotunda_wrong_way',
    code_name: 'LTO-ROTUNDA_WRONG_WAY',
    title: 'Wrong Way in Rotunda',
    description: 'Circulated clockwise instead of counter-clockwise inside a rotunda.',
    fine_amount: 1500.0,
    demerit_penalty: 15,
    violation_type: 'Rotunda',
  },
  {
    rule_id: 'illegal_no_parking_stop',
    code_name: 'LTO-ILLEGAL_NO_PARKING_STOP',
    title: 'Illegal Stopping Near Crosswalk / Junction',
    description: 'Stopped in a prohibited No Parking zone near a crosswalk or junction.',
    fine_amount: 1000.0,
    demerit_penalty: 10,
    violation_type: 'No Parking Zone',
  },
  {
    rule_id: 'unsafe_high_speed_lane_change',
    code_name: 'LTO-UNSAFE_HIGH_SPEED_LANE_CHANGE',
    title: 'Unsafe High-Speed Lane Crossing',
    description: 'Crossed lane markings at an unsafe high speed on a multi-lane road.',
    fine_amount: 1000.0,
    demerit_penalty: 10,
    violation_type: 'Lane Discipline',
  },
];

const DEFAULT_TRAFFIC_SIGNS = [
  { sign_id: 'sign_stop', sign_code: 'R1-1', category: 'Regulatory', name: 'Stop Sign', asset_path: 'src/game/roadSigns.tsx', associated_rule_id: 'disregarded_stop_sign' },
  { sign_id: 'sign_speed_limit', sign_code: 'R4-1', category: 'Regulatory', name: 'Speed Limit Sign (80 km/h)', asset_path: 'src/game/roadSigns.tsx', associated_rule_id: 'overspeeding' },
  { sign_id: 'sign_one_way', sign_code: 'R2-1', category: 'Regulatory', name: 'One-Way Sign', asset_path: 'src/game/roadSigns.tsx', associated_rule_id: 'wrong_way_sign' },
  { sign_id: 'sign_no_u_turn', sign_code: 'R3-13', category: 'Regulatory', name: 'No U-Turn Sign', asset_path: 'src/game/roadSigns.tsx', associated_rule_id: 'illegal_u_turn' },
  { sign_id: 'sign_traffic_light', sign_code: 'S1', category: 'Regulatory', name: 'Traffic Control Light', asset_path: 'src/game/trafficLight.tsx', associated_rule_id: 'beat_red_light' },
  { sign_id: 'sign_school_zone', sign_code: 'W6-2', category: 'Warning', name: 'School Zone Ahead (20 km/h)', asset_path: 'src/game/roadSigns.tsx', associated_rule_id: 'overspeeding' },
  { sign_id: 'sign_pedestrian_crossing', sign_code: 'W6-1', category: 'Warning', name: 'Pedestrian Crossing Ahead', asset_path: 'src/game/roadSigns.tsx', associated_rule_id: 'failed_to_yield_crosswalk' },
  { sign_id: 'marking_double_yellow', sign_code: 'M1-1', category: 'Road Markings', name: 'Solid Double Yellow Line', asset_path: 'assets/tiles/tileset.png', associated_rule_id: 'crossed_solid_yellow_line' },
  { sign_id: 'marking_solid_white', sign_code: 'M2-1', category: 'Road Markings', name: 'Solid White Lane Line', asset_path: 'assets/tiles/tileset.png', associated_rule_id: 'illegal_solid_white_lane_change' },
];

class DatabaseHelper {
  private dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

  private getDb(): Promise<SQLite.SQLiteDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = this.initDatabase();
    }
    return this.dbPromise;
  }

  private async initDatabase(): Promise<SQLite.SQLiteDatabase> {
    const db = await SQLite.openDatabaseAsync('lto_app.db');

    await db.execAsync(`
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS app_session (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        active_username TEXT
      );

      CREATE TABLE IF NOT EXISTS users (
        user_id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        license_target TEXT NOT NULL DEFAULT 'Non-Professional',
        demerit_points INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS scenarios (
        scenario_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        base_passing_scr INTEGER NOT NULL DEFAULT 80
      );

      CREATE TABLE IF NOT EXISTS lto_rules (
        rule_id TEXT PRIMARY KEY,
        code_name TEXT NOT NULL,
title TEXT NOT NULL,
description TEXT NOT NULL,
fine_amount REAL NOT NULL DEFAULT 1000.0,
demerit_penalty INTEGER NOT NULL,
violation_type TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS lto_traffic_signs (
sign_id TEXT PRIMARY KEY,
sign_code TEXT NOT NULL,
category TEXT NOT NULL,
name TEXT NOT NULL,
asset_path TEXT NOT NULL,
associated_rule_id TEXT,
FOREIGN KEY (associated_rule_id) REFERENCES lto_rules(rule_id)
);
CREATE TABLE IF NOT EXISTS user_progress (
progress_id INTEGER PRIMARY KEY AUTOINCREMENT,
user_id INTEGER NOT NULL,
scenario_id TEXT NOT NULL,
high_score INTEGER NOT NULL DEFAULT 0,
FOREIGN KEY (user_id) REFERENCES users(user_id),
FOREIGN KEY (scenario_id) REFERENCES scenarios(scenario_id)
);
CREATE TABLE IF NOT EXISTS violation_logs (
log_id INTEGER PRIMARY KEY AUTOINCREMENT,
user_id INTEGER NOT NULL,
attempt_id INTEGER,
scenario_id TEXT NOT NULL,
rule_id TEXT NOT NULL,
sign_id TEXT,
timestamp TEXT NOT NULL,
FOREIGN KEY (user_id) REFERENCES users(user_id),
FOREIGN KEY (scenario_id) REFERENCES scenarios(scenario_id),
FOREIGN KEY (rule_id) REFERENCES lto_rules(rule_id),
FOREIGN KEY (sign_id) REFERENCES lto_traffic_signs(sign_id)
);
CREATE TABLE IF NOT EXISTS exam_results (
id INTEGER PRIMARY KEY AUTOINCREMENT,
username TEXT NOT NULL,
score INTEGER NOT NULL,
passed INTEGER NOT NULL,
violations TEXT NOT NULL,
played_at TEXT NOT NULL
);
`);
    await this.seedReferenceData(db);
    return db;
  }
  private async seedReferenceData(db: SQLite.SQLiteDatabase): Promise<void> {
    for (const s of DEFAULT_SCENARIOS) {
      await db.runAsync(
        'INSERT OR IGNORE INTO scenarios (scenario_id, name, difficulty, base_passing_scr) VALUES (?, ?, ?, ?)',
        [s.scenario_id, s.name, s.difficulty, s.base_passing_scr]
      );
    }
    for (const rule of DEFAULT_RULES) {
      await db.runAsync(
        'INSERT OR IGNORE INTO lto_rules (rule_id, code_name, title, description, fine_amount, demerit_penalty, violation_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          rule.rule_id,
          rule.code_name,
          rule.title,
          rule.description,
          rule.fine_amount,
          rule.demerit_penalty,
          rule.violation_type,
        ]
      );
    }
    for (const sign of DEFAULT_TRAFFIC_SIGNS) {
      await db.runAsync(
        'INSERT OR IGNORE INTO lto_traffic_signs (sign_id, sign_code, category, name, asset_path, associated_rule_id) VALUES (?, ?, ?, ?, ?, ?)',
        [
          sign.sign_id,
          sign.sign_code,
          sign.category,
          sign.name,
          sign.asset_path,
          sign.associated_rule_id,
        ]
      );
    }
  }
  // =========================================================================
  // PERSISTENT SESSION (Auto-Login across app restarts)
  // =========================================================================
  async getSavedSessionUsername(): Promise<string | null> {
    const db = await this.getDb();
    const row = await db.getFirstAsync<{ active_username: string | null }>(
      'SELECT active_username FROM app_session WHERE id = 1'
    );
    const saved = row?.active_username?.trim();
    if (!saved) return null;
    // Verify user still exists in users table
    const user = await this.getUserByUsername(saved);
    return user ? user.username : null;
  }
  async setSavedSessionUsername(username: string | null): Promise<void> {
    const db = await this.getDb();
    await db.runAsync(
      'INSERT INTO app_session (id, active_username) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET active_username = excluded.active_username',
      [username ? username.trim() : null]
    );
  }
  private mapRuleToSignId(ruleId: string): string | null {
    switch (ruleId) {
      case 'beat_red_light':
        return 'sign_traffic_light';
      case 'disregarded_stop_sign':
        return 'sign_stop';
      case 'overspeeding':
        return 'sign_speed_limit';
      case 'wrong_way_sign':
        return 'sign_one_way';
      case 'illegal_u_turn':
        return 'sign_no_u_turn';
      case 'failed_to_yield_crosswalk':
        return 'sign_pedestrian_crossing';
      case 'crossed_solid_yellow_line':
        return 'marking_double_yellow';
      case 'illegal_solid_white_lane_change':
        return 'marking_solid_white';
      default:
        return null;
    }
  }
  async emailExists(email: string): Promise<boolean> {
    const db = await this.getDb();
    const row = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM users WHERE LOWER(email) = ?',
      [email.trim().toLowerCase()]
    );
    return (row?.cnt ?? 0) > 0;
  }

  async registerUser(
    username: string,
    email: string,
    password: string,
    licenseTarget = 'Non-Professional'
  ): Promise<number> {
    const db = await this.getDb();
    const cleanUser = username.trim();
    const res = await db.runAsync(
      'INSERT INTO users (username, email, password_hash, license_target, demerit_points, created_at) VALUES (?, ?, ?, ?, 0, ?)',
      [cleanUser, email.trim(), password, licenseTarget, new Date().toISOString()]
    );
    await this.setSavedSessionUsername(cleanUser);
    return Number(res.lastInsertRowId);
  }
  async loginUser(email: string, password: string): Promise<UserRecord | null> {
    const db = await this.getDb();
    const user = await db.getFirstAsync<UserRecord>(
      'SELECT * FROM users WHERE LOWER(email) = ? AND password_hash = ? LIMIT 1',
      [email.trim().toLowerCase(), password]
    );
    if (user) {
      await this.setSavedSessionUsername(user.username);
    }
    return user ?? null;
  }
  async getUserByUsername(username: string): Promise<UserRecord | null> {
    const db = await this.getDb();
    const user = await db.getFirstAsync<UserRecord>(
      'SELECT * FROM users WHERE LOWER(username) = ? LIMIT 1',
      [username.trim().toLowerCase()]
    );
    return user ?? null;
  }
  async updateLicenseTarget(username: string, newTarget: string): Promise<void> {
    const db = await this.getDb();
    await db.runAsync(
      'UPDATE users SET license_target = ? WHERE LOWER(username) = ?',
      [newTarget, username.trim().toLowerCase()]
    );
  }
  async changePassword(params: {
    username: string;
    oldPassword: string;
    newPassword: string;
  }): Promise<boolean> {
    const db = await this.getDb();
    const user = await db.getFirstAsync<UserRecord>(
      'SELECT * FROM users WHERE LOWER(username) = ? AND password_hash = ? LIMIT 1',
      [params.username.trim().toLowerCase(), params.oldPassword]
    );
    if (!user) return false;
    await db.runAsync(
      'UPDATE users SET password_hash = ? WHERE user_id = ?',
      [params.newPassword, user.user_id]
    );
    return true;
  }
  async getAllTrafficSignsWithRules(): Promise<Record<string, unknown>[]> {
    const db = await this.getDb();
    return db.getAllAsync<Record<string, unknown>>(
      `SELECT ts.sign_id, ts.sign_code, ts.category, ts.name, ts.asset_path, ts.associated_rule_id,
              COALESCE(r.title, '') AS rule_title,
              COALESCE(r.description, '') AS rule_description,
              COALESCE(r.fine_amount, 1000.0) AS fine_amount,
              COALESCE(r.demerit_penalty, 10) AS demerit_penalty
       FROM lto_traffic_signs ts
       LEFT JOIN lto_rules r ON ts.associated_rule_id = r.rule_id
       ORDER BY ts.rowid ASC`
    );
  }
  async getAllLtoRules(): Promise<Record<string, unknown>[]> {
    const db = await this.getDb();
    return db.getAllAsync<Record<string, unknown>>('SELECT * FROM lto_rules ORDER BY rowid ASC');
  }
  async getUserProgressWithScenarios(username: string): Promise<Record<string, unknown>[]> {
    const db = await this.getDb();
    const user = await this.getUserByUsername(username);
    const userId = user?.user_id ?? 0;
    return db.getAllAsync<Record<string, unknown>>(
      `SELECT s.scenario_id, s.name, s.difficulty, s.base_passing_scr,
              COALESCE(up.high_score, 0) AS high_score
       FROM scenarios s
       LEFT JOIN user_progress up ON s.scenario_id = up.scenario_id AND up.user_id = ?
       WHERE s.scenario_id != 'free_roam'
       ORDER BY s.rowid ASC`,
      [userId]
    );
  }
  async saveExamResult(params: {
    username: string;
    score: number;
    passed: boolean;
    violations: string[];
    violationsByTask?: Record<string, ViolationLogInput[]>;
    scenarioScores?: Record<string, number>;
  }): Promise<number> {
    const db = await this.getDb();
    const cleanUser = params.username.trim();
    const nowIso = new Date().toISOString();
    const user = await this.getUserByUsername(cleanUser);
    const userId = user?.user_id ?? 0;
    const insertRes = await db.runAsync(
      'INSERT INTO exam_results (username, score, passed, violations, played_at) VALUES (?, ?, ?, ?, ?)',
      [
        cleanUser,
        params.score,
        params.passed ? 1 : 0,
        JSON.stringify(params.violations),
        nowIso,
      ]
    );
    const attemptId = Number(insertRes.lastInsertRowId);
    let totalDemeritAdded = 0;
    const byTask = params.violationsByTask ?? {};
    for (const [scenarioId, records] of Object.entries(byTask)) {
      for (const rec of records) {
        totalDemeritAdded += rec.deduction;
        await db.runAsync(
          'INSERT INTO violation_logs (user_id, attempt_id, scenario_id, rule_id, sign_id, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
          [
            userId,
            attemptId,
            scenarioId,
            rec.ruleId,
            this.mapRuleToSignId(rec.ruleId),
            nowIso,
          ]
        );
      }
    }
    if (userId > 0 && totalDemeritAdded > 0) {
      await db.runAsync(
        'UPDATE users SET demerit_points = demerit_points + ? WHERE user_id = ?',
        [totalDemeritAdded, userId]
      );
    }
    if (userId > 0 && params.scenarioScores) {
      for (const [scenarioId, scoreVal] of Object.entries(params.scenarioScores)) {
        const existing = await db.getFirstAsync<{ progress_id: number; high_score: number }>(
          'SELECT progress_id, high_score FROM user_progress WHERE user_id = ? AND scenario_id = ? LIMIT 1',
          [userId, scenarioId]
        );
        if (!existing) {
          await db.runAsync(
            'INSERT INTO user_progress (user_id, scenario_id, high_score) VALUES (?, ?, ?)',
            [userId, scenarioId, scoreVal]
          );
        } else if (scoreVal > existing.high_score) {
          await db.runAsync(
            'UPDATE user_progress SET high_score = ? WHERE progress_id = ?',
            [scoreVal, existing.progress_id]
          );
        }
      }
    }
    return attemptId;
  }
  async getExamResultsForUser(username: string): Promise<Record<string, unknown>[]> {
    const db = await this.getDb();
    return db.getAllAsync<Record<string, unknown>>(
      'SELECT * FROM exam_results WHERE LOWER(username) = ? ORDER BY played_at DESC',
      [username.trim().toLowerCase()]
    );
  }
  async getViolationLogsForAttempt(attemptId: number): Promise<Record<string, unknown>[]> {
    const db = await this.getDb();
    return db.getAllAsync<Record<string, unknown>>(
      `SELECT vl.log_id, vl.user_id, vl.attempt_id, vl.scenario_id,
              COALESCE(s.name, vl.scenario_id) AS scenario_name,
              vl.rule_id,
              COALESCE(r.title, vl.rule_id) AS rule_title,
              COALESCE(r.violation_type, 'Traffic Rule') AS violation_type,
              COALESCE(r.demerit_penalty, 10) AS demerit_penalty,
              vl.sign_id,
              ts.name AS sign_name,
              vl.timestamp
       FROM violation_logs vl
       LEFT JOIN scenarios s ON vl.scenario_id = s.scenario_id
       LEFT JOIN lto_rules r ON vl.rule_id = r.rule_id
       LEFT JOIN lto_traffic_signs ts ON vl.sign_id = ts.sign_id
       WHERE vl.attempt_id = ?
       ORDER BY vl.log_id ASC`,
      [attemptId]
    );
  }
  async getTableRows(tableName: string): Promise<Record<string, unknown>[]> {
    const allowed = new Set([
      'users',
      'scenarios',
      'lto_rules',
      'lto_traffic_signs',
      'user_progress',
      'violation_logs',
      'exam_results',
    ]);
    if (!allowed.has(tableName)) return [];
    const db = await this.getDb();
    return db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${tableName}`);
  }
}
export const databaseHelper = new DatabaseHelper();