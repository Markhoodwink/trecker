import {
  ALL_MUSCLE_GROUPS,
  MUSCLE_LABELS_RU,
  MUSCLE_STATUS_COLORS,
  MUSCLE_STATUS_LABELS_RU,
  type DailyWorkingSetsPoint,
  type ExerciseDefinition,
  type ExerciseInputMode,
  type ExercisePerformanceHint,
  type ExerciseProgressPoint,
  type MuscleAnalysis,
  type MuscleGroup,
  type MuscleReadinessStatus,
  type RecentMuscleExerciseSummary,
  type RirValue,
  type SleepEntry,
  type SleepRecoverySummary,
  type SmartOverviewSummary,
  type WeeklyOverviewMetrics,
  type WorkoutSession,
  type WorkoutSet,
  type WorkoutTemplate,
} from '../../shared/types';
import { BUILT_IN_EXERCISES } from '../data/exercises';
import {
  formatDurationMinRu,
  formatSetBriefRu,
  formatShortDateRu,
} from './format';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const LOW_SLEEP_THRESHOLD_MIN = 390; // 6.5 ч
const LOW_SLEEP_MULTIPLIER = 0.85;
const HEAVY_WEIGHT_RATIO = 1.05;
const HEAVY_FATIGUE_MULTIPLIER = 1.15;
const BASE_FATIGUE_PER_SET = 11;
const DECAY_TIME_CONSTANT_HOURS = 42;

const RIR_FATIGUE_FACTOR: Record<RirValue, number> = { 0: 1.35, 1: 1.2, 2: 1.0, 3: 0.82, 4: 0.65 };

function isWorkingSet(set: WorkoutSet): boolean {
  return !set.isWarmup && set.completed && set.reps > 0;
}

function getSetLoadWeight(
  set: WorkoutSet,
  inputMode: ExerciseInputMode,
): number {
  if (inputMode === 'assisted') return 0;
  return set.weightKg > 0 ? set.weightKg : 0;
}

