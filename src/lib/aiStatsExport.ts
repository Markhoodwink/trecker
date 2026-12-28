import {
  ALL_MUSCLE_GROUPS,
  MUSCLE_LABELS_RU,
  type DailyCheckIn,
  type ExerciseDefinition,
  type ExerciseInputMode,
  type MuscleAnalysis,
  type MuscleGroup,
  type PeriodizationAnalysis,
  type TrainingFocusGoal,
  type WorkoutIntensity,
  type WorkoutSession,
  type WorkoutSet,
} from '../../shared/types';
import { calculateE1RmKg } from './analytics';
import { getFocusTargetLabel } from './focusGoal';
import { formatDateRu, formatSetBriefRu, formatTonnageKg, formatWeightKg, getTodayDateKey } from './format';
import { classifyWorkoutIntensity, toLocalDateKey } from './periodization';

export type AiExportPeriodPreset = '7d' | '14d' | '30d' | '90d' | 'all' | 'custom';
export type AiExportFormat = 'markdown' | 'json';

export interface AiExportRange {
  fromDateKey: string | null;
  toDateKey: string | null;
  labelRu: string;
}

export interface AiExportMuscleSummary {
  muscle: MuscleGroup;
  labelRu: string;
  workingSets: number;
  effectiveSets: number;
  tonnageKg: number;
  avgRir: number | null;
  currentStatusRu: string;
  currentFatigueScore: number;
}

export interface AiExportExerciseSummary {
  exerciseId: string;
  name: string;
  inputMode: ExerciseInputMode;
  sessionsCount: number;
  workingSets: number;
  tonnageKg: number;
  firstTopSetLabel: string;
  latestTopSetLabel: string;
  bestWeightKg: number | null;
  bestReps: number;
  bestE1RmKg: number | null;
  firstE1RmKg: number | null;
  latestE1RmKg: number | null;
}

