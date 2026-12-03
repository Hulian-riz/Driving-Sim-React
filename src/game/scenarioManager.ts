export interface DrivingScenario {
  id: string;
  title: string;
  description: string;
  speedLimit: number;
}

export interface QuestProgress {
  scenario: DrivingScenario;
  recordedScore: number | null;
  isCompleted: boolean;
  isFailed: boolean;
}

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function rectsOverlap(a: RectBox, b: RectBox): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export class ScenarioManager {
  static readonly allScenarios: DrivingScenario[] = [
    {
      id: 'zone_intersection',
      title: 'Navigating Your First Busy Intersection',
      description: 'Obey the traffic light, stop behind the white line on red, and never stop inside the yellow box.',
      speedLimit: 40,
    },
    {
      id: 'zone_expressway',
      title: 'Merging onto an Expressway',
      description: 'Merge smoothly across the continuity lines and maintain speed between 40 min and 100 max KM/H.',
      speedLimit: 100,
    },
    {
      id: 'zone_overtaking',
      title: 'Overtaking Safely on a Two-Lane Provincial Road',
      description: 'Do not overtake on solid lines or blind curves; obey speed limits until the restriction ends.',
      speedLimit: 60,
    },
    {
      id: 'zone_rotunda',
      title: 'Approaching a Rotunda (Roundabout)',
      description: 'Slow down at the holding lines, yield to vehicles inside the circle, and enter counter-clockwise.',
      speedLimit: 30,
    },
    {
      id: 'zone_school_pedestrian',
      title: 'Driving Through a School & Pedestrian Zone',
      description: 'You turn onto a street near a local school and hospital. Slow down and yield at pedestrian lanes.',
      speedLimit: 20,
    },
    {
      id: 'zone_roadworks',
      title: 'Navigating Road Construction (Roadworks)',
      description: 'Slow down for men at work, follow transition lines, and pass on the safe side of hazard markers.',
      speedLimit: 40,
    },
    {
      id: 'zone_parking',
      title: 'Finding a Legal Place to Park or Drop Off',
      description: 'Avoid red/yellow curbs, fire hydrants, and loading bays; pull completely inside a legal parking bay.',
      speedLimit: 30,
    },
    {
      id: 'zone_multilane',
      title: 'Sharing Multi-Lane City Avenues',
      description: 'Stay out of Bus/PUJ and bicycle lanes, and cross only at broken lines when turning right.',
      speedLimit: 60,
    },
    {
      id: 'zone_narrow_bridge',
      title: 'Crossing Narrow Bridges & Two-Way Transitions',
      description: 'Slow down where the divided road ends and keep within the black-and-white bridge width markers.',
      speedLimit: 40,
    },
    {
      id: 'zone_railroad',
      title: 'Approaching a Railroad Crossing',
      description: 'Slow down at the advance warning sign, never overtake on the tracks, and yield if visibility is blocked.',
      speedLimit: 30,
    },
  ];

  activeQuests: QuestProgress[] = [];
  currentQuestIndex = 0;
  isInActiveZone = false;
  instructorToast: string | null = null;
  private toastTimer = 0;
  isExamFinished = false;
  finalAverageScore = 0;

  get isExamPassed(): boolean {
    return this.finalAverageScore > 70;
  }

  get currentQuest(): QuestProgress | null {
    return this.currentQuestIndex < this.activeQuests.length
      ? this.activeQuests[this.currentQuestIndex]
      : null;
  }

  startNewExam(
    onResetScore: () => void,
    availableZones: Record<string, RectBox>
  ): void {
    const matched = ScenarioManager.allScenarios.filter((s) =>
      Object.prototype.hasOwnProperty.call(availableZones, s.id)
    );
    const pool = [...(matched.length > 0 ? matched : ScenarioManager.allScenarios)];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    this.activeQuests = pool.slice(0, Math.min(4, pool.length)).map((scenario) => ({
      scenario,
      recordedScore: null,
      isCompleted: false,
      isFailed: false,
    }));

    this.currentQuestIndex = 0;
    this.isInActiveZone = false;
    this.isExamFinished = false;
    this.finalAverageScore = 0;
    onResetScore();

    this.showInstructorMessage(
      `Instructor: Complete the ${this.activeQuests.length} driving scenarios. Good luck!`
    );
  }

  update(
    dt: number,
    params: {
      playerCarRect: RectBox;
      scenarioZones: Record<string, RectBox>;
      liveScore: number;
      onScoreFailThreshold: (recordedScore: number, failed: boolean) => void;
      onNextQuestScoreReset: () => void;
    }
  ): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.instructorToast = null;
    }

    if (this.isExamFinished || !this.currentQuest) return;

    const quest = this.currentQuest;
    const targetZone = params.scenarioZones[quest.scenario.id];

    if (params.liveScore <= 40) {
      this.completeCurrentQuest(
        params.liveScore,
        true,
        params.onScoreFailThreshold,
        params.onNextQuestScoreReset
      );
      return;
    }

    if (targetZone) {
      const overlapping = rectsOverlap(params.playerCarRect, targetZone);
      if (overlapping && !this.isInActiveZone) {
        this.isInActiveZone = true;
        this.showInstructorMessage(`Entered: ${quest.scenario.title}`);
      } else if (!overlapping && this.isInActiveZone) {
        this.isInActiveZone = false;
        this.completeCurrentQuest(
          params.liveScore,
          false,
          params.onScoreFailThreshold,
          params.onNextQuestScoreReset
        );
      }
    }
  }

  private completeCurrentQuest(
    recordedScore: number,
    failed: boolean,
    onScoreFailThreshold: (recordedScore: number, failed: boolean) => void,
    onNextQuestScoreReset: () => void
  ): void {
    const quest = this.activeQuests[this.currentQuestIndex];
    quest.recordedScore = recordedScore;
    quest.isCompleted = true;
    quest.isFailed = failed;

    this.showInstructorMessage(
      failed
        ? `Instructor: Failed (${quest.scenario.title})`
        : 'Instructor: Great! Proceed to the next quest.'
    );
    onScoreFailThreshold(recordedScore, failed);

    this.currentQuestIndex++;
    this.isInActiveZone = false;

    if (this.currentQuestIndex >= this.activeQuests.length) {
      const sum = this.activeQuests.reduce(
        (total, q) => total + (q.recordedScore ?? 0),
        0
      );
      this.finalAverageScore = sum / Math.max(1, this.activeQuests.length);
      this.isExamFinished = true;
    } else {
      onNextQuestScoreReset();
    }
  }

  private showInstructorMessage(msg: string): void {
    this.instructorToast = msg;
    this.toastTimer = 3.5;
  }
}