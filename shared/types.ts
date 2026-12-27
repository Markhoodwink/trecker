export const ALL_MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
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

export const MUSCLE_LABELS_RU: Record<MuscleGroup, string> = {
  chest: 'Грудь',
  back: 'Спина',
  shoulders: 'Плечи',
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
  'bench_flat',
  'bench_incline',
  'fly_cable',
  'dip',
  'pullup',
  'pulldown',
  'row_bent',
  'row_cable',
  'deadlift',
  'squat',
  'leg_press',
  'leg_extension',
  'leg_curl',
  'calf_raise',
  'ohp',
  'lateral_raise',
  'curl',
  'tricep_push',
  'core',
  'hip_thrust',
] as const;

export type ExercisePose = (typeof ALL_EXERCISE_POSES)[number];

export const EXERCISE_POSE_LABELS_RU: Record<ExercisePose, string> = {
  bench_flat: 'Жим лёжа',
  bench_incline: 'Жим на наклонной',
  fly_cable: 'Сведение рук',
  dip: 'Брусья',
  pullup: 'Подтягивания',
  pulldown: 'Тяга сверху',
  row_bent: 'Тяга в наклоне',
  row_cable: 'Тяга сидя',
  deadlift: 'Становая / румынская',
  squat: 'Приседания',
  leg_press: 'Жим ногами',
  leg_extension: 'Разгибание ног',
  leg_curl: 'Сгибание ног',
  calf_raise: 'Подъём на носки',
  ohp: 'Жим над головой',
  lateral_raise: 'Махи в стороны',
  curl: 'Сгибания на бицепс',
  tricep_push: 'Разгибания на трицепс',
  core: 'Пресс / корпус',
  hip_thrust: 'Ягодичный мост',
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

export interface WorkoutSession {
  id: string;
  title: string;
  templateId?: string;
  startedAt: string;
  finishedAt: string;
  notes?: string;
  exercises: WorkoutExerciseLog[];
  updatedAt: string;
  deletedAt?: string;
}

export interface ActiveWorkoutDraft {
  id: string;
  title: string;
  templateId?: string;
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

export type SleepSource =
  | 'manual'
  | 'fitbit'
  | 'google_health'
  | 'health_connect'
  | 'csv'
  | 'json';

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
  recovering: '#991B1B',
  ready: '#D4D4D8',
  fresh: '#3F3F46',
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

export interface SleepRecoverySummary {
  avgDurationMin: number | null;
  daysCounted: number;
  latestEntry: SleepEntry | null;
  recoveryMultiplier: number;
  isSleepLow: boolean;
  noteRu: string;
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
  sleep: SleepRecoverySummary;
}

export interface TreckerDatabaseSnapshot {
  version: number;
  updatedAt: string;
  workouts: WorkoutSession[];
  customExercises: CustomExercise[];
  templates: WorkoutTemplate[];
  sleepEntries: SleepEntry[];
}

export interface SyncPushPayload {
  workouts?: WorkoutSession[];
  customExercises?: CustomExercise[];
  templates?: WorkoutTemplate[];
  sleepEntries?: SleepEntry[];
}

export interface SyncPushResponse {
  ok: true;
  applied: {
    workouts: number;
    customExercises: number;
    templates: number;
    sleepEntries: number;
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
  sleepEntries: SleepEntry[];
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
