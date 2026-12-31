export const ALL_MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'rear_delts',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
] as const;

export type MuscleGroup = (typeof ALL_MUSCLE_GROUPS)[number];
export type MuscleGroupId = MuscleGroup;

export const MUSCLE_LABELS_RU: Record<MuscleGroup, string> = {
  chest: 'Грудь',
  back: 'Спина',
  shoulders: 'Плечи',
  rear_delts: 'Задняя дельта',
  biceps: 'Бицепс',
  triceps: 'Трицепс',
  forearms: 'Предплечья',
  abs: 'Пресс',
  quads: 'Квадрицепс',
  hamstrings: 'Бицепс бедра',
  glutes: 'Ягодицы',
  calves: 'Икры',
};

export type ExerciseInputMode = 'weighted' | 'bodyweight' | 'assisted';

export const EXERCISE_INPUT_MODE_LABELS_RU: Record<ExerciseInputMode, string> = {
  weighted: 'С весом',
  bodyweight: 'Свой вес',
  assisted: 'Противовес',
};

export const ALL_EXERCISE_POSES = [
  // Legs (14)
  'squat_back',
  'squat_front',
  'hack_squat',
  'leg_press',
  'bulgarian_split_squat',
  'lunge_dumbbell',
  'romanian_deadlift',
  'deadlift',
  'leg_extension',
  'leg_curl_lying',
  'leg_curl_seated',
  'hip_thrust',
  'calf_raise_standing',
  'calf_raise_seated',
  // Push (10)
  'bench_barbell',
  'bench_dumbbell',
  'incline_bench',
  'fly_cable',
  'pushup',
  'dip',
  'ohp_barbell',
  'ohp_dumbbell',
  'lateral_raise',
  'rear_delt_fly',
  // Pull (6)
  'pullup',
  'pulldown_wide',
  'row_barbell',
  'row_dumbbell',
  'row_cable',
  'back_extension',
  // Arms & Core (10)
  'curl_barbell',
  'curl_dumbbell',
  'hammer_curl',
  'tricep_pushdown',
  'tricep_overhead',
  'skullcrusher',
  'wrist_curl',
  'plank',
  'crunch',
  'hanging_leg_raise',
] as const;

export type CanonicalExercisePose = (typeof ALL_EXERCISE_POSES)[number];

export const LEGACY_EXERCISE_POSES = [
  'bench_flat',
  'bench_incline',
  'pulldown',
  'row_bent',
  'squat',
  'leg_curl',
  'calf_raise',
  'ohp',
  'curl',
  'tricep_push',
  'core',
] as const;

export type LegacyExercisePose = (typeof LEGACY_EXERCISE_POSES)[number];

export type ExercisePose = CanonicalExercisePose | LegacyExercisePose;

export const LEGACY_POSE_FALLBACK_MAP: Record<LegacyExercisePose, CanonicalExercisePose> = {
  bench_flat: 'bench_barbell',
  bench_incline: 'incline_bench',
  pulldown: 'pulldown_wide',
  row_bent: 'row_barbell',
  squat: 'squat_back',
  leg_curl: 'leg_curl_lying',
  calf_raise: 'calf_raise_standing',
  ohp: 'ohp_barbell',
  curl: 'curl_barbell',
  tricep_push: 'tricep_pushdown',
  core: 'crunch',
};

const CANONICAL_POSE_SET = new Set<string>(ALL_EXERCISE_POSES);

export function normalizeExercisePose(pose: string): CanonicalExercisePose {
  if (CANONICAL_POSE_SET.has(pose)) {
    return pose as CanonicalExercisePose;
  }
  if (pose in LEGACY_POSE_FALLBACK_MAP) {
    return LEGACY_POSE_FALLBACK_MAP[pose as LegacyExercisePose];
  }
  return 'bench_barbell';
}