function getWorkoutFinishedMs(workout: WorkoutSession): number {
  const parsed = Date.parse(workout.finishedAt || workout.startedAt);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function computeDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function getMuscleStatus(
  effectiveSets7d: number,
  fatigueScore: number,
): MuscleReadinessStatus {
  if (effectiveSets7d <= 0) return 'fresh';
  if (fatigueScore >= 65) return 'overloaded';
  if (fatigueScore >= 35) return 'recovering';
  return 'ready';
}

function formatMuscleListRu(muscles: MuscleGroup[], limit = 2): string {
  return muscles.slice(0, limit).map((m) => MUSCLE_LABELS_RU[m].toLowerCase()).join(' и ');
}

function pickBestSet(sets: WorkoutSet[], inputMode: ExerciseInputMode): WorkoutSet | null {
  if (sets.length === 0) return null;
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

export function calculateE1RmKg(weightKg: number, reps: number): number | null {
  if (!Number.isFinite(weightKg) || !Number.isFinite(reps)) return null;
  if (weightKg <= 0 || reps <= 0) return null;
  const raw = weightKg * (1 + reps / 30);
  return roundTo(raw, 1);
}

export function computeSleepRecoverySummary(
  sleepEntries: SleepEntry[],
  now: Date = new Date(),
): SleepRecoverySummary {
  void now;
  const active = sleepEntries
    .filter((entry) => !entry.deletedAt && entry.durationMin > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);

  if (active.length === 0) {
    return {
      avgDurationMin: null,
      daysCounted: 0,
      latestEntry: null,
      recoveryMultiplier: 1,
      isSleepLow: false,
      noteRu:
        'Данных о сне пока нет. Восстановление считается по стандартному графику.',
    };
  }

  const totalMin = active.reduce((sum, entry) => sum + entry.durationMin, 0);
  const avgDurationMin = Math.round(totalMin / active.length);
  const latestEntry = active[0];
  const isSleepLow = avgDurationMin < LOW_SLEEP_THRESHOLD_MIN;
  const recoveryMultiplier = isSleepLow ? LOW_SLEEP_MULTIPLIER : 1;
  const avgLabel = formatDurationMinRu(avgDurationMin);

  const noteRu = isSleepLow
    ? `Средний сон за ${active.length} дн. — ${avgLabel}. Восстановление замедлено примерно на 15%, лучше снизить нагрузку у отказа.`
    : `Средний сон за ${active.length} дн. — ${avgLabel}. Восстановление идёт в обычном темпе.`;

  return {
    avgDurationMin,
    daysCounted: active.length,
    latestEntry,
    recoveryMultiplier,
    isSleepLow,
    noteRu,
  };
}

interface InternalMuscleAccumulator {
  fatigueRaw: number;
  lastTrainedMs: number | null;
  lastTrainedAt: string | null;
  workingSets7d: number;
  effectiveSets7d: number;
  tonnage7d: number;
  rirSum7d: number;
  rirCount7d: number;
  nearFailure7d: number;
  bestE1Rm7d: number | null;
  effectiveSetsPrev7d: number;
  tonnagePrev7d: number;
  workingSets14d: number;
  effectiveSets14d: number;
  tonnage14d: number;
  rirSum14d: number;
  rirCount14d: number;
  nearFailure14d: number;
  bestE1Rm14d: number | null;
  heavierThanBaseline: boolean;
  recentExercises: Map<
    string,
    {
      exerciseId: string;
      exerciseName: string;
      role: 'primary' | 'secondary';
      workingSets: number;
      inputMode: ExerciseInputMode;
      bestSet: WorkoutSet;
      lastTrainedMs: number;
      lastTrainedAt: string;
    }
  >;
}

function createAccumulator(): InternalMuscleAccumulator {
  return {
    fatigueRaw: 0,
    lastTrainedMs: null,
    lastTrainedAt: null,
    workingSets7d: 0,
    effectiveSets7d: 0,
    tonnage7d: 0,
    rirSum7d: 0,
    rirCount7d: 0,
    nearFailure7d: 0,
    bestE1Rm7d: null,
    effectiveSetsPrev7d: 0,
    tonnagePrev7d: 0,
    workingSets14d: 0,
    effectiveSets14d: 0,
    tonnage14d: 0,
    rirSum14d: 0,
    rirCount14d: 0,
    nearFailure14d: 0,
    bestE1Rm14d: null,
    heavierThanBaseline: false,
    recentExercises: new Map(),
  };
}

function buildReasonText(
  status: MuscleReadinessStatus,
  acc: InternalMuscleAccumulator,
  daysSince: number | null,
  sleepPenaltyApplied: boolean,
): string {
  const parts: string[] = [];

  if (status === 'fresh') {
    if (daysSince === null) {
      return 'За последнее время прямых и косвенных подходов не зафиксировано.';
    }
    return `Последняя нагрузка была ${daysSince} дн. назад. Мышца полностью отдохнула.`;
  }

  const effSetsLabel = roundTo(acc.effectiveSets7d, 1);
  parts.push(`${effSetsLabel} эфф. подх. за 7 дн.`);

  if (acc.nearFailure7d > 0) {
    parts.push(`${acc.nearFailure7d} близко к отказу`);
  }

  if (acc.heavierThanBaseline) {
    parts.push('вес выше базы на 5% и более');
  }

  if (sleepPenaltyApplied && (status === 'overloaded' || status === 'recovering')) {
    parts.push('недосып замедляет восстановление');
  }

  const daysLabel = daysSince === 0 ? 'сегодня' : daysSince === 1 ? 'вчера' : `${daysSince} дн. назад`;
  if (daysSince !== null) parts.push(`крайняя сессия ${daysLabel}`);

  return `${parts.join(', ')}.`;
}

function buildRecommendationText(
  muscle: MuscleGroup,
  status: MuscleReadinessStatus,
): string {
  const name = MUSCLE_LABELS_RU[muscle].toLowerCase();
  switch (status) {
    case 'overloaded':
      return `Лучше дать группе «${name}» ещё день-два отдыха или ограничиться лёгкой техникой без отказа.`;
    case 'recovering':
      return `Можно аккуратно поработать с запасом 2–3 повтора либо перенести основной объём на более свежую группу.`;
    case 'ready':
      return `Группа «${name}» восстановилась и готова к полноценной рабочей нагрузке.`;
    case 'fresh':
      return `Хороший кандидат для следующей тренировки с постепенным набором объёма.`;
  }
}

export function computeSmartOverview(
  workouts: WorkoutSession[],
  allExercises: ExerciseDefinition[],
  sleepEntries: SleepEntry[],
  now: Date = new Date(),
): SmartOverviewSummary {
  const nowMs = now.getTime();
  const sleep = computeSleepRecoverySummary(sleepEntries, now);
  const exerciseMap = new Map<string, ExerciseDefinition>();
  for (const ex of allExercises) {
    exerciseMap.set(ex.id, ex);
  }

  const activeWorkouts = workouts.filter((w) => !w.deletedAt);

  // Сначала считаем средний рабочий вес за 7 дней и за базу 7..28 дней для weighted упражнений
  const weightStats7d = new Map<string, { sum: number; count: number }>();
  const weightStatsBaseline = new Map<string, { sum: number; count: number }>();

  for (const workout of activeWorkouts) {
    const finishedMs = getWorkoutFinishedMs(workout);
    if (finishedMs <= 0) continue;
    const ageMs = nowMs - finishedMs;
    const in7d = ageMs <= 7 * DAY_MS;
    const inBaseline = ageMs > 7 * DAY_MS && ageMs <= 28 * DAY_MS;
    if (!in7d && !inBaseline) continue;

    for (const log of workout.exercises) {
      const def = exerciseMap.get(log.exerciseId);
      if (!def || def.inputMode !== 'weighted') continue;

      const workingSets = log.sets.filter(
        (s) => isWorkingSet(s) && s.weightKg > 0,
      );
      if (workingSets.length === 0) continue;

      const bucket = in7d ? weightStats7d : weightStatsBaseline;
      const entry = bucket.get(log.exerciseId) ?? { sum: 0, count: 0 };
      for (const s of workingSets) {
        entry.sum += s.weightKg;
        entry.count += 1;
      }
      bucket.set(log.exerciseId, entry);
    }
  }

  const heavierExercises = new Set<string>();
  for (const [exerciseId, recent] of weightStats7d.entries()) {
    const baseline = weightStatsBaseline.get(exerciseId);
    if (!baseline || baseline.count === 0 || recent.count === 0) continue;
    const recentAvg = recent.sum / recent.count;
    const baselineAvg = baseline.sum / baseline.count;
    if (baselineAvg > 0 && recentAvg >= baselineAvg * HEAVY_WEIGHT_RATIO) {
      heavierExercises.add(exerciseId);
    }
  }

  const accumulators = {} as Record<MuscleGroup, InternalMuscleAccumulator>;
  for (const muscle of ALL_MUSCLE_GROUPS) {
    accumulators[muscle] = createAccumulator();
  }

  let workouts7d = 0;
  let workingSets7d = 0;
  let tonnage7dKg = 0;

  for (const workout of activeWorkouts) {
    const finishedMs = getWorkoutFinishedMs(workout);
    if (finishedMs <= 0) continue;
    const ageMs = nowMs - finishedMs;
    const in7d = ageMs <= 7 * DAY_MS;
    const inPrev7d = ageMs > 7 * DAY_MS && ageMs <= 14 * DAY_MS;
    const in14d = ageMs <= 14 * DAY_MS;
    const hoursAgo = Math.max(0, ageMs / HOUR_MS);
    const decay = Math.exp(
      -(hoursAgo * sleep.recoveryMultiplier) / DECAY_TIME_CONSTANT_HOURS,
    );

    let workoutHasWorkingSet = false;

    for (const log of workout.exercises) {
      const def = exerciseMap.get(log.exerciseId);
      if (!def) continue;
      const workingSets = log.sets.filter(isWorkingSet);
      if (workingSets.length === 0) continue;

      workoutHasWorkingSet = true;
      const isHeavier = in7d && heavierExercises.has(log.exerciseId);
      const heavyMultiplier = isHeavier ? HEAVY_FATIGUE_MULTIPLIER : 1;

      if (in7d) {
        workingSets7d += workingSets.length;
        for (const set of workingSets) {
          const loadWeight = getSetLoadWeight(set, def.inputMode);
          tonnage7dKg += loadWeight * set.reps;
        }
      }

      const targets: Array<{ muscle: MuscleGroup; role: 'primary' | 'secondary' }> = [
        ...def.primaryMuscles.map((m) => ({ muscle: m, role: 'primary' as const })),
        ...def.secondaryMuscles
          .filter((m) => !def.primaryMuscles.includes(m))
          .map((m) => ({ muscle: m, role: 'secondary' as const })),
      ];

      for (const target of targets) {
        const acc = accumulators[target.muscle];
        const roleFactor = target.role === 'primary' ? 1.0 : 0.5;

        if (acc.lastTrainedMs === null || finishedMs > acc.lastTrainedMs) {
          acc.lastTrainedMs = finishedMs;
          acc.lastTrainedAt = workout.finishedAt || workout.startedAt;
        }

        if (isHeavier) {
          acc.heavierThanBaseline = true;
        }

        for (const set of workingSets) {
          const rirFactor = RIR_FATIGUE_FACTOR[set.rir] ?? 1.0;
          const loadWeight = getSetLoadWeight(set, def.inputMode);
          const setTonnage = loadWeight * set.reps * roleFactor;
          const e1rm =
            def.inputMode === 'weighted'
              ? calculateE1RmKg(set.weightKg, set.reps)
              : null;

          if (in7d) {
            if (target.role === 'primary') {
              acc.workingSets7d += 1;
            }
            acc.effectiveSets7d += roleFactor;
            acc.tonnage7d += setTonnage;
            acc.rirSum7d += set.rir;
            acc.rirCount7d += 1;
            if (set.rir <= 1) acc.nearFailure7d += 1;
            if (e1rm !== null && (acc.bestE1Rm7d === null || e1rm > acc.bestE1Rm7d)) {
              acc.bestE1Rm7d = e1rm;
            }
            acc.fatigueRaw +=
              BASE_FATIGUE_PER_SET * roleFactor * rirFactor * heavyMultiplier * decay;
          }

          if (inPrev7d) {
            acc.effectiveSetsPrev7d += roleFactor;
            acc.tonnagePrev7d += setTonnage;
          }

          if (in14d) {
            if (target.role === 'primary') {
              acc.workingSets14d += 1;
            }
            acc.effectiveSets14d += roleFactor;
            acc.tonnage14d += setTonnage;
            acc.rirSum14d += set.rir;
            acc.rirCount14d += 1;
            if (set.rir <= 1) acc.nearFailure14d += 1;
            if (
              e1rm !== null &&
              (acc.bestE1Rm14d === null || e1rm > acc.bestE1Rm14d)
            ) {
              acc.bestE1Rm14d = e1rm;
            }
          }
        }

        if (in14d) {
          const bestSetInLog = pickBestSet(workingSets, def.inputMode);
          if (bestSetInLog) {
            const existing = acc.recentExercises.get(log.exerciseId);
            if (!existing) {
              acc.recentExercises.set(log.exerciseId, {
                exerciseId: log.exerciseId,
                exerciseName: def.name,
                role: target.role,
                workingSets: workingSets.length,
                inputMode: def.inputMode,
                bestSet: bestSetInLog,
                lastTrainedMs: finishedMs,
                lastTrainedAt: workout.finishedAt || workout.startedAt,
              });
            } else {
              existing.workingSets += workingSets.length;
              if (target.role === 'primary') existing.role = 'primary';
              const candidateBest = pickBestSet(
                [existing.bestSet, bestSetInLog],
                def.inputMode,
              );
              if (candidateBest) existing.bestSet = candidateBest;
              if (finishedMs > existing.lastTrainedMs) {
                existing.lastTrainedMs = finishedMs;
                existing.lastTrainedAt = workout.finishedAt || workout.startedAt;
              }
            }
          }
        }
      }
    }

    if (in7d && workoutHasWorkingSet) {
      workouts7d += 1;
    }
  }

  const muscles = {} as Record<MuscleGroup, MuscleAnalysis>;

  for (const muscle of ALL_MUSCLE_GROUPS) {
    const acc = accumulators[muscle];
    const effectiveSets7d = roundTo(acc.effectiveSets7d, 1);
    const fatigueScore = effectiveSets7d > 0 ? Math.min(100, Math.max(0, Math.round(acc.fatigueRaw))) : 0;
    const status = getMuscleStatus(effectiveSets7d, fatigueScore);
    const daysSinceLastTrained = acc.lastTrainedMs !== null ? Math.max(0, Math.floor((nowMs - acc.lastTrainedMs) / DAY_MS)) : null;
    const sleepPenaltyApplied = sleep.isSleepLow && fatigueScore > 0;

    const recentExercises: RecentMuscleExerciseSummary[] = Array.from(
      acc.recentExercises.values(),
    )
      .sort((a, b) => b.lastTrainedMs - a.lastTrainedMs)
      .slice(0, 4)
      .map((item) => ({
        exerciseId: item.exerciseId,
        exerciseName: item.exerciseName,
        role: item.role,
        workingSets: item.workingSets,
        topSetLabel: formatSetBriefRu(item.bestSet, item.inputMode),
        lastTrainedAt: item.lastTrainedAt,
      }));

    muscles[muscle] = {
      muscle,
      labelRu: MUSCLE_LABELS_RU[muscle],
      status,
      statusLabelRu: MUSCLE_STATUS_LABELS_RU[status],
      color: MUSCLE_STATUS_COLORS[status],
      fatigueScore,
      daysSinceLastTrained,
      lastTrainedAt: acc.lastTrainedAt,
      stats7d: {
        workingSets: acc.workingSets7d,
        effectiveSets: effectiveSets7d,
        tonnageKg: Math.round(acc.tonnage7d),
        avgRir: acc.rirCount7d > 0 ? roundTo(acc.rirSum7d / acc.rirCount7d, 1) : null,
        nearFailureSets: acc.nearFailure7d,
        bestE1RmKg: acc.bestE1Rm7d,
      },
      stats14d: {
        workingSets: acc.workingSets14d,
        effectiveSets: roundTo(acc.effectiveSets14d, 1),
        tonnageKg: Math.round(acc.tonnage14d),
        avgRir: acc.rirCount14d > 0 ? roundTo(acc.rirSum14d / acc.rirCount14d, 1) : null,
        nearFailureSets: acc.nearFailure14d,
        bestE1RmKg: acc.bestE1Rm14d,
      },
      setsDeltaPct: computeDeltaPct(acc.effectiveSets7d, acc.effectiveSetsPrev7d),
      tonnageDeltaPct: computeDeltaPct(acc.tonnage7d, acc.tonnagePrev7d),
      heavierThanBaseline: acc.heavierThanBaseline,
      sleepPenaltyApplied,
      reasonText: buildReasonText(
        status,
        acc,
        daysSinceLastTrained,
        sleepPenaltyApplied,
      ),
      recommendationText: buildRecommendationText(muscle, status),
      recentExercises,
    };
  }

  const sortedMuscles = ALL_MUSCLE_GROUPS.map((m) => muscles[m]).sort((a, b) => {
    if (b.fatigueScore !== a.fatigueScore) return b.fatigueScore - a.fatigueScore;
    const aDays = a.daysSinceLastTrained ?? Number.POSITIVE_INFINITY;
    const bDays = b.daysSinceLastTrained ?? Number.POSITIVE_INFINITY;
    return bDays !== aDays ? bDays - aDays : a.labelRu.localeCompare(b.labelRu, 'ru');
  });

  const sparedMuscles = sortedMuscles
    .filter((m) => m.status === 'overloaded' || m.status === 'recovering')
    .slice(0, 3)
    .map((m) => m.muscle);

  const recommendedMuscles = sortedMuscles
    .filter((m) => m.status === 'fresh' || m.status === 'ready')
    .sort((a, b) => {
      if (a.fatigueScore !== b.fatigueScore) return a.fatigueScore - b.fatigueScore;
      return (b.daysSinceLastTrained ?? Infinity) - (a.daysSinceLastTrained ?? Infinity);
    })
    .slice(0, 3)
    .map((m) => m.muscle);

  let headlineRu: string;
  if (workouts7d === 0) {
    headlineRu =
      'За последние 7 дней тренировок не было. Все группы мышц свежие и готовы к спокойному входу в рабочий объём.';
  } else if (sparedMuscles.length > 0 && recommendedMuscles.length > 0) {
    const recText = formatMuscleListRu(recommendedMuscles, 2);
    const sparedText = formatMuscleListRu(sparedMuscles, 2);
    const sleepTail = sleep.isSleepLow
      ? ' Из-за недосыпа лучше оставить больший запас по повторам.'
      : '';
    headlineRu = `Сегодня лучше нагрузить ${recText}, а ${sparedText} поберечь.${sleepTail}`;
  } else if (sparedMuscles.length > 0) {
    const sparedText = formatMuscleListRu(sparedMuscles, 2);
    headlineRu = `Высокая нагрузка на ${sparedText}. Стоит выбрать восстановительную сессию или дать телу день отдыха.`;
  } else {
    headlineRu =
      'Все мышечные группы восстановились. Можно уверенно выполнять плановую тренировку.';
  }

  return {
    generatedAt: now.toISOString(),
    muscles,
    sortedMuscles,
    recommendedMuscles,
    sparedMuscles,
    headlineRu,
    workouts7d,
    workingSets7d,
    tonnage7dKg: Math.round(tonnage7dKg),
    sleep,
  };
}

const WEEKDAY_SHORT_RU = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] as const;

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getLocalMondayStart(date: Date): Date {
  const dayOffset = (date.getDay() + 6) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - dayOffset);
}