export interface AiExportWorkoutItem {
  date: string;
  title: string;
  intensity: WorkoutIntensity;
  intensityLabelRu: string;
  workingSets: number;
  tonnageKg: number;
  notes?: string;
  feedback?: {
    energyLevel: number;
    sessionFeel: number;
    bodyReadiness: number;
    painOrTightMuscles: string[];
    note?: string;
  };
  exercises: Array<{
    name: string;
    workingSets: string[];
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
  generatedAt: string;
  period: AiExportRange;
  summary: {
    workoutsCount: number;
    workingSets: number;
    tonnageKg: number;
    lightCount: number;
    mediumCount: number;
    heavyCount: number;
    avgRir: number | null;
    nearFailureSets: number;
    checkInsCount: number;
  };
  focusGoal: {
    targetLabelRu: string;
    periodWeeks: number | null;
    weeklySetTarget: number | null;
  } | null;
  periodization: {
    phaseLabelRu: string;
    activeWeeksCount: number;
    consecutiveHeavyWeeks: number;
    acwr: number | null;
    headlineRu: string;
    rationaleRu: string;
    deloadRecommended: boolean;
  };
  muscles: AiExportMuscleSummary[];
  exercises: AiExportExerciseSummary[];
  checkIns: AiExportCheckInItem[];
  workouts: AiExportWorkoutItem[];
}

function isCompletedWorkingSet(set: WorkoutSet): boolean {
  return !set.isWarmup && set.completed && set.reps > 0;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function getWorkoutDateKey(workout: WorkoutSession): string | null {
  const parsed = Date.parse(workout.finishedAt || workout.startedAt);
  if (Number.isNaN(parsed)) return null;
  return toLocalDateKey(new Date(parsed));
}

function shiftDateKey(base: Date, daysDelta: number): string {
  const shifted = new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysDelta);
  return getTodayDateKey(shifted);
}

function isDateKeyInRange(dateKey: string, range: AiExportRange): boolean {
  if (range.fromDateKey && dateKey < range.fromDateKey) return false;
  if (range.toDateKey && dateKey > range.toDateKey) return false;
  return true;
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
      if (from && to) {
        return { fromDateKey: from, toDateKey: to, labelRu: `${formatDateRu(from)} — ${formatDateRu(to)}` };
      }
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

  const activeWorkouts = workouts.filter((w) => !w.deletedAt);
  const filteredWorkouts = activeWorkouts
    .map((workout) => ({ workout, dateKey: getWorkoutDateKey(workout) }))
    .filter((item): item is { workout: WorkoutSession; dateKey: string } => item.dateKey !== null && isDateKeyInRange(item.dateKey, range))
    .sort((a, b) => Date.parse(a.workout.finishedAt || a.workout.startedAt) - Date.parse(b.workout.finishedAt || b.workout.startedAt));

  const latestCheckInByDate = new Map<string, DailyCheckIn>();
  for (const ci of dailyCheckIns) {
    if (ci.deletedAt || !isDateKeyInRange(ci.date, range)) continue;
    const prev = latestCheckInByDate.get(ci.date);
    if (!prev || ci.updatedAt.localeCompare(prev.updatedAt) >= 0) latestCheckInByDate.set(ci.date, ci);
  }
  const filteredCheckIns = Array.from(latestCheckInByDate.values()).sort((a, b) => a.date.localeCompare(b.date));

  const muscleAcc = new Map<MuscleGroup, { workingSets: number; effectiveSets: number; tonnageKg: number; rirSum: number; rirCount: number }>();
  for (const m of ALL_MUSCLE_GROUPS) muscleAcc.set(m, { workingSets: 0, effectiveSets: 0, tonnageKg: 0, rirSum: 0, rirCount: 0 });

  interface ExAcc {
    def: ExerciseDefinition;
    sessionsCount: number;
    workingSets: number;
    tonnageKg: number;
    firstTopSet: WorkoutSet;
    latestTopSet: WorkoutSet;
    bestWeightKg: number | null;
    bestReps: number;
    bestE1RmKg: number | null;
    firstE1RmKg: number | null;
    latestE1RmKg: number | null;
  }
  const exAcc = new Map<string, ExAcc>();

  let totalSets = 0;
  let totalTonnage = 0;
  let rirSum = 0;
  let rirCount = 0;
  let nearFailureSets = 0;
  let lightCount = 0;
  let mediumCount = 0;
  let heavyCount = 0;

  const workoutItems: AiExportWorkoutItem[] = [];

  for (const { workout, dateKey } of filteredWorkouts) {
    const cls = classifyWorkoutIntensity(workout, allExercises, activeWorkouts);
    if (cls.intensity === 'light') lightCount += 1;
    else if (cls.intensity === 'medium') mediumCount += 1;
    else heavyCount += 1;

    let wSets = 0;
    let wTonnage = 0;
    const exerciseLogs: AiExportWorkoutItem['exercises'] = [];

    for (const log of workout.exercises) {
      const def = exerciseMap.get(log.exerciseId);
      const inputMode: ExerciseInputMode = def?.inputMode ?? 'weighted';
      const working = log.sets.filter(isCompletedWorkingSet);
      if (working.length === 0) continue;

      exerciseLogs.push({
        name: def?.name ?? 'Упражнение',
        workingSets: working.map((s) => formatSetBriefRu(s, inputMode)),
      });

      const sessionTopSet = pickTopSet(working, inputMode);
      const sessionTopE1Rm = inputMode === 'weighted' ? calculateE1RmKg(sessionTopSet.weightKg, sessionTopSet.reps) : null;

      let sessionTonnage = 0;
      for (const s of working) {
        wSets += 1;
        totalSets += 1;
        rirSum += s.rir;
        rirCount += 1;
        if (s.rir <= 1) nearFailureSets += 1;
        const loadW = inputMode === 'assisted' ? 0 : Math.max(0, s.weightKg);
        const setTon = loadW * s.reps;
        wTonnage += setTon;
        totalTonnage += setTon;
        sessionTonnage += setTon;
      }

      if (def) {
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
        if (!prev) {
          exAcc.set(def.id, {
            def,
            sessionsCount: 1,
            workingSets: working.length,
            tonnageKg: sessionTonnage,
            firstTopSet: sessionTopSet,
            latestTopSet: sessionTopSet,
            bestWeightKg: bestWeight,
            bestReps,
            bestE1RmKg: bestE1Rm,
            firstE1RmKg: sessionTopE1Rm,
            latestE1RmKg: sessionTopE1Rm,
          });
        } else {
          prev.sessionsCount += 1;
          prev.workingSets += working.length;
          prev.tonnageKg += sessionTonnage;
          prev.latestTopSet = sessionTopSet;
          prev.bestWeightKg = bestWeight;
          prev.bestReps = bestReps;
          prev.bestE1RmKg = bestE1Rm;
          prev.latestE1RmKg = sessionTopE1Rm;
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
          for (const s of working) {
            acc.rirSum += s.rir;
            acc.rirCount += 1;
          }
        }
      }
    }

    if (wSets === 0) continue;

    workoutItems.push({
      date: dateKey,
      title: workout.title,
      intensity: cls.intensity,
      intensityLabelRu: cls.labelRu,
      workingSets: wSets,
      tonnageKg: Math.round(wTonnage),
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

  const muscleSummaries: AiExportMuscleSummary[] = ALL_MUSCLE_GROUPS.map((m) => {
    const acc = muscleAcc.get(m)!;
    const state = muscles[m];
    return {
      muscle: m,
      labelRu: MUSCLE_LABELS_RU[m],
      workingSets: acc.workingSets,
      effectiveSets: roundTo(acc.effectiveSets, 1),
      tonnageKg: Math.round(acc.tonnageKg),
      avgRir: acc.rirCount > 0 ? roundTo(acc.rirSum / acc.rirCount, 1) : null,
      currentStatusRu: state.statusLabelRu,
      currentFatigueScore: state.fatigueScore,
    };
  }).sort((a, b) => b.effectiveSets - a.effectiveSets || a.labelRu.localeCompare(b.labelRu, 'ru'));

  const exerciseSummaries: AiExportExerciseSummary[] = Array.from(exAcc.values())
    .map((item) => ({
      exerciseId: item.def.id,
      name: item.def.name,
      inputMode: item.def.inputMode,
      sessionsCount: item.sessionsCount,
      workingSets: item.workingSets,
      tonnageKg: Math.round(item.tonnageKg),
      firstTopSetLabel: formatSetBriefRu(item.firstTopSet, item.def.inputMode),
      latestTopSetLabel: formatSetBriefRu(item.latestTopSet, item.def.inputMode),
      bestWeightKg: item.bestWeightKg,
      bestReps: item.bestReps,
      bestE1RmKg: item.bestE1RmKg,
      firstE1RmKg: item.firstE1RmKg,
      latestE1RmKg: item.latestE1RmKg,
    }))
    .sort((a, b) => b.sessionsCount - a.sessionsCount || b.workingSets - a.workingSets);

  const checkInItems: AiExportCheckInItem[] = filteredCheckIns.map((ci) => ({
    date: ci.date,
    energyLevel: ci.energyLevel,
    bodyFeel: ci.bodyFeel,
    sorenessLevel: ci.sorenessLevel,
    soreMuscles: (ci.soreMuscles ?? []).map((m) => MUSCLE_LABELS_RU[m]),
    ...(ci.note ? { note: ci.note } : {}),
  }));

  return {
    generatedAt: now.toISOString(),
    period: range,
    summary: {
      workoutsCount: workoutItems.length,
      workingSets: totalSets,
      tonnageKg: Math.round(totalTonnage),
      lightCount,
      mediumCount,
      heavyCount,
      avgRir: rirCount > 0 ? roundTo(rirSum / rirCount, 1) : null,
      nearFailureSets,
      checkInsCount: checkInItems.length,
    },
    focusGoal: focusGoal
      ? {
          targetLabelRu: getFocusTargetLabel(focusGoal.target),
          periodWeeks: focusGoal.periodWeeks,
          weeklySetTarget: focusGoal.weeklySetTarget ?? null,
        }
      : null,
    periodization: {
      phaseLabelRu: periodization.phaseLabelRu,
      activeWeeksCount: periodization.activeWeeksCount,
      consecutiveHeavyWeeks: periodization.consecutiveHeavyWeeks,
      acwr: periodization.acwr,
      headlineRu: periodization.headlineRu,
      rationaleRu: periodization.rationaleRu,
      deloadRecommended: periodization.deloadRecommended,
    },
    muscles: muscleSummaries,
    exercises: exerciseSummaries,
    checkIns: checkInItems,
    workouts: workoutItems,
  };
}

export function formatAiStatsMarkdown(payload: AiStatsExportPayload): string {
  const lines: string[] = [
    `# Отчёт по тренировкам (${payload.period.labelRu})`,
    `Сформировано: ${formatDateRu(payload.generatedAt)}`,
    '',
    '## Сводка периода',
    `- Тренировок: ${payload.summary.workoutsCount} (лёгкие: ${payload.summary.lightCount}, средние: ${payload.summary.mediumCount}, тяжёлые: ${payload.summary.heavyCount})`,
    `- Рабочих подходов (без разминки): ${payload.summary.workingSets}`,
    `- Рабочий тоннаж: ${formatTonnageKg(payload.summary.tonnageKg)}`,
    `- Средний RIR: ${payload.summary.avgRir !== null ? payload.summary.avgRir.toFixed(1) : '—'} · близко к отказу (RIR ≤ 1): ${payload.summary.nearFailureSets}`,
    `- Отметок самочувствия: ${payload.summary.checkInsCount}`,
  ];

  if (payload.focusGoal) {
    const goalDetails = payload.focusGoal.weeklySetTarget
      ? ` (цель: ${payload.focusGoal.weeklySetTarget} подх./нед.)`
      : '';
    lines.push(`- Акцент периода: ${payload.focusGoal.targetLabelRu}${goalDetails}`);
  }

  lines.push(
    '',
    '## Периодизация (последние 8 недель)',
    `- Фаза: ${payload.periodization.phaseLabelRu}`,
    `- Активных недель: ${payload.periodization.activeWeeksCount} · подряд средних/тяжёлых: ${payload.periodization.consecutiveHeavyWeeks}`,
    `- Индекс нагрузки (ACWR): ${payload.periodization.acwr !== null ? payload.periodization.acwr.toFixed(2) : '—'}`,
    `- Вывод: ${payload.periodization.headlineRu}. ${payload.periodization.rationaleRu}`,
  );

  lines.push('', '## Объём и состояние по мышцам');
  const activeMuscles = payload.muscles.filter((m) => m.effectiveSets > 0 || m.currentFatigueScore > 0);
  if (activeMuscles.length === 0) {
    lines.push('- За выбранный период рабочих подходов не зафиксировано.');
  } else {
    for (const m of activeMuscles) {
      const rir = m.avgRir !== null ? `, ср. RIR ${m.avgRir.toFixed(1)}` : '';
      lines.push(`- ${m.labelRu}: ${m.workingSets} осн. / ${m.effectiveSets} эфф. подх., ${formatTonnageKg(m.tonnageKg)}${rir} · сейчас: ${m.currentStatusRu} (усталость ${m.currentFatigueScore}/100)`);
    }
  }

  lines.push('', '## Прогресс по упражнениям');
  if (payload.exercises.length === 0) {
    lines.push('- Нет выполненных упражнений за период.');
  } else {
    for (const ex of payload.exercises) {
      const e1rm = ex.bestE1RmKg !== null ? `, лучший 1ПМ: ${formatWeightKg(ex.bestE1RmKg)} кг` : '';
      lines.push(`- ${ex.name} (${ex.sessionsCount} трен., ${ex.workingSets} подх., ${formatTonnageKg(ex.tonnageKg)}): старт «${ex.firstTopSetLabel}» → крайний «${ex.latestTopSetLabel}»${e1rm}`);
    }
  }

  if (payload.checkIns.length > 0) {
    lines.push('', '## Самочувствие по дням');
    for (const ci of payload.checkIns) {
      const sore = ci.soreMuscles.length > 0 ? ` · забитость: ${ci.soreMuscles.join(', ')}` : '';
      const note = ci.note ? ` · «${ci.note}»` : '';
      lines.push(`- ${ci.date}: силы ${ci.energyLevel}/5, тело ${ci.bodyFeel}/5, забитость ${ci.sorenessLevel}/5${sore}${note}`);
    }
  }

  lines.push('', '## Журнал тренировок');
  if (payload.workouts.length === 0) {
    lines.push('- Тренировок за выбранный период нет.');
  } else {
    for (const w of payload.workouts) {
      lines.push(`### ${w.date} — ${w.title} (${w.intensityLabelRu}, ${w.workingSets} подх., ${formatTonnageKg(w.tonnageKg)})`);
      for (const ex of w.exercises) {
        lines.push(`- ${ex.name}: ${ex.workingSets.join(' | ')}`);
      }
      if (w.feedback) {
        const tight = w.feedback.painOrTightMuscles.length > 0 ? ` · тянет/боль: ${w.feedback.painOrTightMuscles.join(', ')}` : '';
        const fbNote = w.feedback.note ? ` · «${w.feedback.note}»` : '';
        lines.push(`- Ощущения: энергия ${w.feedback.energyLevel}/5, сессия ${w.feedback.sessionFeel}/5, тело ${w.feedback.bodyReadiness}/5${tight}${fbNote}`);
      }
      if (w.notes) lines.push(`- Заметка: ${w.notes}`);
    }
  }

  lines.push(
    '',
    '---',
    'Задача для анализа: оцени динамику рабочих весов, распределение объёма по группам мышц, баланс нагрузки и восстановления, а также дай 3–5 конкретных практических рекомендаций на ближайшие 2 недели.',
  );

  return lines.join('\n');
}

export function formatAiStatsJson(payload: AiStatsExportPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function buildExportFilename(range: AiExportRange, format: AiExportFormat): string {
  const ext = format === 'markdown' ? 'md' : 'json';
  const suffix = range.fromDateKey && range.toDateKey
    ? `${range.fromDateKey}_${range.toDateKey}`
    : range.fromDateKey
      ? `from-${range.fromDateKey}`
      : range.toDateKey
        ? `to-${range.toDateKey}`
        : 'all';
  return `trecker-stats-${suffix}.${ext}`;
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Используем запасной вариант
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}
