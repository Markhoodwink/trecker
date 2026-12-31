import {
  ALL_MUSCLE_GROUPS,
  MUSCLE_LABELS_RU,
  type DailyCheckIn,
  type ExerciseDefinition,
  type ExerciseInputMode,
  type MuscleAnalysis,
  type MuscleGroup,
  type PeriodizationAnalysis,
  type RirValue,
  type TrainingFocusGoal,
  type WeeklyBlockPoint,
  type WorkoutIntensity,
  type WorkoutSession,
  type WorkoutSet,
} from '../../shared/types';
import { APP_VERSION } from '../data/changelog';
import {
  ANALYTICS_MODEL_CONFIG,
  calculateE1RmKg,
  getWorkoutPersonalRecords,
} from './analytics';
import {
  classifyWorkoutExerciseSets,
  getExerciseLoadTier,
  type ExerciseLoadTier,
} from './exerciseBiomechanics';
import { getFocusProgress, getFocusTargetLabel } from './focusGoal';
import { formatDateRu, formatSetBriefRu, getTodayDateKey } from './format';
import {
  classifyWorkoutIntensity,
  PERIODIZATION_MODEL_CONFIG,
  toLocalDateKey,
} from './periodization';

export {
  buildExportFilename,
  copyTextToClipboard,
  downloadTextFile,
  formatAiStatsJson,
  formatAiStatsMarkdown,
} from './aiStatsFormatters';

export type AiExportPeriodPreset = '7d' | '14d' | '30d' | '90d' | 'all' | 'custom';
export type AiExportFormat = 'markdown' | 'json';

export interface AiExportRange {
  fromDateKey: string | null;
  toDateKey: string | null;
  labelRu: string;
}

export interface AiExportRirDistribution {
  rir0: number;
  rir1: number;
  rir2: number;
  rir3: number;
  rir4Plus: number;
}

export interface AiExportPeriodComparison {
  labelRu: string;
  workoutsCount: number;
  workingSets: number;
  tonnageKg: number;
  avgRir: number | null;
  workoutsDeltaPct: number | null;
  setsDeltaPct: number | null;
  tonnageDeltaPct: number | null;
}

export interface AiExportMuscleSummary {
  muscle: MuscleGroup;
  labelRu: string;
  workingSets: number;
  effectiveSets: number;
  weeklySetsInPeriod: number;
  tonnageKg: number;
  avgRir: number | null;
  nearFailureSets: number;
  rirDistribution: AiExportRirDistribution;
  currentStatusRu: string;
  currentFatigueScore: number;
  daysSinceLastTrained: number | null;
  stats7dWorkingSets: number;
  stats14dWorkingSets: number;
  setsDeltaPct: number | null;
  tonnageDeltaPct: number | null;
  heavierThanBaseline: boolean;
  cumulative: {
    weeklySets4wAvg: number;
    acuteLoad: number;
    chronicLoad: number;
    acwr: number | null;
    consecutiveMediumHeavyWeeks: number;
    recentPainFlag: boolean;
    recentSorenessFlag: boolean;
    deloadRecommended: boolean;
    cueRu: string;
  };
}

export interface AiExportExerciseSessionPoint {
  date: string;
  workingSets: number;
  tonnageKg: number;
  avgRir: number | null;
  topSetLabel: string;
  topE1RmKg: number | null;
}

export interface AiExportExerciseSummary {
  exerciseId: string;
  name: string;
  equipmentLabel: string;
  loadTier: ExerciseLoadTier;
  inputMode: ExerciseInputMode;
  primaryMusclesRu: string[];
  secondaryMusclesRu: string[];
  sessionsCount: number;
  workingSets: number;
  warmupSetsCount: number;
  tonnageKg: number;
  avgRir: number | null;
  nearFailureSets: number;
  firstTopSetLabel: string;
  latestTopSetLabel: string;
  bestWeightKg: number | null;
  bestReps: number;
  bestE1RmKg: number | null;
  firstE1RmKg: number | null;
  latestE1RmKg: number | null;
  e1RmDeltaKg: number | null;
  e1RmDeltaPct: number | null;
  notes: string[];
  sessionHistory: AiExportExerciseSessionPoint[];
}

export interface AiExportStructuredSet {
  weightKg: number;
  reps: number;
  rir: RirValue;
  isWarmup: boolean;
  completed: boolean;
  e1RmKg: number | null;
}