export function getWeeklyOverviewMetrics(
  workouts: WorkoutSession[],
  now: Date = new Date(),
  allExercises: ExerciseDefinition[] = BUILT_IN_EXERCISES,
): WeeklyOverviewMetrics {
  const exerciseMap = new Map<string, ExerciseDefinition>();
  for (const ex of allExercises) {
    exerciseMap.set(ex.id, ex);
  }

  const dailyWorkingSets: DailyWorkingSetsPoint[] = [];
  const dailyTonnageRaw: number[] = [];
  const bucketIndexByKey = new Map<string, number>();

  for (let i = 0; i < 7; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
    const dateKey = toLocalDateKey(d);
    bucketIndexByKey.set(dateKey, i);
    dailyWorkingSets.push({
      dateKey,
      label: WEEKDAY_SHORT_RU[d.getDay()],
      sets: 0,
      isToday: i === 6,
    });
    dailyTonnageRaw.push(0);
  }

  let workoutsCount = 0;
  let totalSets = 0;
  let totalTonnageRaw = 0;
  const activeWeekKeys = new Set<number>();

  for (const workout of workouts) {
    if (workout.deletedAt) continue;
    const finishedMs = getWorkoutFinishedMs(workout);
    if (finishedMs <= 0) continue;

    let workoutSets = 0;
    let workoutTonnage = 0;

    for (const log of workout.exercises) {
      const inputMode = exerciseMap.get(log.exerciseId)?.inputMode ?? 'weighted';
      for (const set of log.sets) {
        if (!isWorkingSet(set)) continue;
        workoutSets += 1;
        const loadWeight = getSetLoadWeight(set, inputMode);
        if (loadWeight > 0) {
          workoutTonnage += loadWeight * set.reps;
        }
      }
    }

    if (workoutSets === 0) continue;

    const finishedDate = new Date(finishedMs);
    const weekStart = getLocalMondayStart(finishedDate);
    activeWeekKeys.add(weekStart.getTime());

    const bucketIndex = bucketIndexByKey.get(toLocalDateKey(finishedDate));
    if (bucketIndex !== undefined) {
      workoutsCount += 1;
      dailyWorkingSets[bucketIndex].sets += workoutSets;
      dailyTonnageRaw[bucketIndex] += workoutTonnage;
      totalSets += workoutSets;
      totalTonnageRaw += workoutTonnage;
    }
  }

  const currentWeekStart = getLocalMondayStart(now);
  const previousWeekStart = new Date(
    currentWeekStart.getFullYear(),
    currentWeekStart.getMonth(),
    currentWeekStart.getDate() - 7,
  );

  let streakWeeks = 0;
  let cursorWeek: Date | null = activeWeekKeys.has(currentWeekStart.getTime())
    ? currentWeekStart
    : activeWeekKeys.has(previousWeekStart.getTime())
      ? previousWeekStart
      : null;

  while (cursorWeek !== null && activeWeekKeys.has(cursorWeek.getTime())) {
    streakWeeks += 1;
    cursorWeek = new Date(
      cursorWeek.getFullYear(),
      cursorWeek.getMonth(),
      cursorWeek.getDate() - 7,
    );
  }

  return {
    workoutsCount,
    weeklyTarget: 4,
    dailyWorkingSets,
    dailyTonnage: dailyTonnageRaw.map((value) => Math.round(value)),
    totalSets,
    totalTonnageKg: Math.round(totalTonnageRaw),
    streakWeeks,
  };
}

