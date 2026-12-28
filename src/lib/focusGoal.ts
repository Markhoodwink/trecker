import {
  ALL_MUSCLE_GROUPS,
  MUSCLE_LABELS_RU,
  type ExerciseDefinition,
  type FocusTargetId,
  type MuscleAnalysis,
  type MuscleGroup,
  type TrainingFocusGoal,
  type WorkoutSession,
  type WorkoutTemplate,
} from '../../shared/types';

export const DEFAULT_FOCUS_GOAL: TrainingFocusGoal = {
  target: 'maintenance',
  periodWeeks: null,
  startedAt: '2026-01-01T00:00:00.000Z',
  endsAt: null,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export interface FocusPresetMeta {
  id: FocusTargetId;
  labelRu: string;
  shortLabelRu: string;
  defaultWeeklySets: number;
  muscles: MuscleGroup[];
}

export const FOCUS_PRESET_META: FocusPresetMeta[] = [
  {
    id: 'maintenance',
    labelRu: 'Поддержание',
    shortLabelRu: 'Поддержание',
    defaultWeeklySets: 0,
    muscles: [],
  },
  {
    id: 'legs',
    labelRu: 'Ноги',
    shortLabelRu: 'Ноги',
    defaultWeeklySets: 14,
    muscles: ['quads', 'hamstrings', 'glutes', 'calves'],
  },
  {
    id: 'upper_push',
    labelRu: 'Жимовые (грудь, плечи, трицепс)',
    shortLabelRu: 'Жимовые',
    defaultWeeklySets: 14,
    muscles: ['chest', 'shoulders', 'triceps'],
  },
  {
    id: 'upper_pull',
    labelRu: 'Тяговые (спина, задняя дельта, бицепс, предплечья)',
    shortLabelRu: 'Тяговые',
    defaultWeeklySets: 14,
    muscles: ['back', 'rear_delts', 'biceps', 'forearms'],
  },
  {
    id: 'arms',
    labelRu: 'Руки',
    shortLabelRu: 'Руки',
    defaultWeeklySets: 14,
    muscles: ['biceps', 'triceps', 'forearms'],
  },
];

const GROUP_PRESET_MAP = new Map<FocusTargetId, FocusPresetMeta>(
  FOCUS_PRESET_META.map((item) => [item.id, item]),
);

const MUSCLE_GROUP_SET = new Set<string>(ALL_MUSCLE_GROUPS);
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getFocusTargetLabel(target: FocusTargetId): string {
  const preset = GROUP_PRESET_MAP.get(target);
  if (preset) {
    return preset.shortLabelRu;
  }
  if (MUSCLE_GROUP_SET.has(target)) {
    return MUSCLE_LABELS_RU[target as MuscleGroup];
  }
  return 'Поддержание';
}

export function getDefaultWeeklySetTarget(target: FocusTargetId): number {
  const preset = GROUP_PRESET_MAP.get(target);
  if (preset) {
    return preset.defaultWeeklySets;
  }
  if (MUSCLE_GROUP_SET.has(target)) {
    return 12;
  }
  return 0;
}

export function resolveFocusMuscles(
  goal?: TrainingFocusGoal | null,
): MuscleGroup[] {
  if (!goal || goal.target === 'maintenance') {
    return [];
  }
  const preset = GROUP_PRESET_MAP.get(goal.target);
  if (preset) {
    return [...preset.muscles];
  }
  if (MUSCLE_GROUP_SET.has(goal.target)) {
    return [goal.target as MuscleGroup];
  }
  return [];
}

export function isMuscleInFocus(
  muscle: MuscleGroup,
  goal?: TrainingFocusGoal | null,
): boolean {
  return resolveFocusMuscles(goal).includes(muscle);
}

export interface FocusProgress {
  isActive: boolean;
  targetLabelRu: string;
  focusMuscles: MuscleGroup[];
  workingSets7d: number;
  weeklyTarget: number;
  remainingSets: number;
  completionPct: number;
  daysRemaining: number | null;
  isExpired: boolean;
}

export function getFocusProgress(
  goal: TrainingFocusGoal | null | undefined,
  workouts: WorkoutSession[],
  exercises: ExerciseDefinition[],
  now: Date = new Date(),
): FocusProgress {
  const focusMuscles = resolveFocusMuscles(goal);
  if (!goal || focusMuscles.length === 0) {
    return {
      isActive: false,
      targetLabelRu: 'Поддержание',
      focusMuscles: [],
      workingSets7d: 0,
      weeklyTarget: 0,
      remainingSets: 0,
      completionPct: 0,
      daysRemaining: null,
      isExpired: false,
    };
  }

  const focusSet = new Set<MuscleGroup>(focusMuscles);
  const exerciseMap = new Map<string, ExerciseDefinition>();
  for (const ex of exercises) {
    exerciseMap.set(ex.id, ex);
  }

  const nowMs = now.getTime();
  const windowStartMs = nowMs - SEVEN_DAYS_MS;
  let workingSets7d = 0;

  for (const workout of workouts) {
    if (workout.deletedAt) continue;
    const ts = Date.parse(workout.finishedAt || workout.startedAt);
    if (Number.isNaN(ts) || ts < windowStartMs || ts > nowMs + DAY_MS) continue;

    for (const log of workout.exercises) {
      const def = exerciseMap.get(log.exerciseId);
      if (!def) continue;
      const hitsFocus = def.primaryMuscles.some((m) => focusSet.has(m));
      if (!hitsFocus) continue;

      for (const set of log.sets) {
        if (!set.isWarmup && set.completed && set.reps > 0) {
          workingSets7d += 1;
        }
      }
    }
  }

  const defaultTarget = getDefaultWeeklySetTarget(goal.target);
  const weeklyTarget =
    typeof goal.weeklySetTarget === 'number' &&
    Number.isFinite(goal.weeklySetTarget) &&
    goal.weeklySetTarget > 0
      ? Math.round(goal.weeklySetTarget)
      : defaultTarget;

  const remainingSets = Math.max(0, weeklyTarget - workingSets7d);
  const completionPct =
    weeklyTarget > 0
      ? Math.min(100, Math.round((workingSets7d / weeklyTarget) * 100))
      : 0;

  let daysRemaining: number | null = null;
  let endMs: number | null = null;
  if (goal.endsAt) {
    const parsedEnd = Date.parse(goal.endsAt);
    if (!Number.isNaN(parsedEnd)) {
      endMs = parsedEnd;
    }
  } else if (
    typeof goal.periodWeeks === 'number' &&
    Number.isFinite(goal.periodWeeks) &&
    goal.periodWeeks > 0
  ) {
    const parsedStart = Date.parse(goal.startedAt);
    if (!Number.isNaN(parsedStart)) {
      endMs = parsedStart + goal.periodWeeks * SEVEN_DAYS_MS;
    }
  }

  if (endMs !== null) {
    daysRemaining = Math.ceil((endMs - nowMs) / DAY_MS);
  }

  return {
    isActive: true,
    targetLabelRu: getFocusTargetLabel(goal.target),
    focusMuscles,
    workingSets7d,
    weeklyTarget,
    remainingSets,
    completionPct,
    daysRemaining,
    isExpired: daysRemaining !== null && daysRemaining <= 0,
  };
}

export interface FocusAwareAdvice {
  headlineRu: string;
  recommendedMuscles: MuscleGroup[];
  sparedMuscles: MuscleGroup[];
  focusOverloaded: boolean;
}

function pluralizeSetsRu(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} подход`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} подхода`;
  }
  return `${count} подходов`;
}