export interface AiExportWorkoutItem {
  date: string;
  weekdayRu: string;
  startedAt: string;
  finishedAt: string;
  templateId?: string;
  title: string;
  intensity: WorkoutIntensity;
  intensityScore: number;
  intensityLabelRu: string;
  intensityDetailRu: string;
  workingSets: number;
  autoFeederSetsCount: number;
  warmupSetsCount: number;
  incompleteSetsCount: number;
  tonnageKg: number;
  avgRir: number | null;
  nearFailureSets: number;
  primaryMusclesRu: string[];
  secondaryMusclesRu: string[];
  personalRecords: Array<{ exerciseName: string; kind: string; setLabel: string }>;
  notes?: string;
  feedback?: {
    energyLevel: number;
    sessionFeel: number;
    bodyReadiness: number;
    painOrTightMuscles: string[];
    note?: string;
  };
  exercises: Array<{
    exerciseId: string;
    name: string;
    notes?: string;
    workingSets: string[];
    sets: AiExportStructuredSet[];
  }>;
}

export interface AiExportCheckInItem {
  date: string;
  energyLevel: number;
  bodyFeel: number;
  sorenessLevel: number;
  soreMuscles: string[];
  note?: string;
}

export interface AiStatsExportPayload {
  schemaVersion: 2;
  generatedAt: string;
  period: AiExportRange;
  analyticsConfig: {
    appVersion: string;
    fatigue: typeof ANALYTICS_MODEL_CONFIG;
    intensity: typeof PERIODIZATION_MODEL_CONFIG;
  };
  summary: {
    workoutsCount: number;
    workingSets: number;
    autoFeederSetsCount: number;
    warmupSetsCount: number;
    incompleteSetsCount: number;
    tonnageKg: number;
    lightCount: number;
    mediumCount: number;
    heavyCount: number;
    avgRir: number | null;
    nearFailureSets: number;
    rirDistribution: AiExportRirDistribution;
    personalRecordsCount: number;
    checkInsCount: number;
  };
  frequency: {
    periodDays: number;
    workoutsPerWeek: number;
    avgDaysBetweenWorkouts: number | null;
    minDaysBetweenWorkouts: number | null;
    maxGapDays: number | null;
  };
  previousPeriodComparison: AiExportPeriodComparison | null;
  subjectiveSummary: {
    checkInsCount: number;
    avgEnergy: number | null;
    avgBodyFeel: number | null;
    avgSoreness: number | null;
    feedbackCount: number;
    avgPostWorkoutEnergy: number | null;
    avgSessionFeel: number | null;
    avgBodyReadiness: number | null;
    topSoreMuscles: Array<{ labelRu: string; count: number }>;
    topPainMuscles: Array<{ labelRu: string; count: number }>;
  };
  focusGoal: {
    targetLabelRu: string;
    periodWeeks: number | null;
    weeklySetTarget: number | null;
    workingSets7d: number;
    remainingSets: number;
    completionPct: number;
    daysRemaining: number | null;
    isExpired: boolean;
  } | null;
  periodization: {
    phaseLabelRu: string;
    activeWeeksCount: number;
    consecutiveHeavyWeeks: number;
    acwr: number | null;
    avgRecentEnergy: number | null;
    avgRecentReadiness: number | null;
    recentPainMusclesRu: string[];
    headlineRu: string;
    rationaleRu: string;
    deloadRecommended: boolean;
    deloadPlanRu: string | null;
    weeklyPoints: WeeklyBlockPoint[];
  };
  muscles: AiExportMuscleSummary[];
  exercises: AiExportExerciseSummary[];
  checkIns: AiExportCheckInItem[];
  workouts: AiExportWorkoutItem[];
}

const WEEKDAYS_RU = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] as const;
const DAY_MS = 86_400_000;

function isCompletedWorkingSet(set: WorkoutSet): boolean {
  return !set.isWarmup && set.completed && set.reps > 0;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function computeDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function createEmptyRirDist(): AiExportRirDistribution {
  return { rir0: 0, rir1: 0, rir2: 0, rir3: 0, rir4Plus: 0 };
}

function addRirToDist(dist: AiExportRirDistribution, rir: RirValue): void {
  if (rir <= 0) dist.rir0 += 1;
  else if (rir === 1) dist.rir1 += 1;
  else if (rir === 2) dist.rir2 += 1;
  else if (rir === 3) dist.rir3 += 1;
  else dist.rir4Plus += 1;
}

function parseDateKeyLocalNoon(dateKey: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
}

function getWorkoutDateKey(workout: WorkoutSession): string | null {
  const parsed = Date.parse(workout.finishedAt || workout.startedAt);
  if (Number.isNaN(parsed)) return null;
  return toLocalDateKey(new Date(parsed));
}

function shiftDateKey(base: Date, daysDelta: number): string {
  return getTodayDateKey(new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysDelta));
}

function isDateKeyInRange(dateKey: string, fromKey: string | null, toKey: string | null): boolean {
  if (fromKey && dateKey < fromKey) return false;
  if (toKey && dateKey > toKey) return false;
  return true;
}