export function getLastExercisePerformance(
  workouts: WorkoutSession[],
  exerciseId: string,
  inputMode: ExerciseInputMode,
): ExercisePerformanceHint {
  const candidates = workouts
    .filter((w) => !w.deletedAt)
    .sort((a, b) => getWorkoutFinishedMs(b) - getWorkoutFinishedMs(a));

  for (const workout of candidates) {
    const log = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (!log) continue;
    const workingSets = log.sets.filter(isWorkingSet);
    if (workingSets.length === 0) continue;

    const lastSet = workingSets[workingSets.length - 1];
    const bestSet = pickBestSet(workingSets, inputMode) ?? lastSet;
    const label = `Прошлый раз: ${formatSetBriefRu(bestSet, inputMode)}`;

    let targetHint: string;
    if (inputMode === 'assisted') {
      targetHint = 'Попробуй уменьшить противовес или добавить 1 повтор.';
    } else if (inputMode === 'bodyweight') {
      targetHint = 'Старайся удержать чистую технику и добавить 1 повтор.';
    } else if (bestSet.rir >= 2) {
      targetHint = 'Запас есть — можно аккуратно прибавить вес или повтор.';
    } else if (bestSet.rir === 1) {
      targetHint = 'Хорошая рабочая интенсивность — повтори вес или добавь повтор.';
    } else {
      targetHint = 'В прошлый раз было в отказ — закрепи рабочий вес с запасом.';
    }

    return {
      lastTrainedAt: workout.finishedAt || workout.startedAt,
      lastSessionLabel: label,
      targetHint,
      prefillWeightKg: lastSet.weightKg,
      prefillReps: lastSet.reps,
      prefillRir: lastSet.rir,
    };
  }

  return {
    lastTrainedAt: null,
    lastSessionLabel: null,
    targetHint: 'Первый подход — подбери вес с запасом 2 повтора.',
    prefillWeightKg: 0,
    prefillReps: 10,
    prefillRir: 2,
  };
}

