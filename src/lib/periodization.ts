import {
  ALL_MUSCLE_GROUPS,
  MUSCLE_LABELS_RU,
  MUSCLE_STATUS_COLORS,
  MUSCLE_STATUS_LABELS_RU,
  type BlockPhase,
  type CalendarDaySummary,
  type CalendarDayWorkoutItem,
  type CalendarMonthData,
  type DailyCheckIn,
  type ExerciseDefinition,
  type ExerciseInputMode,
  type MuscleAnalysis,
  type MuscleCumulativeState,
  type MuscleGroup,
  type MuscleReadinessStatus,
  type PeriodizationAnalysis,
  type RirValue,
  type WeeklyBlockPoint,
  type WorkoutIntensity,
  type WorkoutIntensityResult,
  type WorkoutSession,
  type WorkoutSet,
} from '../../shared/types';
import { BUILT_IN_EXERCISES } from '../data/exercises';
import {
  classifyWorkoutExerciseSets,
  getExerciseLoadConfig,
  RIR_LOAD_FACTOR,
} from './exerciseBiomechanics';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const HEAVY_WEIGHT_RATIO = 1.05;
const BLOCK_WEEKS = 8;

export const INTENSITY_LABELS_RU: Record<WorkoutIntensity, string> = { light: 'Лёгкая', medium: 'Средняя', heavy: 'Тяжёлая' };
export const BLOCK_PHASE_LABELS_RU: Record<BlockPhase, string> = {
  building_base: 'Накопление базы', ramp_up: 'Набор формы', working_block: 'Рабочий блок',
  high_accumulation: 'Высокое накопление', deload_recommended: 'Рекомендуется разгрузка',
};

const MONTH_NAMES_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'] as const;
const INTENSITY_PRIORITY: Record<'none' | WorkoutIntensity, number> = { none: 0, light: 1, medium: 2, heavy: 3 };
const RIR_STRAIN: Record<RirValue, number> = RIR_LOAD_FACTOR;

export const PERIODIZATION_MODEL_CONFIG = {
  blockWeeks: BLOCK_WEEKS,
  heavyWeightRatio: HEAVY_WEIGHT_RATIO,
  lightThreshold: 38,
  heavyThreshold: 68,
  rirStrainFactor: RIR_STRAIN,
} as const;

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
const roundTo = (v: number, d: number): number => Math.round(v * 10 ** d) / 10 ** d;
const isWorkingSet = (s: WorkoutSet): boolean => !s.isWarmup && s.completed && s.reps > 0;
const getSetLoadWeight = (s: WorkoutSet, mode: ExerciseInputMode): number =>
  mode === 'assisted' ? 0 : Math.max(0, s.weightKg);