function daysBetweenKeys(fromKey: string, toKey: string): number {
  const a = parseDateKeyLocalNoon(fromKey);
  const b = parseDateKeyLocalNoon(toKey);
  if (!a || !b) return 1;
  return Math.max(1, Math.round((b.getTime() - a.getTime()) / DAY_MS) + 1);
}

function pickTopSet(sets: WorkoutSet[], inputMode: ExerciseInputMode): WorkoutSet {
  let best = sets[0];
  let bestScore = -Infinity;
  for (const set of sets) {
    const score =
      inputMode === 'assisted'
        ? -set.weightKg * 100 + set.reps
        : inputMode === 'bodyweight'
          ? set.weightKg * 100 + set.reps
          : (calculateE1RmKg(set.weightKg, set.reps) ?? set.reps);
    if (score > bestScore) {
      bestScore = score;
      best = set;
    }
  }
  return best;
}

export function resolveExportDateRange(
  preset: AiExportPeriodPreset,
  customFrom: string,
  customTo: string,
  now: Date = new Date(),
): AiExportRange {
  const todayKey = getTodayDateKey(now);
  switch (preset) {
    case '7d':
      return { fromDateKey: shiftDateKey(now, -6), toDateKey: todayKey, labelRu: 'Последние 7 дней' };
    case '14d':
      return { fromDateKey: shiftDateKey(now, -13), toDateKey: todayKey, labelRu: 'Последние 14 дней' };
    case '30d':
      return { fromDateKey: shiftDateKey(now, -29), toDateKey: todayKey, labelRu: 'Последние 30 дней' };
    case '90d':
      return { fromDateKey: shiftDateKey(now, -89), toDateKey: todayKey, labelRu: 'Последние 90 дней' };
    case 'all':
      return { fromDateKey: null, toDateKey: null, labelRu: 'Всё время' };
    case 'custom': {
      const from = customFrom.trim() || null;
      const to = customTo.trim() || null;
      if (from && to && from > to) {
        return { fromDateKey: to, toDateKey: from, labelRu: `${formatDateRu(to)} — ${formatDateRu(from)}` };
      }
      if (from && to) return { fromDateKey: from, toDateKey: to, labelRu: `${formatDateRu(from)} — ${formatDateRu(to)}` };
      if (from) return { fromDateKey: from, toDateKey: null, labelRu: `С ${formatDateRu(from)}` };
      if (to) return { fromDateKey: null, toDateKey: to, labelRu: `По ${formatDateRu(to)}` };
      return { fromDateKey: null, toDateKey: null, labelRu: 'Свой период (все даты)' };
    }
  }
}

export interface BuildAiStatsParams {
  workouts: WorkoutSession[];
  dailyCheckIns: DailyCheckIn[];
  allExercises: ExerciseDefinition[];
  muscles: Record<MuscleGroup, MuscleAnalysis>;
  periodization: PeriodizationAnalysis;
  focusGoal?: TrainingFocusGoal;
  range: AiExportRange;
  now?: Date;
}