export function getExerciseProgressSeries(
  workouts: WorkoutSession[],
  exerciseId: string,
  inputMode: ExerciseInputMode,
): ExerciseProgressPoint[] {
  const ordered = workouts
    .filter((w) => !w.deletedAt)
    .sort((a, b) => getWorkoutFinishedMs(a) - getWorkoutFinishedMs(b));

  const points: ExerciseProgressPoint[] = [];

  for (const workout of ordered) {
    const log = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (!log) continue;
    const workingSets = log.sets.filter(isWorkingSet);
    if (workingSets.length === 0) continue;

    let bestE1RmKg: number | null = null;
    let maxWeightKg = 0;
    let maxReps = 0;
    let tonnageKg = 0;

    for (const set of workingSets) {
      if (set.weightKg > maxWeightKg) maxWeightKg = set.weightKg;
      if (set.reps > maxReps) maxReps = set.reps;
      const loadWeight = getSetLoadWeight(set, inputMode);
      tonnageKg += loadWeight * set.reps;
      if (inputMode === 'weighted') {
        const e1rm = calculateE1RmKg(set.weightKg, set.reps);
        if (e1rm !== null && (bestE1RmKg === null || e1rm > bestE1RmKg)) {
          bestE1RmKg = e1rm;
        }
      }
    }

    const dateStr = workout.finishedAt || workout.startedAt;
    points.push({
      date: dateStr,
      label: formatShortDateRu(dateStr),
      bestE1RmKg,
      maxWeightKg,
      maxReps,
      workingSets: workingSets.length,
      tonnageKg: Math.round(tonnageKg),
    });
  }

  return points;
}