function getWorkoutMs(workout: WorkoutSession): number {
  const parsed = Date.parse(workout.finishedAt || workout.startedAt);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function parseDateKeyLocalNoonMs(dateKey: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getTime() : 0;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatWeekLabel(date: Date): string {
  return `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function pluralizeWeeksRu(count: number): string {
  const m10 = count % 10;
  const m100 = count % 100;
  if (m10 === 1 && m100 !== 11) return 'неделя';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'недели';
  return 'недель';
}

const formatMuscleNamesRu = (muscles: MuscleGroup[], limit = 3): string =>
  muscles.slice(0, limit).map((m) => MUSCLE_LABELS_RU[m].toLowerCase()).join(', ');

function getExerciseTargets(def: ExerciseDefinition): Array<{ muscle: MuscleGroup; roleFactor: number }> {
  const primary = def.primaryMuscles.map((muscle) => ({ muscle, roleFactor: 1.0 }));
  const secondary = def.secondaryMuscles
    .filter((m) => !def.primaryMuscles.includes(m))
    .map((muscle) => ({ muscle, roleFactor: 0.5 }));
  return [...primary, ...secondary];
}

function computeBaselineStats(
  target: WorkoutSession,
  history: WorkoutSession[],
  exMap: Map<string, ExerciseDefinition>,
): { baselineSets: number; avgWeightByExercise: Map<string, number> } {
  const targetMs = getWorkoutMs(target);
  let totalSets = 0;
  let workoutsCount = 0;
  const agg = new Map<string, { sum: number; count: number }>();

  for (const w of history) {
    if (w.deletedAt || w.id === target.id) continue;
    const wMs = getWorkoutMs(w);
    if (wMs <= 0 || (targetMs > 0 && (wMs > targetMs || targetMs - wMs > 28 * DAY_MS))) continue;

    let wSets = 0;
    for (const log of w.exercises) {
      const def = exMap.get(log.exerciseId);
      const mode: ExerciseInputMode = def?.inputMode ?? 'weighted';
      const loadCfg = getExerciseLoadConfig(def);
      const { workingSets: working } = classifyWorkoutExerciseSets(log.sets, mode);
      wSets += working.length * loadCfg.strainMultiplier;
      if (def?.inputMode !== 'weighted') continue;
      for (const s of working) {
        if (s.weightKg <= 0) continue;
        const cur = agg.get(log.exerciseId) ?? { sum: 0, count: 0 };
        cur.sum += s.weightKg;
        cur.count += 1;
        agg.set(log.exerciseId, cur);
      }
    }
    if (wSets > 0) {
      totalSets += wSets;
      workoutsCount += 1;
    }
  }

  const avgWeightByExercise = new Map<string, number>();
  for (const [id, v] of agg.entries()) {
    if (v.count > 0) avgWeightByExercise.set(id, v.sum / v.count);
  }
  return { baselineSets: workoutsCount > 0 ? totalSets / workoutsCount : 0, avgWeightByExercise };
}

export function classifyWorkoutIntensity(
  workout: WorkoutSession,
  exercises: ExerciseDefinition[],
  baseline?: number | WorkoutSession[],
): WorkoutIntensityResult {
  const exMap = new Map(exercises.map((ex) => [ex.id, ex]));
  let workingSets = 0;
  let weightedSets = 0;
  let autoFeederSets = 0;
  let rir0Sets = 0;
  let nearFailureSets = 0;
  let rirSum = 0;
  const curWeights = new Map<string, { sum: number; count: number }>();

  for (const log of workout.exercises) {
    const def = exMap.get(log.exerciseId);
    const mode: ExerciseInputMode = def?.inputMode ?? 'weighted';
    const loadCfg = getExerciseLoadConfig(def);
    const { workingSets: effective, autoFeederSets: feeders } = classifyWorkoutExerciseSets(log.sets, mode);
    autoFeederSets += feeders.length;
    for (const s of effective) {
      workingSets += 1;
      weightedSets += loadCfg.strainMultiplier;
      rirSum += s.rir;
      if (s.rir <= 0) rir0Sets += 1;
      if (s.rir <= 1) nearFailureSets += 1;
      if (def?.inputMode === 'weighted' && s.weightKg > 0) {
        const cur = curWeights.get(log.exerciseId) ?? { sum: 0, count: 0 };
        cur.sum += s.weightKg;
        cur.count += 1;
        curWeights.set(log.exerciseId, cur);
      }
    }
  }

  if (workingSets === 0) {
    return {
      intensity: 'light', score: 0, labelRu: INTENSITY_LABELS_RU.light,
      workingSets: 0, autoFeederSets, rir0Sets: 0, nearFailureSets: 0, avgRir: null,
      detailRu: 'Нет отмеченных рабочих подходов',
    };
  }

  let baselineSets = 0;
  let avgWeightByExercise = new Map<string, number>();
  if (typeof baseline === 'number') {
    baselineSets = Math.max(0, baseline);
  } else if (Array.isArray(baseline)) {
    const stats = computeBaselineStats(workout, baseline, exMap);
    baselineSets = stats.baselineSets;
    avgWeightByExercise = stats.avgWeightByExercise;
  }

  const avgRir = rirSum / workingSets;
  const volumeScore = baselineSets > 0
    ? clamp(28 * (weightedSets / baselineSets), 8, 45)
    : clamp(weightedSets * 2.35, 6, 45);
  const effortScore =
    ((4 - avgRir) / 4) * 18 +
    (nearFailureSets / workingSets) * 16 +
    Math.min(18, rir0Sets * 4.5);

  let heavierBonus = 0;
  for (const [id, v] of curWeights.entries()) {
    const prior = avgWeightByExercise.get(id);
    if (prior && prior > 0 && v.sum / v.count >= prior * HEAVY_WEIGHT_RATIO) {
      heavierBonus = 8;
      break;
    }
  }

  let feedbackDelta = 0;
  const fb = workout.feedback;
  if (fb) {
    if (fb.sessionFeel <= 2) feedbackDelta += 6;
    if (fb.energyLevel <= 2) feedbackDelta += 4;
    if (fb.bodyReadiness <= 2) feedbackDelta += 4;
    if (fb.sessionFeel >= 4 && fb.energyLevel >= 4 && fb.bodyReadiness >= 4) feedbackDelta -= 6;
  }
  feedbackDelta = clamp(feedbackDelta, -8, 14);

  const score = Math.round(clamp(volumeScore + effortScore + heavierBonus + feedbackDelta, 0, 100));
  const intensity: WorkoutIntensity = score < 38 ? 'light' : score < 68 ? 'medium' : 'heavy';
  const avgRirRounded = roundTo(avgRir, 1);
  const detailParts = [`${workingSets} раб. подх.`, `ср. RIR ${avgRirRounded}`];
  if (rir0Sets > 0) detailParts.push(`отказ (RIR 0): ${rir0Sets}`);
  if (autoFeederSets > 0) detailParts.push(`подводящих: ${autoFeederSets}`);
  if (feedbackDelta > 0) detailParts.push('тяжелее по самочувствию');
  else if (feedbackDelta < 0) detailParts.push('легче по самочувствию');

  return {
    intensity, score, labelRu: INTENSITY_LABELS_RU[intensity], workingSets,
    autoFeederSets, rir0Sets, nearFailureSets, avgRir: avgRirRounded, detailRu: detailParts.join(' · '),
  };
}

function computeWorkoutVolume(
  workout: WorkoutSession,
  exMap: Map<string, ExerciseDefinition>,
): { workingSets: number; tonnageKg: number } {
  let workingSets = 0;
  let tonnage = 0;
  for (const log of workout.exercises) {
    const mode = exMap.get(log.exerciseId)?.inputMode ?? 'weighted';
    for (const s of log.sets) {
      if (!isWorkingSet(s)) continue;
      workingSets += 1;
      tonnage += getSetLoadWeight(s, mode) * s.reps;
    }
  }
  return { workingSets, tonnageKg: Math.round(tonnage) };
}

function getLatestCheckInsByDate(checkIns: DailyCheckIn[]): Map<string, DailyCheckIn> {
  const byDate = new Map<string, DailyCheckIn>();
  for (const ci of checkIns) {
    if (ci.deletedAt) continue;
    const prev = byDate.get(ci.date);
    if (!prev || ci.updatedAt.localeCompare(prev.updatedAt) >= 0) byDate.set(ci.date, ci);
  }
  return byDate;
}

export function buildCalendarMonth(
  year: number,
  monthIndex: number,
  workouts: WorkoutSession[],
  exercises: ExerciseDefinition[],
  dailyCheckIns: DailyCheckIn[],
  now: Date = new Date(),
): CalendarMonthData {
  const exMap = new Map(exercises.map((ex) => [ex.id, ex]));
  const activeWorkouts = workouts.filter((w) => !w.deletedAt);
  const byDate = new Map<string, WorkoutSession[]>();

  for (const w of activeWorkouts) {
    const ms = getWorkoutMs(w);
    if (ms <= 0) continue;
    const key = toLocalDateKey(new Date(ms));
    const list = byDate.get(key) ?? [];
    list.push(w);
    byDate.set(key, list);
  }

  const checkInByDate = getLatestCheckInsByDate(dailyCheckIns);
  const startOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const todayKey = toLocalDateKey(now);

  const days: CalendarDaySummary[] = [];
  const summary = { workoutsCount: 0, lightCount: 0, mediumCount: 0, heavyCount: 0, totalSets: 0, totalTonnageKg: 0, checkInsCount: 0 };

  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(year, monthIndex, 1 - startOffset + i);
    const dateKey = toLocalDateKey(cellDate);
    const isCurrentMonth = cellDate.getFullYear() === year && cellDate.getMonth() === monthIndex;
    const items: CalendarDayWorkoutItem[] = [];
    let dominantIntensity: 'none' | WorkoutIntensity = 'none';
    let daySets = 0;
    let dayTonnage = 0;

    for (const w of byDate.get(dateKey) ?? []) {
      const cls = classifyWorkoutIntensity(w, exercises, activeWorkouts);
      const vol = computeWorkoutVolume(w, exMap);
      items.push({ workout: w, intensity: cls.intensity, intensityLabelRu: cls.labelRu, workingSets: vol.workingSets, tonnageKg: vol.tonnageKg });
      daySets += vol.workingSets;
      dayTonnage += vol.tonnageKg;
      if (INTENSITY_PRIORITY[cls.intensity] > INTENSITY_PRIORITY[dominantIntensity]) {
        dominantIntensity = cls.intensity;
      }
      if (isCurrentMonth) {
        summary.workoutsCount += 1;
        if (cls.intensity === 'light') summary.lightCount += 1;
        else if (cls.intensity === 'medium') summary.mediumCount += 1;
        else summary.heavyCount += 1;
      }
    }

    const checkIn = checkInByDate.get(dateKey) ?? null;
    if (isCurrentMonth) {
      summary.totalSets += daySets;
      summary.totalTonnageKg += dayTonnage;
      if (checkIn) summary.checkInsCount += 1;
    }

    days.push({
      dateKey, dayNumber: cellDate.getDate(), isCurrentMonth, isToday: dateKey === todayKey,
      workouts: items, dominantIntensity, workoutsCount: items.length,
      totalWorkingSets: daySets, totalTonnageKg: dayTonnage, checkIn,
    });
  }
  return { year, monthIndex, monthLabelRu: `${MONTH_NAMES_RU[monthIndex] ?? ''} ${year}`, days, summary };
}

interface InternalWeekBucket {
  startMs: number; endMs: number; weekStartKey: string; weekLabel: string;
  workingSets: number; weightedLoad: number; workoutsCount: number;
  energySum: number; energyCount: number; readinessSum: number; readinessCount: number;
  muscleSets: Record<MuscleGroup, number>; muscleLoad: Record<MuscleGroup, number>;
}

const createZeroMuscles = (): Record<MuscleGroup, number> =>
  Object.fromEntries(ALL_MUSCLE_GROUPS.map((m) => [m, 0])) as Record<MuscleGroup, number>;

function createWeekBuckets(now: Date): InternalWeekBucket[] {
  return Array.from({ length: BLOCK_WEEKS }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 + (BLOCK_WEEKS - 1 - i) * 7), 0, 0, 0, 0);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 23, 59, 59, 999);
    return {
      startMs: start.getTime(), endMs: end.getTime(), weekStartKey: toLocalDateKey(start), weekLabel: formatWeekLabel(start),
      workingSets: 0, weightedLoad: 0, workoutsCount: 0, energySum: 0, energyCount: 0, readinessSum: 0, readinessCount: 0,
      muscleSets: createZeroMuscles(), muscleLoad: createZeroMuscles(),
    };
  });
}

function isCheckInWithinHours(ci: DailyCheckIn, now: Date, maxHours: number): boolean {
  const dateMs = parseDateKeyLocalNoonMs(ci.date);
  if (dateMs <= 0) return false;
  const nowEndMs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
  const diffMs = nowEndMs - dateMs;
  return diffMs >= 0 && diffMs <= maxHours * HOUR_MS + 12 * HOUR_MS;
}

function evaluateMuscleState(
  muscle: MuscleGroup,
  buckets: InternalWeekBucket[],
  recentPain: Set<MuscleGroup>,
  recentSore: Set<MuscleGroup>,
  avgRecentReadiness: number | null,
): MuscleCumulativeState {
  const weeklySets4wAvg = roundTo(buckets.slice(4, 8).reduce((s, b) => s + b.muscleSets[muscle], 0) / 4, 1);
  const currentWeekSets = roundTo(buckets[BLOCK_WEEKS - 1].muscleSets[muscle], 1);
  const acuteLoad = roundTo(buckets[BLOCK_WEEKS - 1].muscleLoad[muscle], 1);
  const chronicLoad = roundTo(buckets.slice(3, 7).reduce((s, b) => s + b.muscleLoad[muscle], 0) / 4, 1);
  const acwr = chronicLoad > 0 ? roundTo(acuteLoad / chronicLoad, 2) : null;
  const activeWeeks = buckets.filter((b) => b.muscleSets[muscle] > 0).length;

  let consecutive = 0;
  const startIdx = buckets[BLOCK_WEEKS - 1].muscleSets[muscle] > 0 ? BLOCK_WEEKS - 1 : BLOCK_WEEKS - 2;
  for (let i = startIdx; i >= 0; i -= 1) {
    if (buckets[i].muscleSets[muscle] >= 6 || buckets[i].muscleLoad[muscle] >= 6.5) consecutive += 1;
    else break;
  }

  const recentPainFlag = recentPain.has(muscle);
  const recentSorenessFlag = recentSore.has(muscle);
  let deloadRecommended = false;
  let cueTone: MuscleCumulativeState['cueTone'] = 'neutral';
  let cueRu: string;

  if (activeWeeks < 2) {
    if (recentPainFlag) {
      cueTone = 'caution';
      cueRu = 'Отмечен дискомфорт — проверь технику и не форсируй рабочий вес.';
    } else if (recentSorenessFlag) {
      cueTone = 'caution';
      cueRu = 'Есть крепатура по чек-ину — оставь запас в 2–3 повтора.';
    } else {
      cueRu = activeWeeks === 0
        ? 'За последние 8 недель нагрузки не было.'
        : 'Данных меньше чем за 2 недели — копится базовая статистика.';
    }
  } else {
    deloadRecommended = consecutive >= 5 || (
      consecutive >= 4 && (
        recentPainFlag ||
        recentSorenessFlag ||
        (acwr !== null && acwr >= 1.35) ||
        (avgRecentReadiness !== null && avgRecentReadiness <= 2.6)
      )
    );
    if (deloadRecommended) {
      cueTone = 'deload';
      const reasons = [`${consecutive} ${pluralizeWeeksRu(consecutive)} подряд под нагрузкой`];
      if (recentPainFlag) reasons.push('есть отметка о боли или зажиме');
      if (recentSorenessFlag) reasons.push('выраженная крепатура');
      if (acwr !== null && acwr >= 1.35) reasons.push(`рост нагрузки (ACWR ${acwr})`);
      cueRu = `Пора снизить объём: ${reasons.join(', ')}.`;
    } else if (recentPainFlag) {
      cueTone = 'caution';
      cueRu = 'Отмечен дискомфорт — снизь объём на 1–2 подхода и убери отказ.';
    } else if (recentSorenessFlag) {
      cueTone = 'caution';
      cueRu = 'Сохраняется крепатура — держи запас RIR 2–3.';
    } else if (consecutive >= 4 || (acwr !== null && acwr >= 1.25)) {
      cueTone = 'caution';
      cueRu = `Накоплено ${consecutive} ${pluralizeWeeksRu(consecutive)} — следи за самочувствием.`;
    } else if (consecutive >= 2) {
      cueTone = 'positive';
      cueRu = `Ровный рабочий блок (${consecutive} ${pluralizeWeeksRu(consecutive)}).`;
    } else {
      cueRu = 'Умеренный объём, запас по восстановлению есть.';
    }
  }

  return { muscle, labelRu: MUSCLE_LABELS_RU[muscle], weeklySets4wAvg, currentWeekSets,
    acuteLoad, chronicLoad, acwr, consecutiveMediumHeavyWeeks: consecutive,
    recentPainFlag, recentSorenessFlag, deloadRecommended, cueRu, cueTone };
}

export function analyzePeriodization(
  workouts: WorkoutSession[],
  exercises: ExerciseDefinition[],
  dailyCheckIns: DailyCheckIn[],
  now: Date = new Date(),
): PeriodizationAnalysis {
  const exMap = new Map(exercises.map((ex) => [ex.id, ex]));
  const buckets = createWeekBuckets(now);
  const nowEndMs = buckets[BLOCK_WEEKS - 1].endMs;

  let recentEnergySum = 0;
  let recentEnergyCount = 0;
  let recentReadinessSum = 0;
  let recentReadinessCount = 0;
  const recentPain = new Set<MuscleGroup>();
  const recentSore = new Set<MuscleGroup>();

  for (const w of workouts) {
    if (w.deletedAt) continue;
    const ms = getWorkoutMs(w);
    if (ms <= 0) continue;

    const bIdx = buckets.findIndex((b) => ms >= b.startMs && ms <= b.endMs);
    if (bIdx >= 0) {
      const b = buckets[bIdx];
      let hasWorking = false;
      for (const log of w.exercises) {
        const def = exMap.get(log.exerciseId);
        if (!def) continue;
        const { workingSets: working } = classifyWorkoutExerciseSets(log.sets, def.inputMode);
        if (working.length === 0) continue;
        hasWorking = true;
        const loadCfg = getExerciseLoadConfig(def);
        const targets = getExerciseTargets(def);
        for (const s of working) {
          const strain = (RIR_STRAIN[s.rir] ?? 1.0) * loadCfg.strainMultiplier;
          b.workingSets += 1;
          b.weightedLoad += strain;
          for (const t of targets) {
            b.muscleSets[t.muscle] += t.roleFactor;
            b.muscleLoad[t.muscle] += strain * t.roleFactor;
          }
        }
      }
      if (hasWorking) b.workoutsCount += 1;
      if (w.feedback) {
        b.energySum += w.feedback.energyLevel;
        b.energyCount += 1;
        b.readinessSum += w.feedback.bodyReadiness;
        b.readinessCount += 1;
      }
    }

    if (w.feedback && ms <= nowEndMs && nowEndMs - ms <= 14 * DAY_MS) {
      recentEnergySum += w.feedback.energyLevel;
      recentEnergyCount += 1;
      recentReadinessSum += w.feedback.bodyReadiness;
      recentReadinessCount += 1;
      for (const m of w.feedback.painOrTightMuscles ?? []) recentPain.add(m);
    }
  }

  for (const ci of getLatestCheckInsByDate(dailyCheckIns).values()) {
    const dateMs = parseDateKeyLocalNoonMs(ci.date);
    const bIdx = dateMs > 0 ? buckets.findIndex((b) => dateMs >= b.startMs && dateMs <= b.endMs) : -1;
    if (bIdx >= 0) {
      buckets[bIdx].energySum += ci.energyLevel;
      buckets[bIdx].energyCount += 1;
      buckets[bIdx].readinessSum += ci.bodyFeel;
      buckets[bIdx].readinessCount += 1;
    }
    if (isCheckInWithinHours(ci, now, 72)) {
      recentEnergySum += ci.energyLevel;
      recentEnergyCount += 1;
      recentReadinessSum += ci.bodyFeel;
      recentReadinessCount += 1;
      for (const m of ci.soreMuscles ?? []) recentSore.add(m);
    }
  }

  const weeklyPoints: WeeklyBlockPoint[] = buckets.map((b) => ({
    weekStartKey: b.weekStartKey, weekLabel: b.weekLabel, workingSets: b.workingSets,
    weightedLoad: roundTo(b.weightedLoad, 1), workoutsCount: b.workoutsCount,
    intensity: b.workingSets === 0 ? 'none' : b.workingSets < 14 ? 'light' : b.workingSets < 28 ? 'medium' : 'heavy',
    avgEnergy: b.energyCount > 0 ? roundTo(b.energySum / b.energyCount, 1) : null,
    avgBodyReadiness: b.readinessCount > 0 ? roundTo(b.readinessSum / b.readinessCount, 1) : null,
  }));

  const activeWeeksCount = buckets.filter((b) => b.workingSets > 0).length;
  const acuteLoad = roundTo(buckets[BLOCK_WEEKS - 1].weightedLoad, 1);
  const chronicLoad = roundTo(buckets.slice(3, 7).reduce((s, b) => s + b.weightedLoad, 0) / 4, 1);
  const acwr = chronicLoad > 0 ? roundTo(acuteLoad / chronicLoad, 2) : null;

  let consecutiveHeavyWeeks = 0;
  const heavyStart = buckets[BLOCK_WEEKS - 1].workingSets > 0 ? BLOCK_WEEKS - 1 : BLOCK_WEEKS - 2;
  for (let i = heavyStart; i >= 0; i -= 1) {
    if (buckets[i].workingSets >= 16 || buckets[i].weightedLoad >= 18) consecutiveHeavyWeeks += 1;
    else break;
  }

  const avgRecentEnergy = recentEnergyCount > 0 ? roundTo(recentEnergySum / recentEnergyCount, 1) : null;
  const avgRecentReadiness = recentReadinessCount > 0 ? roundTo(recentReadinessSum / recentReadinessCount, 1) : null;
  const recentPainMuscles = Array.from(recentPain);

  const muscles = ALL_MUSCLE_GROUPS.map((m) =>
    evaluateMuscleState(m, buckets, recentPain, recentSore, avgRecentReadiness),
  ).sort((a, b) => {
    if (a.deloadRecommended !== b.deloadRecommended) return a.deloadRecommended ? -1 : 1;
    const aFlag = a.recentPainFlag || a.recentSorenessFlag;
    const bFlag = b.recentPainFlag || b.recentSorenessFlag;
    if (aFlag !== bFlag) return aFlag ? -1 : 1;
    if (b.consecutiveMediumHeavyWeeks !== a.consecutiveMediumHeavyWeeks) {
      return b.consecutiveMediumHeavyWeeks - a.consecutiveMediumHeavyWeeks;
    }
    return b.weeklySets4wAvg !== a.weeklySets4wAvg
      ? b.weeklySets4wAvg - a.weeklySets4wAvg
      : a.labelRu.localeCompare(b.labelRu, 'ru');
  });

  const deloadMuscles = muscles.filter((m) => m.deloadRecommended);
  const triggerByMuscle = deloadMuscles.some((m) => m.consecutiveMediumHeavyWeeks >= 5 || m.recentPainFlag);

  let phase: BlockPhase;
  let deloadRecommended = false;
  let headlineRu: string;
  let rationaleRu: string;
  let deloadPlanRu: string | null = null;

  if (activeWeeksCount < 2) {
    phase = 'building_base';
    headlineRu = 'Пока копится база тренировок';
    rationaleRu = activeWeeksCount === 0
      ? 'За последние 8 недель тренировок не зафиксировано. Записывай сессии, чтобы оценка блока стала точной.'
      : 'Есть данные только за 1 неделю. Этого мало для вывода о накоплении усталости — продолжай в комфортном темпе.';
  } else if (
    consecutiveHeavyWeeks >= 5 ||
    (consecutiveHeavyWeeks >= 4 && (
      (acwr !== null && acwr >= 1.3) ||
      (avgRecentEnergy !== null && avgRecentEnergy <= 2.6) ||
      (avgRecentReadiness !== null && avgRecentReadiness <= 2.6)
    )) ||
    triggerByMuscle
  ) {
    phase = 'deload_recommended';
    deloadRecommended = true;
    const focus = deloadMuscles.length > 0 ? ` (${formatMuscleNamesRu(deloadMuscles.map((m) => m.muscle), 2)})` : '';
    headlineRu = `Пора запланировать разгрузку${focus}`;
    const reasons: string[] = [];
    if (consecutiveHeavyWeeks >= 4) {
      reasons.push(`идёт ${consecutiveHeavyWeeks} ${pluralizeWeeksRu(consecutiveHeavyWeeks)} подряд с плотной нагрузкой`);
    }
    if (deloadMuscles.length > 0) {
      const maxW = Math.max(...deloadMuscles.map((m) => m.consecutiveMediumHeavyWeeks));
      reasons.push(`накоплена усталость в группах: ${formatMuscleNamesRu(deloadMuscles.map((m) => m.muscle), 3)} (${maxW} ${pluralizeWeeksRu(maxW)})`);
    }
    if (acwr !== null && acwr >= 1.3) reasons.push(`индекс нагрузки ACWR вырос до ${acwr}`);
    if (avgRecentEnergy !== null && avgRecentEnergy <= 2.6) reasons.push(`средняя энергия упала до ${avgRecentEnergy}/5`);
    if (avgRecentReadiness !== null && avgRecentReadiness <= 2.6) reasons.push(`готовность тела снизилась до ${avgRecentReadiness}/5`);
    if (recentPainMuscles.length > 0) reasons.push(`отмечен дискомфорт: ${formatMuscleNamesRu(recentPainMuscles, 3)}`);
    rationaleRu = `Вывод по данным: ${reasons.join('; ')}.`;
    deloadPlanRu = 'Снизь рабочий объём на 40–50% на ближайшие 7 дней, сохрани умеренные веса и держи запас RIR 3–4 без отказов.';
  } else if (consecutiveHeavyWeeks >= 4 || (acwr !== null && acwr >= 1.25)) {
    phase = 'high_accumulation';
    headlineRu = 'Нагрузка высокая — держи самочувствие под контролем';
    const parts: string[] = [];
    if (consecutiveHeavyWeeks >= 4) parts.push(`${consecutiveHeavyWeeks} ${pluralizeWeeksRu(consecutiveHeavyWeeks)} подряд в рабочем объёме`);
    if (acwr !== null && acwr >= 1.25) parts.push(`ACWR ${acwr}`);
    rationaleRu = `Сейчас фаза накопления (${parts.join(', ')}). Если энергия просядет или появится боль, на следующей неделе лучше разгрузиться.`;
  } else if (consecutiveHeavyWeeks >= 2) {
    phase = 'working_block';
    headlineRu = 'Идёт стабильный рабочий блок';
    rationaleRu = `Уже ${consecutiveHeavyWeeks} ${pluralizeWeeksRu(consecutiveHeavyWeeks)} подряд с хорошей нагрузкой. Признаков накопленной перегрузки нет, можно плавно двигаться дальше.`;
  } else {
    phase = 'ramp_up';
    headlineRu = 'Спокойный набор рабочего объёма';
    rationaleRu = 'Запас по восстановлению большой. Постепенно добавляй подходы и следи за качеством техники.';
  }

  return {
    phase, phaseLabelRu: BLOCK_PHASE_LABELS_RU[phase], activeWeeksCount, consecutiveHeavyWeeks,
    acuteLoad, chronicLoad, acwr, avgRecentEnergy, avgRecentReadiness, recentPainMuscles,
    deloadRecommended, headlineRu, rationaleRu, deloadPlanRu, weeklyPoints, muscles,
  };
}

function getMuscleStatusFromFatigue(effectiveSets7d: number, fatigueScore: number): MuscleReadinessStatus {
  if (fatigueScore >= 65) return 'overloaded';
  if (fatigueScore >= 35) return 'recovering';
  return effectiveSets7d > 0 || fatigueScore >= 20 ? 'ready' : 'fresh';
}

export function applyFeelingsToMuscleStates(
  muscleStates: Record<MuscleGroup, MuscleAnalysis>,
  workouts: WorkoutSession[],
  dailyCheckIns: DailyCheckIn[],
  now: Date = new Date(),
): Record<MuscleGroup, MuscleAnalysis> {
  const nowMs = now.getTime();
  const cloned = {} as Record<MuscleGroup, MuscleAnalysis>;
  const deltas = createZeroMuscles();
  const notes = Object.fromEntries(ALL_MUSCLE_GROUPS.map((m) => [m, [] as string[]])) as Record<MuscleGroup, string[]>;

  for (const m of ALL_MUSCLE_GROUPS) {
    const src = muscleStates[m];
    cloned[m] = { ...src, stats7d: { ...src.stats7d }, stats14d: { ...src.stats14d }, recentExercises: src.recentExercises.map((ex) => ({ ...ex })) };
  }

  const addDelta = (m: MuscleGroup, amount: number, note: string) => {
    deltas[m] += amount;
    if (!notes[m].includes(note)) notes[m].push(note);
  };

  const recentCheckIns = Array.from(getLatestCheckInsByDate(dailyCheckIns).values())
    .filter((ci) => isCheckInWithinHours(ci, now, 48))
    .sort((a, b) => b.date.localeCompare(a.date));

  if (recentCheckIns.length > 0) {
    const latest = recentCheckIns[0];
    const soreList = new Set<MuscleGroup>(latest.soreMuscles ?? []);
    const soreDelta = 14 + latest.sorenessLevel * 2;
    for (const m of soreList) addDelta(m, soreDelta, `крепатура по чек-ину (${latest.sorenessLevel}/5)`);
    for (const m of ALL_MUSCLE_GROUPS) {
      if (cloned[m].stats7d.effectiveSets <= 0) continue;
      if (latest.sorenessLevel >= 4 && !soreList.has(m)) addDelta(m, 10, `общая крепатура (${latest.sorenessLevel}/5)`);
      if (latest.bodyFeel <= 2) addDelta(m, 8, `сниженное самочувствие (${latest.bodyFeel}/5)`);
    }
  }

  const builtInMap = new Map(BUILT_IN_EXERCISES.map((ex) => [ex.id, ex]));
  const painApplied = new Set<MuscleGroup>();
  const lowReadinessApplied = new Set<MuscleGroup>();

  for (const w of workouts) {
    if (w.deletedAt || !w.feedback) continue;
    const wMs = getWorkoutMs(w);
    if (wMs <= 0 || nowMs - wMs > 72 * HOUR_MS || wMs > nowMs + 12 * HOUR_MS) continue;
    for (const m of w.feedback.painOrTightMuscles ?? []) {
      if (painApplied.has(m)) continue;
      painApplied.add(m);
      addDelta(m, 22, 'отмечена боль или скованность после тренировки');
    }
    if (w.feedback.bodyReadiness <= 2) {
      for (const log of w.exercises) {
        if (!log.sets.some(isWorkingSet)) continue;
        const def = builtInMap.get(log.exerciseId);
        if (!def) continue;
        for (const t of getExerciseTargets(def)) {
          if (lowReadinessApplied.has(t.muscle)) continue;
          lowReadinessApplied.add(t.muscle);
          addDelta(t.muscle, 10, `низкая готовность тела после сессии (${w.feedback.bodyReadiness}/5)`);
        }
      }
    }
  }

  for (const m of ALL_MUSCLE_GROUPS) {
    if (deltas[m] === 0) continue;
    const item = cloned[m];
    item.fatigueScore = Math.round(clamp(item.fatigueScore + deltas[m], 0, 100));
    item.status = getMuscleStatusFromFatigue(item.stats7d.effectiveSets, item.fatigueScore);
    item.statusLabelRu = MUSCLE_STATUS_LABELS_RU[item.status];
    item.color = MUSCLE_STATUS_COLORS[item.status];
    const suffix = `Учтено: ${notes[m].join(', ')}.`;
    item.reasonText = item.reasonText ? `${item.reasonText} ${suffix}` : suffix;
  }

  return cloned;
}