export const EXERCISE_POSE_LABELS_RU: Record<ExercisePose, string> = {
  // Canonical legs
  squat_back: 'Приседания со штангой на спине',
  squat_front: 'Фронтальные приседания',
  hack_squat: 'Гакк-приседания',
  leg_press: 'Жим ногами',
  bulgarian_split_squat: 'Болгарские выпады',
  lunge_dumbbell: 'Выпады с гантелями',
  romanian_deadlift: 'Румынская тяга',
  deadlift: 'Становая тяга',
  leg_extension: 'Разгибание ног',
  leg_curl_lying: 'Сгибание ног лёжа',
  leg_curl_seated: 'Сгибание ног сидя',
  hip_thrust: 'Ягодичный мост',
  calf_raise_standing: 'Подъём на носки стоя',
  calf_raise_seated: 'Подъём на носки сидя',
  // Canonical push
  bench_barbell: 'Жим штанги лёжа',
  bench_dumbbell: 'Жим гантелей лёжа',
  incline_bench: 'Жим на наклонной скамье',
  fly_cable: 'Сведение рук',
  pushup: 'Отжимания от пола',
  dip: 'Отжимания на брусьях',
  ohp_barbell: 'Жим штанги над головой',
  ohp_dumbbell: 'Жим гантелей сидя',
  lateral_raise: 'Махи в стороны',
  rear_delt_fly: 'Разведение на заднюю дельту',
  // Canonical pull
  pullup: 'Подтягивания',
  pulldown_wide: 'Тяга верхнего блока',
  row_barbell: 'Тяга штанги в наклоне',
  row_dumbbell: 'Тяга гантели одной рукой',
  row_cable: 'Горизонтальная тяга сидя',
  back_extension: 'Гиперэкстензия',
  // Canonical arms & core
  curl_barbell: 'Подъём штанги на бицепс',
  curl_dumbbell: 'Сгибания с гантелями',
  hammer_curl: 'Молотки с гантелями',
  tricep_pushdown: 'Разгибание на трицепс в блоке',
  tricep_overhead: 'Разгибание из-за головы',
  skullcrusher: 'Французский жим лёжа',
  wrist_curl: 'Сгибание запястий',
  plank: 'Планка',
  crunch: 'Скручивания на пресс',
  hanging_leg_raise: 'Подъём ног в висе',
  // Legacy aliases
  bench_flat: 'Жим лёжа',
  bench_incline: 'Жим на наклонной',
  pulldown: 'Тяга сверху',
  row_bent: 'Тяга в наклоне',
  squat: 'Приседания',
  leg_curl: 'Сгибание ног',
  calf_raise: 'Подъём на носки',
  ohp: 'Жим над головой',
  curl: 'Сгибания на бицепс',
  tricep_push: 'Разгибания на трицепс',
  core: 'Пресс / корпус',
};

export interface ExerciseDefinition {
  id: string;
  name: string;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  inputMode: ExerciseInputMode;
  pose: ExercisePose;
  equipmentLabel: string;
  defaultWeightStep: number;
  imageUrl?: string;
  isCustom?: boolean;
  updatedAt?: string;
  deletedAt?: string;
}

export interface CustomExercise extends ExerciseDefinition {
  isCustom: true;
  updatedAt: string;
}

export type RirValue = 0 | 1 | 2 | 3 | 4;

export interface WorkoutSet {
  id: string;
  weightKg: number;
  reps: number;
  rir: RirValue;
  isWarmup: boolean;
  completed: boolean;
}

export interface WorkoutExerciseLog {
  id: string;
  exerciseId: string;
  notes?: string;
  sets: WorkoutSet[];
}

export type WorkoutIntensity = 'light' | 'medium' | 'heavy';

export type Rating1To5 = 1 | 2 | 3 | 4 | 5;

export interface WorkoutFeedback {
  energyLevel: Rating1To5;
  sessionFeel: Rating1To5;
  bodyReadiness: Rating1To5;
  painOrTightMuscles?: MuscleGroup[];
  note?: string;
  submittedAt: string;
}