export interface ExercisePersonalBests {
  bestWeight: number | null;
  bestE1RM: number | null;
  bestReps: number | null;
  hasHistory: boolean;
}
export type PersonalRecordKind = 'weight' | 'e1rm' | 'reps';
export interface PersonalRecordCheck { isPR: boolean; kind?: PersonalRecordKind; }
export interface WorkoutPersonalRecordItem {
  exerciseId: string;
  exerciseName: string;
  kind: PersonalRecordKind;
  setLabel: string;
}
export interface ExerciseLastSessionSummary {
  date: string;
  sets: WorkoutSet[];
  setLabels: string[];
  bestSet: WorkoutSet;
}
export interface RankedMuscleTemplate {
  template: WorkoutTemplate;
  score: number;
  primaryHits: number;
  secondaryHits: number;
}

const PR_KIND_PRIORITY: Record<PersonalRecordKind, number> = { weight: 3, e1rm: 2, reps: 1 };

export function getExercisePersonalBests(
  exerciseId: string,
  workouts: WorkoutSession[],
  excludeWorkoutId?: string,
): ExercisePersonalBests {
  let bestWeight: number | null = null;
  let bestE1RM: number | null = null;
  let bestReps: number | null = null;
  let hasHistory = false;
  for (const workout of workouts) {
    if (workout.deletedAt || (excludeWorkoutId && workout.id === excludeWorkoutId)) continue;
    for (const log of workout.exercises) {
      if (log.exerciseId !== exerciseId) continue;
      for (const set of log.sets) {
        if (!isWorkingSet(set)) continue;
        hasHistory = true;
        if (set.weightKg > 0 && (bestWeight === null || set.weightKg > bestWeight)) bestWeight = set.weightKg;
        const e1rm = calculateE1RmKg(set.weightKg, set.reps);
        if (e1rm !== null && (bestE1RM === null || e1rm > bestE1RM)) bestE1RM = e1rm;
        if (bestReps === null || set.reps > bestReps) bestReps = set.reps;
      }
    }
  }
  return { bestWeight, bestE1RM, bestReps, hasHistory };
}