export function buildFocusAwareAdvice(
  muscles: Record<MuscleGroup, MuscleAnalysis>,
  goal: TrainingFocusGoal | null | undefined,
  workouts: WorkoutSession[],
  exercises: ExerciseDefinition[],
  now: Date = new Date(),
): FocusAwareAdvice {
  const allAnalyses = ALL_MUSCLE_GROUPS.map((m) => muscles[m]);
  const overloadedAll = allAnalyses
    .filter((a) => a.status === 'overloaded')
    .sort((a, b) => b.fatigueScore - a.fatigueScore)
    .map((a) => a.muscle);

  const readyAll = allAnalyses
    .filter((a) => a.status === 'ready' || a.status === 'fresh')
    .sort((a, b) => a.fatigueScore - b.fatigueScore)
    .map((a) => a.muscle);

  const progress = getFocusProgress(goal, workouts, exercises, now);

  if (!progress.isActive) {
    const recommendedMuscles = readyAll.slice(0, 3);
    const sparedMuscles = overloadedAll.slice(0, 3);
    let headlineRu: string;

    if (recommendedMuscles.length === 0) {
      headlineRu =
        'Сейчас большинство мышц восстанавливаются. Подойдёт лёгкая разминка или день отдыха.';
    } else if (sparedMuscles.length > 0) {
      const recNames = recommendedMuscles.map((m) => MUSCLE_LABELS_RU[m]).join(', ');
      const spareNames = sparedMuscles.map((m) => MUSCLE_LABELS_RU[m]).join(', ');
      headlineRu = `Режим поддержания: лучше нагрузить ${recNames.toLowerCase()}, а ${spareNames.toLowerCase()} пока поберечь.`;
    } else {
      const recNames = recommendedMuscles.map((m) => MUSCLE_LABELS_RU[m]).join(', ');
      headlineRu = `Режим поддержания: можно спокойно тренировать ${recNames.toLowerCase()}.`;
    }

    return {
      headlineRu,
      recommendedMuscles,
      sparedMuscles,
      focusOverloaded: false,
    };
  }

  const focusSet = new Set<MuscleGroup>(progress.focusMuscles);
  const focusReady = progress.focusMuscles
    .map((m) => muscles[m])
    .filter((a) => a.status === 'ready' || a.status === 'fresh')
    .sort((a, b) => a.fatigueScore - b.fatigueScore)
    .map((a) => a.muscle);

  const focusOverloadedList = progress.focusMuscles
    .map((m) => muscles[m])
    .filter((a) => a.status === 'overloaded')
    .sort((a, b) => b.fatigueScore - a.fatigueScore)
    .map((a) => a.muscle);

  const nonFocusReady = readyAll.filter((m) => !focusSet.has(m));
  const targetLower = progress.targetLabelRu.toLowerCase();

  // Безопасность важнее плана: если все целевые мышцы перегружены, советуем отдых
  if (focusReady.length === 0 && focusOverloadedList.length > 0) {
    const sparedMuscles = Array.from(
      new Set([...focusOverloadedList, ...overloadedAll]),
    ).slice(0, 4);
    const recommendedMuscles = nonFocusReady.slice(0, 3);
    const altText =
      recommendedMuscles.length > 0
        ? ` Пока переключись на ${recommendedMuscles
            .map((m) => MUSCLE_LABELS_RU[m].toLowerCase())
            .join(', ')}.`
        : ' Лучше сделать день отдыха или лёгкую восстановительную работу.';

    return {
      headlineRu: `Фокус «${progress.targetLabelRu}» сейчас перегружен — дай этим мышцам восстановиться.${altText}`,
      recommendedMuscles,
      sparedMuscles,
      focusOverloaded: true,
    };
  }

  if (focusReady.length > 0) {
    const recommendedMuscles = [...focusReady, ...nonFocusReady].slice(0, 4);
    const sparedMuscles = overloadedAll.filter((m) => !focusSet.has(m)).slice(0, 3);
    const volumeNote =
      progress.remainingSets > 0
        ? `До недельной цели осталось ${pluralizeSetsRu(progress.remainingSets)} (${progress.workingSets7d}/${progress.weeklyTarget}).`
        : `Недельная цель уже закрыта (${progress.workingSets7d}/${progress.weeklyTarget}), можно сделать поддерживающую сессию.`;

    return {
      headlineRu: `Приоритет периода — ${targetLower}. Целевые мышцы готовы к работе. ${volumeNote}`,
      recommendedMuscles,
      sparedMuscles,
      focusOverloaded: false,
    };
  }

  // Целевые мышцы в фазе восстановления (но не перегружены)
  const recommendedMuscles = nonFocusReady.slice(0, 3);
  const sparedMuscles = overloadedAll.slice(0, 3);
  const altNote =
    recommendedMuscles.length > 0
      ? ` Сегодня можно потренировать ${recommendedMuscles
          .map((m) => MUSCLE_LABELS_RU[m].toLowerCase())
          .join(', ')}.`
      : '';

  return {
    headlineRu: `Мышцы акцента «${progress.targetLabelRu}» восстанавливаются (${progress.workingSets7d}/${progress.weeklyTarget} подх. за 7 дн.).${altNote}`,
    recommendedMuscles,
    sparedMuscles,
    focusOverloaded: false,
  };
}