export function buildAiStatsPayload(params: BuildAiStatsParams): AiStatsExportPayload {
  const { workouts, dailyCheckIns, allExercises, muscles, periodization, focusGoal, range } = params;
  const now = params.now ?? new Date();
  const exerciseMap = new Map(allExercises.map((ex) => [ex.id, ex]));
  const cumulativeByMuscle = new Map(periodization.muscles.map((m) => [m.muscle, m]));

  const activeWorkouts = workouts.filter((w) => !w.deletedAt);
  const filteredWorkouts = activeWorkouts
    .map((workout) => ({ workout, dateKey: getWorkoutDateKey(workout) }))
    .filter((item): item is { workout: WorkoutSession; dateKey: string } =>
      item.dateKey !== null && isDateKeyInRange(item.dateKey, range.fromDateKey, range.toDateKey),
    )
    .sort((a, b) => Date.parse(a.workout.finishedAt || a.workout.startedAt) - Date.parse(b.workout.finishedAt || b.workout.startedAt));

  const latestCheckInByDate = new Map<string, DailyCheckIn>();
  for (const ci of dailyCheckIns) {
    if (ci.deletedAt || !isDateKeyInRange(ci.date, range.fromDateKey, range.toDateKey)) continue;
    const prev = latestCheckInByDate.get(ci.date);
    if (!prev || ci.updatedAt.localeCompare(prev.updatedAt) >= 0) latestCheckInByDate.set(ci.date, ci);
  }
  const filteredCheckIns = Array.from(latestCheckInByDate.values()).sort((a, b) => a.date.localeCompare(b.date));

  const effectiveFrom = range.fromDateKey ?? filteredWorkouts[0]?.dateKey ?? getTodayDateKey(now);
  const effectiveTo = range.toDateKey ?? filteredWorkouts[filteredWorkouts.length - 1]?.dateKey ?? getTodayDateKey(now);
  const periodDays = daysBetweenKeys(effectiveFrom, effectiveTo);
  const periodWeeks = Math.max(1 / 7, periodDays / 7);

  const muscleAcc = new Map<MuscleGroup, {
    workingSets: number; effectiveSets: number; tonnageKg: number;
    rirSum: number; rirCount: number; nearFailureSets: number; rirDist: AiExportRirDistribution;
  }>();
  for (const m of ALL_MUSCLE_GROUPS) {
    muscleAcc.set(m, {
      workingSets: 0, effectiveSets: 0, tonnageKg: 0,
      rirSum: 0, rirCount: 0, nearFailureSets: 0, rirDist: createEmptyRirDist(),
    });
  }

  interface ExAcc {
    def: ExerciseDefinition;
    sessionsCount: number; workingSets: number; warmupSetsCount: number; tonnageKg: number;
    rirSum: number; rirCount: number; nearFailureSets: number;
    firstTopSet: WorkoutSet; latestTopSet: WorkoutSet;
    bestWeightKg: number | null; bestReps: number; bestE1RmKg: number | null;
    firstE1RmKg: number | null; latestE1RmKg: number | null;
    notes: string[]; sessionHistory: AiExportExerciseSessionPoint[];
  }
  const exAcc = new Map<string, ExAcc>();

  let totalSets = 0;
  let totalAutoFeeders = 0;
  let totalWarmups = 0;
  let totalIncomplete = 0;
  let totalTonnage = 0;
  let rirSum = 0;
  let rirCount = 0;
  let nearFailureSets = 0;
  const globalRirDist = createEmptyRirDist();
  let personalRecordsCount = 0;
  let lightCount = 0;
  let mediumCount = 0;
  let heavyCount = 0;

  let fbCount = 0;
  let fbEnergySum = 0;
  let fbFeelSum = 0;
  let fbReadySum = 0;
  const painCounts = new Map<string, number>();

  const workoutItems: AiExportWorkoutItem[] = [];

  for (const { workout, dateKey } of filteredWorkouts) {
    const workoutTs = Date.parse(workout.finishedAt || workout.startedAt);
    const priorWorkouts = activeWorkouts.filter((w) => {
      if (w.id === workout.id) return false;
      const ts = Date.parse(w.finishedAt || w.startedAt);
      return !Number.isNaN(ts) && ts < workoutTs;
    });
    const cls = classifyWorkoutIntensity(workout, allExercises, activeWorkouts);
    const prs = getWorkoutPersonalRecords(workout, priorWorkouts, allExercises);
    const weekdayRu = WEEKDAYS_RU[new Date(workoutTs).getDay()] ?? '';

    let wSets = 0;
    let wAutoFeeders = 0;
    let wWarmups = 0;
    let wIncomplete = 0;
    let wTonnage = 0;
    let wRirSum = 0;
    let wRirCount = 0;
    let wNearFail = 0;
    const wPrimary = new Set<MuscleGroup>();
    const wSecondary = new Set<MuscleGroup>();
    const exerciseLogs: AiExportWorkoutItem['exercises'] = [];

    for (const log of workout.exercises) {
      const def = exerciseMap.get(log.exerciseId);
      const inputMode: ExerciseInputMode = def?.inputMode ?? 'weighted';
      const warmups = log.sets.filter((s) => s.isWarmup && s.completed).length;
      const incomplete = log.sets.filter((s) => !s.completed).length;
      wWarmups += warmups;
      wIncomplete += incomplete;

      const { workingSets: working, autoFeederSets: feeders } = classifyWorkoutExerciseSets(log.sets, inputMode);
      wAutoFeeders += feeders.length;
      if (working.length === 0) continue;

      const trimmedNote = log.notes?.trim() || undefined;
      const structuredSets: AiExportStructuredSet[] = log.sets.map((s) => ({
        weightKg: s.weightKg,
        reps: s.reps,
        rir: s.rir,
        isWarmup: s.isWarmup,
        completed: s.completed,
        e1RmKg: !s.isWarmup && inputMode === 'weighted' ? calculateE1RmKg(s.weightKg, s.reps) : null,
      }));
      exerciseLogs.push({
        exerciseId: log.exerciseId,
        name: def?.name ?? 'Упражнение',
        ...(trimmedNote ? { notes: trimmedNote } : {}),
        workingSets: working.map((s) => formatSetBriefRu(s, inputMode)),
        sets: structuredSets,
      });

      const sessionTopSet = pickTopSet(working, inputMode);
      const sessionTopE1Rm = inputMode === 'weighted' ? calculateE1RmKg(sessionTopSet.weightKg, sessionTopSet.reps) : null;
      let sessionTonnage = 0;
      let sessionRirSum = 0;
      let sessionNearFail = 0;

      for (const s of working) {
        wSets += 1;
        wRirSum += s.rir;
        wRirCount += 1;
        sessionRirSum += s.rir;
        addRirToDist(globalRirDist, s.rir);
        if (s.rir <= 1) {
          wNearFail += 1;
          sessionNearFail += 1;
        }
        const loadW = inputMode === 'assisted' ? 0 : Math.max(0, s.weightKg);
        const setTon = loadW * s.reps;
        wTonnage += setTon;
        sessionTonnage += setTon;
      }

      if (def) {
        for (const m of def.primaryMuscles) wPrimary.add(m);
        for (const m of def.secondaryMuscles) {
          if (!wPrimary.has(m)) wSecondary.add(m);
        }

        const prev = exAcc.get(def.id);
        let bestWeight = prev?.bestWeightKg ?? null;
        let bestReps = prev?.bestReps ?? 0;
        let bestE1Rm = prev?.bestE1RmKg ?? null;
        for (const s of working) {
          if (s.weightKg > 0 && (bestWeight === null || s.weightKg > bestWeight)) bestWeight = s.weightKg;
          if (s.reps > bestReps) bestReps = s.reps;
          if (inputMode === 'weighted') {
            const e1rm = calculateE1RmKg(s.weightKg, s.reps);
            if (e1rm !== null && (bestE1Rm === null || e1rm > bestE1Rm)) bestE1Rm = e1rm;
          }
        }
        const historyPoint: AiExportExerciseSessionPoint = {
          date: dateKey,
          workingSets: working.length,
          tonnageKg: Math.round(sessionTonnage),
          avgRir: roundTo(sessionRirSum / working.length, 1),
          topSetLabel: formatSetBriefRu(sessionTopSet, inputMode),
          topE1RmKg: sessionTopE1Rm,
        };
        if (!prev) {
          exAcc.set(def.id, {
            def,
            sessionsCount: 1, workingSets: working.length, warmupSetsCount: warmups, tonnageKg: sessionTonnage,
            rirSum: sessionRirSum, rirCount: working.length, nearFailureSets: sessionNearFail,
            firstTopSet: sessionTopSet, latestTopSet: sessionTopSet,
            bestWeightKg: bestWeight, bestReps, bestE1RmKg: bestE1Rm,
            firstE1RmKg: sessionTopE1Rm, latestE1RmKg: sessionTopE1Rm,
            notes: trimmedNote ? [trimmedNote] : [], sessionHistory: [historyPoint],
          });
        } else {
          prev.sessionsCount += 1;
          prev.workingSets += working.length;
          prev.warmupSetsCount += warmups;
          prev.tonnageKg += sessionTonnage;
          prev.rirSum += sessionRirSum;
          prev.rirCount += working.length;
          prev.nearFailureSets += sessionNearFail;
          prev.latestTopSet = sessionTopSet;
          prev.bestWeightKg = bestWeight;
          prev.bestReps = bestReps;
          prev.bestE1RmKg = bestE1Rm;
          prev.latestE1RmKg = sessionTopE1Rm;
          if (trimmedNote && !prev.notes.includes(trimmedNote)) prev.notes.push(trimmedNote);
          prev.sessionHistory.push(historyPoint);
        }

        const targets: Array<{ muscle: MuscleGroup; roleFactor: number }> = [
          ...def.primaryMuscles.map((muscle) => ({ muscle, roleFactor: 1 })),
          ...def.secondaryMuscles.filter((m) => !def.primaryMuscles.includes(m)).map((muscle) => ({ muscle, roleFactor: 0.5 })),
        ];
        for (const target of targets) {
          const acc = muscleAcc.get(target.muscle)!;
          if (target.roleFactor === 1) acc.workingSets += working.length;
          acc.effectiveSets += working.length * target.roleFactor;
          acc.tonnageKg += sessionTonnage * target.roleFactor;
          acc.nearFailureSets += sessionNearFail;
          for (const s of working) {
            acc.rirSum += s.rir;
            acc.rirCount += 1;
            addRirToDist(acc.rirDist, s.rir);
          }
        }
      }
    }

    if (wSets === 0) continue;

    if (cls.intensity === 'light') lightCount += 1;
    else if (cls.intensity === 'medium') mediumCount += 1;
    else heavyCount += 1;

    totalSets += wSets;
    totalAutoFeeders += wAutoFeeders;
    totalWarmups += wWarmups;
    totalIncomplete += wIncomplete;
    totalTonnage += wTonnage;
    rirSum += wRirSum;
    rirCount += wRirCount;
    nearFailureSets += wNearFail;
    personalRecordsCount += prs.length;

    if (workout.feedback) {
      fbCount += 1;
      fbEnergySum += workout.feedback.energyLevel;
      fbFeelSum += workout.feedback.sessionFeel;
      fbReadySum += workout.feedback.bodyReadiness;
      for (const m of workout.feedback.painOrTightMuscles ?? []) {
        const label = MUSCLE_LABELS_RU[m];
        painCounts.set(label, (painCounts.get(label) ?? 0) + 1);
      }
    }

    workoutItems.push({
      date: dateKey,
      weekdayRu,
      startedAt: workout.startedAt,
      finishedAt: workout.finishedAt,
      ...(workout.templateId ? { templateId: workout.templateId } : {}),
      title: workout.title,
      intensity: cls.intensity,
      intensityScore: cls.score,
      intensityLabelRu: cls.labelRu,
      intensityDetailRu: cls.detailRu,
      workingSets: wSets,
      autoFeederSetsCount: wAutoFeeders,
      warmupSetsCount: wWarmups,
      incompleteSetsCount: wIncomplete,
      tonnageKg: Math.round(wTonnage),
      avgRir: wRirCount > 0 ? roundTo(wRirSum / wRirCount, 1) : null,
      nearFailureSets: wNearFail,
      primaryMusclesRu: Array.from(wPrimary).map((m) => MUSCLE_LABELS_RU[m]),
      secondaryMusclesRu: Array.from(wSecondary).filter((m) => !wPrimary.has(m)).map((m) => MUSCLE_LABELS_RU[m]),
      personalRecords: prs.map((pr) => ({ exerciseName: pr.exerciseName, kind: pr.kind, setLabel: pr.setLabel })),
      ...(workout.notes ? { notes: workout.notes } : {}),
      ...(workout.feedback
        ? {
            feedback: {
              energyLevel: workout.feedback.energyLevel,
              sessionFeel: workout.feedback.sessionFeel,
              bodyReadiness: workout.feedback.bodyReadiness,
              painOrTightMuscles: (workout.feedback.painOrTightMuscles ?? []).map((m) => MUSCLE_LABELS_RU[m]),
              ...(workout.feedback.note ? { note: workout.feedback.note } : {}),
            },
          }
        : {}),
      exercises: exerciseLogs,
    });
  }

  // Частота и паузы между тренировками
  const uniqueDates = Array.from(new Set(workoutItems.map((w) => w.date))).sort();
  const gaps: number[] = [];
  for (let i = 1; i < uniqueDates.length; i += 1) {
    const a = parseDateKeyLocalNoon(uniqueDates[i - 1]);
    const b = parseDateKeyLocalNoon(uniqueDates[i]);
    if (a && b) gaps.push(Math.max(1, Math.round((b.getTime() - a.getTime()) / DAY_MS)));
  }

  // Сравнение с предыдущим аналогичным периодом (если заданы обе границы)
  let previousPeriodComparison: AiExportPeriodComparison | null = null;
  if (range.fromDateKey && range.toDateKey) {
    const fromDate = parseDateKeyLocalNoon(range.fromDateKey);
    if (fromDate) {
      const prevEndKey = shiftDateKey(fromDate, -1);
      const prevStartKey = shiftDateKey(fromDate, -periodDays);
      let prevWorkouts = 0;
      let prevSets = 0;
      let prevTonnage = 0;
      let prevRirSum = 0;
      let prevRirCount = 0;
      for (const w of activeWorkouts) {
        const key = getWorkoutDateKey(w);
        if (!key || !isDateKeyInRange(key, prevStartKey, prevEndKey)) continue;
        let hasSet = false;
        for (const log of w.exercises) {
          const mode = exerciseMap.get(log.exerciseId)?.inputMode ?? 'weighted';
          for (const s of log.sets) {
            if (!isCompletedWorkingSet(s)) continue;
            hasSet = true;
            prevSets += 1;
            prevRirSum += s.rir;
            prevRirCount += 1;
            prevTonnage += (mode === 'assisted' ? 0 : Math.max(0, s.weightKg)) * s.reps;
          }
        }
        if (hasSet) prevWorkouts += 1;
      }
      if (prevWorkouts > 0) {
        previousPeriodComparison = {
          labelRu: `${formatDateRu(prevStartKey)} — ${formatDateRu(prevEndKey)}`,
          workoutsCount: prevWorkouts,
          workingSets: prevSets,
          tonnageKg: Math.round(prevTonnage),
          avgRir: prevRirCount > 0 ? roundTo(prevRirSum / prevRirCount, 1) : null,
          workoutsDeltaPct: computeDeltaPct(workoutItems.length, prevWorkouts),
          setsDeltaPct: computeDeltaPct(totalSets, prevSets),
          tonnageDeltaPct: computeDeltaPct(totalTonnage, prevTonnage),
        };
      }
    }
  }

  // Субъективное восстановление
  const soreCounts = new Map<string, number>();
  let ciEnergySum = 0;
  let ciBodySum = 0;
  let ciSoreSum = 0;
  for (const ci of filteredCheckIns) {
    ciEnergySum += ci.energyLevel;
    ciBodySum += ci.bodyFeel;
    ciSoreSum += ci.sorenessLevel;
    for (const m of ci.soreMuscles ?? []) {
      const label = MUSCLE_LABELS_RU[m];
      soreCounts.set(label, (soreCounts.get(label) ?? 0) + 1);
    }
  }

  const muscleSummaries: AiExportMuscleSummary[] = ALL_MUSCLE_GROUPS.map((m) => {
    const acc = muscleAcc.get(m)!;
    const state = muscles[m];
    const cum = cumulativeByMuscle.get(m);
    return {
      muscle: m,
      labelRu: MUSCLE_LABELS_RU[m],
      workingSets: acc.workingSets,
      effectiveSets: roundTo(acc.effectiveSets, 1),
      weeklySetsInPeriod: roundTo(acc.effectiveSets / periodWeeks, 1),
      tonnageKg: Math.round(acc.tonnageKg),
      avgRir: acc.rirCount > 0 ? roundTo(acc.rirSum / acc.rirCount, 1) : null,
      nearFailureSets: acc.nearFailureSets,
      rirDistribution: acc.rirDist,
      currentStatusRu: state.statusLabelRu,
      currentFatigueScore: state.fatigueScore,
      daysSinceLastTrained: state.daysSinceLastTrained,
      stats7dWorkingSets: state.stats7d.workingSets,
      stats14dWorkingSets: state.stats14d.workingSets,
      setsDeltaPct: state.setsDeltaPct,
      tonnageDeltaPct: state.tonnageDeltaPct,
      heavierThanBaseline: state.heavierThanBaseline,
      cumulative: {
        weeklySets4wAvg: cum?.weeklySets4wAvg ?? 0,
        acuteLoad: cum?.acuteLoad ?? 0,
        chronicLoad: cum?.chronicLoad ?? 0,
        acwr: cum?.acwr ?? null,
        consecutiveMediumHeavyWeeks: cum?.consecutiveMediumHeavyWeeks ?? 0,
        recentPainFlag: cum?.recentPainFlag ?? false,
        recentSorenessFlag: cum?.recentSorenessFlag ?? false,
        deloadRecommended: cum?.deloadRecommended ?? false,
        cueRu: cum?.cueRu ?? '',
      },
    };
  }).sort((a, b) => b.effectiveSets - a.effectiveSets || a.labelRu.localeCompare(b.labelRu, 'ru'));

  const exerciseSummaries: AiExportExerciseSummary[] = Array.from(exAcc.values())
    .map((item) => {
      const e1RmDeltaKg =
        item.firstE1RmKg !== null && item.latestE1RmKg !== null
          ? roundTo(item.latestE1RmKg - item.firstE1RmKg, 1)
          : null;
      return {
        exerciseId: item.def.id,
        name: item.def.name,
        equipmentLabel: item.def.equipmentLabel,
        loadTier: getExerciseLoadTier(item.def),
        inputMode: item.def.inputMode,
        primaryMusclesRu: item.def.primaryMuscles.map((m) => MUSCLE_LABELS_RU[m]),
        secondaryMusclesRu: item.def.secondaryMuscles.map((m) => MUSCLE_LABELS_RU[m]),
        sessionsCount: item.sessionsCount,
        workingSets: item.workingSets,
        warmupSetsCount: item.warmupSetsCount,
        tonnageKg: Math.round(item.tonnageKg),
        avgRir: item.rirCount > 0 ? roundTo(item.rirSum / item.rirCount, 1) : null,
        nearFailureSets: item.nearFailureSets,
        firstTopSetLabel: formatSetBriefRu(item.firstTopSet, item.def.inputMode),
        latestTopSetLabel: formatSetBriefRu(item.latestTopSet, item.def.inputMode),
        bestWeightKg: item.bestWeightKg,
        bestReps: item.bestReps,
        bestE1RmKg: item.bestE1RmKg,
        firstE1RmKg: item.firstE1RmKg,
        latestE1RmKg: item.latestE1RmKg,
        e1RmDeltaKg,
        e1RmDeltaPct:
          e1RmDeltaKg !== null && item.firstE1RmKg && item.firstE1RmKg > 0
            ? roundTo((e1RmDeltaKg / item.firstE1RmKg) * 100, 1)
            : null,
        notes: item.notes,
        sessionHistory: item.sessionHistory,
      };
    })
    .sort((a, b) => b.sessionsCount - a.sessionsCount || b.workingSets - a.workingSets);

  const checkInItems: AiExportCheckInItem[] = filteredCheckIns.map((ci) => ({
    date: ci.date,
    energyLevel: ci.energyLevel,
    bodyFeel: ci.bodyFeel,
    sorenessLevel: ci.sorenessLevel,
    soreMuscles: (ci.soreMuscles ?? []).map((m) => MUSCLE_LABELS_RU[m]),
    ...(ci.note ? { note: ci.note } : {}),
  }));

  const focusProgress = focusGoal ? getFocusProgress(focusGoal, activeWorkouts, allExercises, now) : null;

  return {
    schemaVersion: 2,
    generatedAt: now.toISOString(),
    period: range,
    analyticsConfig: {
      appVersion: APP_VERSION,
      fatigue: ANALYTICS_MODEL_CONFIG,
      intensity: PERIODIZATION_MODEL_CONFIG,
    },
    summary: {
      workoutsCount: workoutItems.length,
      workingSets: totalSets,
      autoFeederSetsCount: totalAutoFeeders,
      warmupSetsCount: totalWarmups,
      incompleteSetsCount: totalIncomplete,
      tonnageKg: Math.round(totalTonnage),
      lightCount,
      mediumCount,
      heavyCount,
      avgRir: rirCount > 0 ? roundTo(rirSum / rirCount, 1) : null,
      nearFailureSets,
      rirDistribution: globalRirDist,
      personalRecordsCount,
      checkInsCount: checkInItems.length,
    },
    frequency: {
      periodDays,
      workoutsPerWeek: roundTo(workoutItems.length / periodWeeks, 1),
      avgDaysBetweenWorkouts: gaps.length > 0 ? roundTo(gaps.reduce((s, v) => s + v, 0) / gaps.length, 1) : null,
      minDaysBetweenWorkouts: gaps.length > 0 ? Math.min(...gaps) : null,
      maxGapDays: gaps.length > 0 ? Math.max(...gaps) : null,
    },
    previousPeriodComparison,
    subjectiveSummary: {
      checkInsCount: filteredCheckIns.length,
      avgEnergy: filteredCheckIns.length > 0 ? roundTo(ciEnergySum / filteredCheckIns.length, 1) : null,
      avgBodyFeel: filteredCheckIns.length > 0 ? roundTo(ciBodySum / filteredCheckIns.length, 1) : null,
      avgSoreness: filteredCheckIns.length > 0 ? roundTo(ciSoreSum / filteredCheckIns.length, 1) : null,
      feedbackCount: fbCount,
      avgPostWorkoutEnergy: fbCount > 0 ? roundTo(fbEnergySum / fbCount, 1) : null,
      avgSessionFeel: fbCount > 0 ? roundTo(fbFeelSum / fbCount, 1) : null,
      avgBodyReadiness: fbCount > 0 ? roundTo(fbReadySum / fbCount, 1) : null,
      topSoreMuscles: Array.from(soreCounts.entries())
        .map(([labelRu, count]) => ({ labelRu, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
      topPainMuscles: Array.from(painCounts.entries())
        .map(([labelRu, count]) => ({ labelRu, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
    },
    focusGoal: focusGoal && focusProgress
      ? {
          targetLabelRu: getFocusTargetLabel(focusGoal.target),
          periodWeeks: focusGoal.periodWeeks,
          weeklySetTarget: focusGoal.weeklySetTarget ?? null,
          workingSets7d: focusProgress.workingSets7d,
          remainingSets: focusProgress.remainingSets,
          completionPct: focusProgress.completionPct,
          daysRemaining: focusProgress.daysRemaining,
          isExpired: focusProgress.isExpired,
        }
      : null,
    periodization: {
      phaseLabelRu: periodization.phaseLabelRu,
      activeWeeksCount: periodization.activeWeeksCount,
      consecutiveHeavyWeeks: periodization.consecutiveHeavyWeeks,
      acwr: periodization.acwr,
      avgRecentEnergy: periodization.avgRecentEnergy,
      avgRecentReadiness: periodization.avgRecentReadiness,
      recentPainMusclesRu: periodization.recentPainMuscles.map((m) => MUSCLE_LABELS_RU[m]),
      headlineRu: periodization.headlineRu,
      rationaleRu: periodization.rationaleRu,
      deloadRecommended: periodization.deloadRecommended,
      deloadPlanRu: periodization.deloadPlanRu,
      weeklyPoints: periodization.weeklyPoints,
    },
    muscles: muscleSummaries,
    exercises: exerciseSummaries,
    checkIns: checkInItems,
    workouts: workoutItems,
  };
}