export function isSetPersonalRecord(
  set: WorkoutSet,
  exercise: Pick<ExerciseDefinition, 'inputMode'>,
  priorBests: ExercisePersonalBests,
): PersonalRecordCheck {
  if (!priorBests.hasHistory || !isWorkingSet(set)) return { isPR: false };
  if (exercise.inputMode === 'weighted') {
    if (set.weightKg > 0 && priorBests.bestWeight !== null && set.weightKg > priorBests.bestWeight) {
      return { isPR: true, kind: 'weight' };
    }
    const e1rm = calculateE1RmKg(set.weightKg, set.reps);
    if (e1rm !== null && priorBests.bestE1RM !== null && e1rm > priorBests.bestE1RM) {
      return { isPR: true, kind: 'e1rm' };
    }
    return { isPR: false };
  }
  if (exercise.inputMode === 'bodyweight') {
    if (set.weightKg > 0 && (priorBests.bestWeight === null || set.weightKg > priorBests.bestWeight)) {
      return { isPR: true, kind: 'weight' };
    }
    if (set.weightKg === 0 && priorBests.bestReps !== null && set.reps > priorBests.bestReps) {
      return { isPR: true, kind: 'reps' };
    }
    return { isPR: false };
  }
  if (
    priorBests.bestReps !== null &&
    set.reps > priorBests.bestReps &&
    (priorBests.bestWeight === null || set.weightKg <= priorBests.bestWeight)
  ) {
    return { isPR: true, kind: 'reps' };
  }
  return { isPR: false };
}

