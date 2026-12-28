import {
  ALL_MUSCLE_GROUPS,
  type ActiveWorkoutDraft,
  type DailyCheckIn,
  type ExerciseDefinition,
  type MuscleGroup,
  type SmartOverviewSummary,
  type WeeklyOverviewMetrics,
  type WorkoutExerciseLog,
  type WorkoutSession,
  type WorkoutSet,
} from '../../shared/types';
import { getTodayDateKey } from './format';
import { computeSmartOverview, getWeeklyOverviewMetrics } from './analytics';
import { applyFeelingsToMuscleStates } from './periodization';

export function dateKeyToNoonIso(dateKey: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day, 12, 0, 0, 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function isCompletedWorkingSet(set: WorkoutSet): boolean {
  return !set.isWarmup && set.completed && set.reps > 0;
}

/**
 * Подсчитывает количество выполненных рабочих подходов в активном черновике.
 * Разминка и неотмеченные подходы строго исключаются.
 */
export function countActiveWorkingSets(
  activeWorkout: ActiveWorkoutDraft | null,
): number {
  if (!activeWorkout) return 0;
  let total = 0;
  for (const log of activeWorkout.exercises) {
    for (const set of log.sets) {
      if (isCompletedWorkingSet(set)) {
        total += 1;
      }
    }
  }
  return total;
}

/**
 * Подсчитывает вклад выполненных рабочих подходов текущей тренировки по группам мышц.
 * Возвращает число рабочих подходов, задействующих мышцу как основную или второстепенную.
 */
export function getActiveWorkoutMuscleSets(
  activeWorkout: ActiveWorkoutDraft | null,
  allExercises: ExerciseDefinition[],
): Partial<Record<MuscleGroup, number>> {
  if (!activeWorkout) return {};
  const exerciseMap = new Map<string, ExerciseDefinition>();
  for (const ex of allExercises) {
    exerciseMap.set(ex.id, ex);
  }

  const counts: Partial<Record<MuscleGroup, number>> = {};

  for (const log of activeWorkout.exercises) {
    let workingCount = 0;
    for (const set of log.sets) {
      if (isCompletedWorkingSet(set)) {
        workingCount += 1;
      }
    }
    if (workingCount === 0) continue;

    const def = exerciseMap.get(log.exerciseId);
    if (!def) continue;

    const uniqueMuscles = new Set<MuscleGroup>([
      ...def.primaryMuscles,
      ...def.secondaryMuscles,
    ]);
    for (const muscle of uniqueMuscles) {
      counts[muscle] = (counts[muscle] ?? 0) + workingCount;
    }
  }

  return counts;
}

/**
 * Формирует read-only массив тренировок для расчёта живой нагрузки мышц и KPI-объёма.
 * - Не мутирует переданный activeWorkout и не сохраняет черновик в историю.
 * - Возвращает исходный массив workouts по той же ссылке, если в черновике нет выполненных рабочих подходов.
 * - Сохраняет флаг isWarmup, чтобы аналитика продолжала исключать разминку.
 */
export function buildLiveWorkoutsForMuscleLoad(
  workouts: WorkoutSession[],
  activeWorkout: ActiveWorkoutDraft | null,
  nowIso?: string,
): WorkoutSession[] {
  if (!activeWorkout) return workouts;
  if (countActiveWorkingSets(activeWorkout) === 0) return workouts;

  const completedExercises: WorkoutExerciseLog[] = [];
  for (const log of activeWorkout.exercises) {
    const completedSets = log.sets
      .filter((set) => set.completed)
      .map((set) => ({ ...set }));
    if (completedSets.length === 0) continue;

    completedExercises.push({
      id: log.id,
      exerciseId: log.exerciseId,
      ...(log.notes !== undefined ? { notes: log.notes } : {}),
      sets: completedSets,
    });
  }

  if (completedExercises.length === 0) return workouts;

  const effectiveNowIso = nowIso ?? new Date().toISOString();
  const targetDateKey = activeWorkout.targetDate?.trim();
  const effectiveTimestamp =
    targetDateKey && targetDateKey !== getTodayDateKey()
      ? (dateKeyToNoonIso(targetDateKey) ?? effectiveNowIso)
      : effectiveNowIso;
  const syntheticSession: WorkoutSession = {
    id: activeWorkout.id,
    title: activeWorkout.title.trim() || 'Текущая тренировка',
    ...(activeWorkout.templateId ? { templateId: activeWorkout.templateId } : {}),
    startedAt:
      targetDateKey && targetDateKey !== getTodayDateKey()
        ? effectiveTimestamp
        : (activeWorkout.startedAt || effectiveTimestamp),
    finishedAt: effectiveTimestamp,
    updatedAt: effectiveNowIso,
    exercises: completedExercises,
  };

  return [...workouts, syntheticSession];
}

/**
 * Считает сводку обзора с учётом живой нагрузки и применяет самочувствие/опросы
 * строго из завершённых тренировок и ежедневных чек-инов.
 */
export function computeLiveOverviewWithFeelings(
  liveWorkouts: WorkoutSession[],
  finishedWorkouts: WorkoutSession[],
  allExercises: ExerciseDefinition[],
  dailyCheckIns: DailyCheckIn[],
  now?: Date,
): SmartOverviewSummary {
  const baseOverview = computeSmartOverview(liveWorkouts, allExercises, now);
  const adjustedMuscles = applyFeelingsToMuscleStates(
    baseOverview.muscles,
    finishedWorkouts,
    dailyCheckIns,
    now,
  );
  const sortedMuscles = ALL_MUSCLE_GROUPS.map((m) => adjustedMuscles[m]).sort(
    (a, b) => {
      if (b.fatigueScore !== a.fatigueScore) {
        return b.fatigueScore - a.fatigueScore;
      }
      const aDays = a.daysSinceLastTrained ?? Number.POSITIVE_INFINITY;
      const bDays = b.daysSinceLastTrained ?? Number.POSITIVE_INFINITY;
      return bDays !== aDays
        ? bDays - aDays
        : a.labelRu.localeCompare(b.labelRu, 'ru');
    },
  );
  return {
    ...baseOverview,
    muscles: adjustedMuscles,
    sortedMuscles,
  };
}

/**
 * Считает недельные KPI-метрики: подходы и тоннаж обновляются в реальном времени
 * по выполненным рабочим подходам черновика, а счётчик тренировок и серия недель
 * считаются строго по завершённым сессиям.
 */
export function computeLiveWeeklyOverviewMetrics(
  finishedWorkouts: WorkoutSession[],
  liveWorkouts: WorkoutSession[],
  now: Date,
  allExercises: ExerciseDefinition[],
): WeeklyOverviewMetrics {
  const finished = getWeeklyOverviewMetrics(finishedWorkouts, now, allExercises);
  if (liveWorkouts === finishedWorkouts) {
    return finished;
  }
  const live = getWeeklyOverviewMetrics(liveWorkouts, now, allExercises);
  return {
    ...live,
    workoutsCount: finished.workoutsCount,
    streakWeeks: finished.streakWeeks,
  };
}