export interface FocusRankedTemplate {
  template: WorkoutTemplate;
  matchesFocus: boolean;
  score: number;
}

export function rankTemplatesWithFocus(
  templates: WorkoutTemplate[],
  exercises: ExerciseDefinition[],
  muscles: Record<MuscleGroup, MuscleAnalysis> | undefined,
  goal: TrainingFocusGoal | null | undefined,
): FocusRankedTemplate[] {
  const focusMuscles = resolveFocusMuscles(goal);
  if (focusMuscles.length === 0) {
    return templates.map((template) => ({
      template,
      matchesFocus: false,
      score: 0,
    }));
  }

  const focusSet = new Set<MuscleGroup>(focusMuscles);
  const exerciseMap = new Map<string, ExerciseDefinition>();
  for (const ex of exercises) {
    exerciseMap.set(ex.id, ex);
  }

  return templates
    .map((template, index) => {
      const primarySet = new Set<MuscleGroup>();
      for (const item of template.items) {
        const def = exerciseMap.get(item.exerciseId);
        if (!def) continue;
        for (const m of def.primaryMuscles) {
          primarySet.add(m);
        }
      }

      let score = 0;
      let readyFocusHits = 0;

      for (const muscle of primarySet) {
        if (!focusSet.has(muscle)) continue;
        const status = muscles?.[muscle]?.status ?? 'fresh';
        if (status === 'ready' || status === 'fresh') {
          score += 10;
          readyFocusHits += 1;
        } else if (status === 'recovering') {
          score += 2;
        } else {
          score -= 5;
        }
      }

      return {
        template,
        matchesFocus: readyFocusHits > 0,
        score,
        index,
      };
    })
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index))
    .map(({ template, matchesFocus, score }) => ({
      template,
      matchesFocus,
      score,
    }));
}