export interface DailyCheckIn {
  id: string;
  date: string;
  energyLevel: Rating1To5;
  bodyFeel: Rating1To5;
  sorenessLevel: Rating1To5;
  soreMuscles?: MuscleGroup[];
  note?: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface FavoriteExercisesState {
  ids: string[];
  updatedAt: string;
}

export interface WorkoutSession {
  id: string;
  title: string;
  templateId?: string;
  startedAt: string;
  finishedAt: string;
  notes?: string;
  feedback?: WorkoutFeedback;
  exercises: WorkoutExerciseLog[];
  updatedAt: string;
  deletedAt?: string;
}

export interface ActiveWorkoutDraft {
  id: string;
  title: string;
  templateId?: string;
  targetDate?: string;
  startedAt: string;
  notes: string;
  exercises: WorkoutExerciseLog[];
}

export interface TemplateExerciseItem {
  exerciseId: string;
  targetSets: number;
  targetRepsHint: string;
  targetRir: RirValue;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  description: string;
  items: TemplateExerciseItem[];
  isBuiltIn?: boolean;
  updatedAt: string;
  deletedAt?: string;
}

/** @deprecated Совместимость со старыми резервными копиями */
export type SleepSource =
  | 'manual'
  | 'fitbit'
  | 'google_health'
  | 'health_connect'
  | 'csv'
  | 'json';

/** @deprecated Совместимость со старыми резервными копиями */
export interface SleepEntry {
  id: string;
  date: string;
  durationMin: number;
  deepMin?: number;
  remMin?: number;
  lightMin?: number;
  awakeMin?: number;
  score?: number;
  source: SleepSource;
  updatedAt: string;
  deletedAt?: string;
}

export type MuscleReadinessStatus =
  | 'overloaded'
  | 'recovering'
  | 'ready'
  | 'fresh';

export const MUSCLE_STATUS_LABELS_RU: Record<MuscleReadinessStatus, string> = {
  overloaded: 'Перегружена',
  recovering: 'Восстанавливается',
  ready: 'Готова',
  fresh: 'Давно не было',
};

export const MUSCLE_STATUS_COLORS: Record<MuscleReadinessStatus, string> = {
  overloaded: '#EF4444',
  recovering: '#F59E0B',
  ready: '#4ADE80',
  fresh: '#52525B',
};

export interface MuscleWindowStats {
  workingSets: number;
  effectiveSets: number;
  tonnageKg: number;
  avgRir: number | null;
  nearFailureSets: number;
  bestE1RmKg: number | null;
}

export interface RecentMuscleExerciseSummary {
  exerciseId: string;
  exerciseName: string;
  role: 'primary' | 'secondary';
  workingSets: number;
  topSetLabel: string;
  lastTrainedAt: string;
}

export interface MuscleAnalysis {
  muscle: MuscleGroup;
  labelRu: string;
  status: MuscleReadinessStatus;
  statusLabelRu: string;
  color: string;
  fatigueScore: number;
  daysSinceLastTrained: number | null;
  lastTrainedAt: string | null;
  stats7d: MuscleWindowStats;
  stats14d: MuscleWindowStats;
  setsDeltaPct: number | null;
  tonnageDeltaPct: number | null;
  heavierThanBaseline: boolean;
  sleepPenaltyApplied: boolean;
  reasonText: string;
  recommendationText: string;
  recentExercises: RecentMuscleExerciseSummary[];
}

/** @deprecated Совместимость со старыми резервными копиями */
export interface SleepRecoverySummary {
  avgDurationMin: number | null;
  daysCounted: number;
  latestEntry: SleepEntry | null;
  recoveryMultiplier: number;
  isSleepLow: boolean;
  noteRu: string;
}

export interface DailyWorkingSetsPoint {
  dateKey: string;
  label: string;
  sets: number;
  isToday: boolean;
}

export interface WeeklyOverviewMetrics {
  workoutsCount: number;
  weeklyTarget: number;
  dailyWorkingSets: DailyWorkingSetsPoint[];
  dailyTonnage: number[];
  totalSets: number;
  totalTonnageKg: number;
  streakWeeks: number;
}

export interface SmartOverviewSummary {
  generatedAt: string;
  muscles: Record<MuscleGroup, MuscleAnalysis>;
  sortedMuscles: MuscleAnalysis[];
  recommendedMuscles: MuscleGroup[];
  sparedMuscles: MuscleGroup[];
  headlineRu: string;
  workouts7d: number;
  workingSets7d: number;
  tonnage7dKg: number;
  /** @deprecated Совместимость со старыми резервными копиями */
  sleep?: SleepRecoverySummary;
}

export interface WorkoutIntensityResult {
  intensity: WorkoutIntensity;
  score: number;
  labelRu: string;
  workingSets: number;
  autoFeederSets?: number;
  rir0Sets?: number;
  nearFailureSets: number;
  avgRir: number | null;
  detailRu: string;
}

export interface CalendarDayWorkoutItem {
  workout: WorkoutSession;
  intensity: WorkoutIntensity;
  intensityLabelRu: string;
  workingSets: number;
  tonnageKg: number;
}

export interface CalendarDaySummary {
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  workouts: CalendarDayWorkoutItem[];
  dominantIntensity: 'none' | WorkoutIntensity;
  workoutsCount: number;
  totalWorkingSets: number;
  totalTonnageKg: number;
  checkIn: DailyCheckIn | null;
}

export interface CalendarMonthData {
  year: number;
  monthIndex: number;
  monthLabelRu: string;
  days: CalendarDaySummary[];
  summary: {
    workoutsCount: number;
    lightCount: number;
    mediumCount: number;
    heavyCount: number;
    totalSets: number;
    totalTonnageKg: number;
    checkInsCount: number;
  };
}

export type BlockPhase =
  | 'building_base'
  | 'ramp_up'
  | 'working_block'
  | 'high_accumulation'
  | 'deload_recommended';

export interface WeeklyBlockPoint {
  weekStartKey: string;
  weekLabel: string;
  workingSets: number;
  weightedLoad: number;
  workoutsCount: number;
  intensity: 'none' | WorkoutIntensity;
  avgEnergy: number | null;
  avgBodyReadiness: number | null;
}

export interface MuscleCumulativeState {
  muscle: MuscleGroup;
  labelRu: string;
  weeklySets4wAvg: number;
  currentWeekSets: number;
  acuteLoad: number;
  chronicLoad: number;
  acwr: number | null;
  consecutiveMediumHeavyWeeks: number;
  recentPainFlag: boolean;
  recentSorenessFlag: boolean;
  deloadRecommended: boolean;
  cueRu: string;
  cueTone: 'neutral' | 'positive' | 'caution' | 'deload';
}

export interface PeriodizationAnalysis {
  phase: BlockPhase;
  phaseLabelRu: string;
  activeWeeksCount: number;
  consecutiveHeavyWeeks: number;
  acuteLoad: number;
  chronicLoad: number;
  acwr: number | null;
  avgRecentEnergy: number | null;
  avgRecentReadiness: number | null;
  recentPainMuscles: MuscleGroup[];
  deloadRecommended: boolean;
  headlineRu: string;
  rationaleRu: string;
  deloadPlanRu: string | null;
  weeklyPoints: WeeklyBlockPoint[];
  muscles: MuscleCumulativeState[];
}

export const SYNC_CODE_HEADER = 'X-Sync-Code';

export type FocusTargetId =
  | 'maintenance'
  | 'legs'
  | 'upper_push'
  | 'upper_pull'
  | 'arms'
  | MuscleGroup;

export interface TrainingFocusGoal {
  target: FocusTargetId;
  periodWeeks: number | null;
  startedAt: string;
  endsAt?: string | null;
  weeklySetTarget?: number;
  updatedAt: string;
}

export interface ProfileCheckResponse {
  ok: true;
  exists: boolean;
  workoutsCount: number;
}

export interface TreckerDatabaseSnapshot {
  version: number;
  updatedAt: string;
  workouts: WorkoutSession[];
  customExercises: CustomExercise[];
  templates: WorkoutTemplate[];
  /** @deprecated Совместимость со старыми резервными копиями */
  sleepEntries?: SleepEntry[];
  dailyCheckIns?: DailyCheckIn[];
  favorites?: FavoriteExercisesState;
  focusGoal?: TrainingFocusGoal;
}

export interface SyncPushPayload {
  workouts?: WorkoutSession[];
  customExercises?: CustomExercise[];
  templates?: WorkoutTemplate[];
  /** @deprecated Совместимость со старыми резервными копиями */
  sleepEntries?: SleepEntry[];
  dailyCheckIns?: DailyCheckIn[];
  favorites?: FavoriteExercisesState;
  focusGoal?: TrainingFocusGoal;
}

export interface SyncPushResponse {
  ok: true;
  applied: {
    workouts: number;
    customExercises: number;
    templates: number;
    sleepEntries: number;
    dailyCheckIns?: number;
    favorites?: number;
    focusGoal?: number;
  };
  snapshot: TreckerDatabaseSnapshot;
}

export interface HealthResponse {
  ok: true;
  version: string;
  now: string;
}

export interface SyncSettings {
  apiBaseUrl: string;
  apiKey: string;
}

export interface SyncRuntimeState {
  status: 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export interface PendingMutations {
  workouts: WorkoutSession[];
  customExercises: CustomExercise[];
  templates: WorkoutTemplate[];
  /** @deprecated Совместимость со старыми резервными копиями */
  sleepEntries?: SleepEntry[];
  dailyCheckIns: DailyCheckIn[];
  favorites?: FavoriteExercisesState;
  focusGoal?: TrainingFocusGoal;
}

export interface ExercisePerformanceHint {
  lastTrainedAt: string | null;
  lastSessionLabel: string | null;
  targetHint: string;
  prefillWeightKg: number;
  prefillReps: number;
  prefillRir: RirValue;
}

export interface ExerciseProgressPoint {
  date: string;
  label: string;
  bestE1RmKg: number | null;
  maxWeightKg: number;
  maxReps: number;
  workingSets: number;
  tonnageKg: number;
}