export function getWorkoutPersonalRecords(
  workout: Pick<WorkoutSession, 'id' | 'exercises'>,
  previousWorkouts: WorkoutSession[],
  exercises: ExerciseDefinition[],
): WorkoutPersonalRecordItem[] {
  const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex]));
  const bestByExercise = new Map<string, WorkoutPersonalRecordItem>();
  for (const log of workout.exercises) {
    const def = exerciseMap.get(log.exerciseId);
    if (!def) continue;
    const priorBests = getExercisePersonalBests(log.exerciseId, previousWorkouts, workout.id);
    if (!priorBests.hasHistory) continue;
    for (const set of log.sets) {
      const check = isSetPersonalRecord(set, def, priorBests);
      if (!check.isPR || !check.kind) continue;
      const existing = bestByExercise.get(log.exerciseId);
      if (!existing || PR_KIND_PRIORITY[check.kind] > PR_KIND_PRIORITY[existing.kind]) {
        bestByExercise.set(log.exerciseId, {
          exerciseId: log.exerciseId,
          exerciseName: def.name,
          kind: check.kind,
          setLabel: formatSetBriefRu(set, def.inputMode),
        });
      }
    }
  }
  return Array.from(bestByExercise.values());
}

export function getExerciseLastSession(
  exerciseId: string,
  workouts: WorkoutSession[],
  inputMode: ExerciseInputMode = 'weighted',
): ExerciseLastSessionSummary | null {
  const ordered = workouts.filter((w) => !w.deletedAt).sort((a, b) => getWorkoutFinishedMs(b) - getWorkoutFinishedMs(a));
  for (const workout of ordered) {
    const log = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (!log) continue;
    const workingSets = log.sets.filter(isWorkingSet);
    if (workingSets.length === 0) continue;
    const bestSet = pickBestSet(workingSets, inputMode) ?? workingSets[workingSets.length - 1];
    return {
      date: workout.finishedAt || workout.startedAt,
      sets: workingSets,
      setLabels: workingSets.map((s) => formatSetBriefRu(s, inputMode)),
      bestSet,
    };
  }
  return null;
}

export function getTemplatesForMuscle(
  muscleId: MuscleGroup,
  templates: WorkoutTemplate[],
  exercises: ExerciseDefinition[],
): RankedMuscleTemplate[] {
  const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex]));
  const ranked: RankedMuscleTemplate[] = [];
  for (const template of templates) {
    if (template.deletedAt) continue;
    let primaryHits = 0;
    let secondaryHits = 0;
    for (const item of template.items) {
      const def = exerciseMap.get(item.exerciseId);
      if (!def) continue;
      if (def.primaryMuscles.includes(muscleId)) primaryHits += 1;
      else if (def.secondaryMuscles.includes(muscleId)) secondaryHits += 1;
    }
    const score = primaryHits * 3 + secondaryHits;
    if (score > 0) ranked.push({ template, score, primaryHits, secondaryHits });
  }
  return ranked.sort((a, b) =>
    b.score !== a.score ? b.score - a.score : b.primaryHits !== a.primaryHits ? b.primaryHits - a.primaryHits : a.template.name.localeCompare(b.template.name, 'ru'),
  );
}
