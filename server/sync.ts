import {
  ALL_MUSCLE_GROUPS,
  type CustomExercise,
  type DailyCheckIn,
  type FavoriteExercisesState,
  type MuscleGroup,
  type Rating1To5,
  type SleepEntry,
  type SyncPushPayload,
  type SyncPushResponse,
  type TrainingFocusGoal,
  type TreckerDatabaseSnapshot,
  type WorkoutFeedback,
  type WorkoutSession,
  type WorkoutTemplate,
} from '../shared/types.js';

interface LwwEntity {
  id: string;
  updatedAt: string;
  deletedAt?: string;
}

const COLLECTION_LABELS_RU = {
  workouts: 'тренировки',
  customExercises: 'пользовательские упражнения',
  templates: 'шаблоны',
  sleepEntries: 'записи сна',
  dailyCheckIns: 'отметки самочувствия',
} as const;

type CollectionKey = keyof typeof COLLECTION_LABELS_RU;

const VALID_MUSCLE_SET = new Set<string>(ALL_MUSCLE_GROUPS);

function clampRating1To5(val: unknown): Rating1To5 | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    return null;
  }
  const rounded = Math.round(val);
  if (rounded < 1) {
    return 1;
  }
  if (rounded > 5) {
    return 5;
  }
  return rounded as Rating1To5;
}

function sanitizeMuscleList(raw: unknown): MuscleGroup[] | undefined {
  if (!Array.isArray(raw)) {
    return undefined;
  }
  const unique = new Set<MuscleGroup>();
  for (const item of raw) {
    if (typeof item === 'string' && VALID_MUSCLE_SET.has(item)) {
      unique.add(item as MuscleGroup);
    }
  }
  return unique.size > 0 ? Array.from(unique) : undefined;
}

export function sanitizeWorkoutFeedback(
  raw: unknown,
  fallbackSubmittedAt: string,
): WorkoutFeedback | null | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (!isPlainObject(raw)) {
    return null;
  }

  const energyLevel = clampRating1To5(raw.energyLevel);
  const sessionFeel = clampRating1To5(raw.sessionFeel);
  const bodyReadiness = clampRating1To5(raw.bodyReadiness);
  if (energyLevel === null || sessionFeel === null || bodyReadiness === null) {
    return null;
  }

  const painOrTightMuscles = sanitizeMuscleList(raw.painOrTightMuscles);
  const trimmedNote = typeof raw.note === 'string' ? raw.note.trim() : '';
  const submittedAt =
    typeof raw.submittedAt === 'string' && raw.submittedAt.trim().length > 0
      ? raw.submittedAt.trim()
      : fallbackSubmittedAt;

  const result: WorkoutFeedback = {
    energyLevel,
    sessionFeel,
    bodyReadiness,
    submittedAt,
  };
  if (painOrTightMuscles) {
    result.painOrTightMuscles = painOrTightMuscles;
  }
  if (trimmedNote.length > 0) {
    result.note = trimmedNote;
  }
  return result;
}

export function sanitizeWorkout(workout: WorkoutSession): WorkoutSession {
  if (workout.feedback === undefined) {
    return workout;
  }
  const fallbackSubmittedAt =
    typeof workout.finishedAt === 'string' && workout.finishedAt.trim().length > 0
      ? workout.finishedAt
      : workout.updatedAt;
  const sanitized = sanitizeWorkoutFeedback(workout.feedback, fallbackSubmittedAt);
  if (!sanitized) {
    const { feedback: _ignored, ...rest } = workout;
    return rest;
  }
  return {
    ...workout,
    feedback: sanitized,
  };
}

export function sanitizeDailyCheckIn(raw: unknown): DailyCheckIn | null {
  if (!isPlainObject(raw)) {
    return null;
  }
  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    return null;
  }
  if (typeof raw.updatedAt !== 'string' || raw.updatedAt.trim().length === 0) {
    return null;
  }
  if (typeof raw.date !== 'string' || raw.date.trim().length === 0) {
    return null;
  }
  if (
    'deletedAt' in raw &&
    raw.deletedAt !== undefined &&
    typeof raw.deletedAt !== 'string'
  ) {
    return null;
  }

  const energyLevel = clampRating1To5(raw.energyLevel);
  const bodyFeel = clampRating1To5(raw.bodyFeel);
  const sorenessLevel = clampRating1To5(raw.sorenessLevel);
  if (energyLevel === null || bodyFeel === null || sorenessLevel === null) {
    return null;
  }

  const soreMuscles = sanitizeMuscleList(raw.soreMuscles);
  const trimmedNote = typeof raw.note === 'string' ? raw.note.trim() : '';

  const result: DailyCheckIn = {
    id: raw.id.trim(),
    date: raw.date.trim(),
    energyLevel,
    bodyFeel,
    sorenessLevel,
    updatedAt: raw.updatedAt.trim(),
  };
  if (soreMuscles) {
    result.soreMuscles = soreMuscles;
  }
  if (trimmedNote.length > 0) {
    result.note = trimmedNote;
  }
  if (typeof raw.deletedAt === 'string') {
    result.deletedAt = raw.deletedAt;
  }
  return result;
}

export function sanitizeFavorites(raw: unknown): FavoriteExercisesState | null {
  if (!isPlainObject(raw)) {
    return null;
  }
  if (!Array.isArray(raw.ids)) {
    return null;
  }
  if (typeof raw.updatedAt !== 'string' || raw.updatedAt.trim().length === 0) {
    return null;
  }

  const uniqueIds = new Set<string>();
  for (const item of raw.ids) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed.length > 0) {
        uniqueIds.add(trimmed);
      }
    }
  }

  return {
    ids: Array.from(uniqueIds),
    updatedAt: raw.updatedAt.trim(),
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidEntity(value: unknown): value is LwwEntity {
  if (!isPlainObject(value)) {
    return false;
  }
  if (typeof value.id !== 'string' || value.id.trim().length === 0) {
    return false;
  }
  if (typeof value.updatedAt !== 'string' || value.updatedAt.trim().length === 0) {
    return false;
  }
  if (
    'deletedAt' in value &&
    value.deletedAt !== undefined &&
    typeof value.deletedAt !== 'string'
  ) {
    return false;
  }
  return true;
}

function validateCollection(
  raw: unknown,
  key: CollectionKey,
): { ok: true } | { ok: false; error: string } {
  const label = COLLECTION_LABELS_RU[key];

  if (!Array.isArray(raw)) {
    return {
      ok: false,
      error: `Раздел «${label}» должен быть массивом.`,
    };
  }

  for (let index = 0; index < raw.length; index += 1) {
    if (!isValidEntity(raw[index])) {
      return {
        ok: false,
        error: `Элемент №${index + 1} в разделе «${label}» должен быть объектом с непустыми строковыми полями id и updatedAt.`,
      };
    }
  }

  return { ok: true };
}

export function isValidFocusGoal(value: unknown): value is TrainingFocusGoal {
  if (!isPlainObject(value)) {
    return false;
  }
  if (typeof value.target !== 'string' || value.target.trim().length === 0) {
    return false;
  }
  if (typeof value.startedAt !== 'string' || value.startedAt.trim().length === 0) {
    return false;
  }
  if (typeof value.updatedAt !== 'string' || value.updatedAt.trim().length === 0) {
    return false;
  }
  if (
    value.periodWeeks !== null &&
    !(
      typeof value.periodWeeks === 'number' &&
      Number.isFinite(value.periodWeeks) &&
      value.periodWeeks > 0
    )
  ) {
    return false;
  }
  if (
    value.endsAt !== undefined &&
    value.endsAt !== null &&
    typeof value.endsAt !== 'string'
  ) {
    return false;
  }
  if (
    value.weeklySetTarget !== undefined &&
    !(
      typeof value.weeklySetTarget === 'number' &&
      Number.isFinite(value.weeklySetTarget) &&
      value.weeklySetTarget > 0
    )
  ) {
    return false;
  }
  return true;
}

export function isValidSnapshot(raw: unknown): raw is TreckerDatabaseSnapshot {
  if (!isPlainObject(raw)) {
    return false;
  }
  if (typeof raw.version !== 'number' || !Number.isFinite(raw.version) || raw.version < 1) {
    return false;
  }
  if (typeof raw.updatedAt !== 'string' || raw.updatedAt.trim().length === 0) {
    return false;
  }

  const requiredKeys: CollectionKey[] = [
    'workouts',
    'customExercises',
    'templates',
  ];

  for (const key of requiredKeys) {
    if (!validateCollection(raw[key], key).ok) {
      return false;
    }
  }

  if (
    raw.sleepEntries !== undefined &&
    !validateCollection(raw.sleepEntries, 'sleepEntries').ok
  ) {
    return false;
  }

  if (
    raw.dailyCheckIns !== undefined &&
    !validateCollection(raw.dailyCheckIns, 'dailyCheckIns').ok
  ) {
    return false;
  }

  if (raw.favorites !== undefined && sanitizeFavorites(raw.favorites) === null) {
    return false;
  }

  if (raw.focusGoal !== undefined && !isValidFocusGoal(raw.focusGoal)) {
    return false;
  }

  return true;
}

export function validateSyncPayload(
  raw: unknown,
): { ok: true; payload: SyncPushPayload } | { ok: false; error: string } {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      error: 'Тело запроса синхронизации должно быть JSON-объектом.',
    };
  }

  const payload: SyncPushPayload = {};

  if (raw.workouts !== undefined) {
    const check = validateCollection(raw.workouts, 'workouts');
    if (!check.ok) {
      return check;
    }
    const sanitizedWorkouts: WorkoutSession[] = [];
    for (let index = 0; index < (raw.workouts as unknown[]).length; index += 1) {
      const workout = (raw.workouts as WorkoutSession[])[index];
      if (workout.feedback !== undefined) {
        const fallbackSubmittedAt =
          typeof workout.finishedAt === 'string' && workout.finishedAt.trim().length > 0
            ? workout.finishedAt
            : workout.updatedAt;
        const feedback = sanitizeWorkoutFeedback(workout.feedback, fallbackSubmittedAt);
        if (feedback === null) {
          return {
            ok: false,
            error: `Отзыв о тренировке №${index + 1} заполнен некорректно.`,
          };
        }
        sanitizedWorkouts.push({
          ...workout,
          feedback,
        });
      } else {
        sanitizedWorkouts.push(workout);
      }
    }
    payload.workouts = sanitizedWorkouts;
  }

  if (raw.customExercises !== undefined) {
    const check = validateCollection(raw.customExercises, 'customExercises');
    if (!check.ok) {
      return check;
    }
    payload.customExercises = raw.customExercises as CustomExercise[];
  }

  if (raw.templates !== undefined) {
    const check = validateCollection(raw.templates, 'templates');
    if (!check.ok) {
      return check;
    }
    payload.templates = raw.templates as WorkoutTemplate[];
  }

  if (raw.sleepEntries !== undefined) {
    const check = validateCollection(raw.sleepEntries, 'sleepEntries');
    if (!check.ok) {
      return check;
    }
    payload.sleepEntries = raw.sleepEntries as SleepEntry[];
  }

  if (raw.dailyCheckIns !== undefined) {
    const check = validateCollection(raw.dailyCheckIns, 'dailyCheckIns');
    if (!check.ok) {
      return check;
    }
    const sanitizedCheckIns: DailyCheckIn[] = [];
    for (let index = 0; index < (raw.dailyCheckIns as unknown[]).length; index += 1) {
      const sanitized = sanitizeDailyCheckIn((raw.dailyCheckIns as unknown[])[index]);
      if (!sanitized) {
        return {
          ok: false,
          error: `Отметка самочувствия №${index + 1} заполнена некорректно.`,
        };
      }
      sanitizedCheckIns.push(sanitized);
    }
    payload.dailyCheckIns = sanitizedCheckIns;
  }

  if (raw.favorites !== undefined) {
    const sanitizedFavorites = sanitizeFavorites(raw.favorites);
    if (!sanitizedFavorites) {
      return {
        ok: false,
        error: 'Поле избранных упражнений (favorites) заполнено некорректно.',
      };
    }
    payload.favorites = sanitizedFavorites;
  }

  if (raw.focusGoal !== undefined) {
    if (!isValidFocusGoal(raw.focusGoal)) {
      return {
        ok: false,
        error: 'Поле цели периода (focusGoal) заполнено некорректно.',
      };
    }
    payload.focusGoal = raw.focusGoal;
  }

  return { ok: true, payload };
}

function isIncomingStrictlyNewer(existingUpdatedAt: string, incomingUpdatedAt: string): boolean {
  const incomingTs = Date.parse(incomingUpdatedAt);
  if (Number.isNaN(incomingTs)) {
    return false;
  }
  const existingTs = Date.parse(existingUpdatedAt);
  if (Number.isNaN(existingTs)) {
    return true;
  }
  return incomingTs > existingTs;
}

function compareEntitiesDeterministically<T extends { id: string; updatedAt: string }>(
  a: T,
  b: T,
): number {
  const tsA = Date.parse(a.updatedAt);
  const tsB = Date.parse(b.updatedAt);
  const validA = !Number.isNaN(tsA);
  const validB = !Number.isNaN(tsB);

  if (validA && validB && tsA !== tsB) {
    return tsA - tsB;
  }
  if (validA !== validB) {
    return validA ? -1 : 1;
  }
  return a.id.localeCompare(b.id);
}

export function mergeCollectionLww<T extends { id: string; updatedAt: string }>(
  existing: T[],
  incoming: T[],
): { merged: T[]; appliedCount: number } {
  const byId = new Map<string, T>();

  for (const item of existing) {
    const prev = byId.get(item.id);
    if (!prev || isIncomingStrictlyNewer(prev.updatedAt, item.updatedAt)) {
      byId.set(item.id, item);
    }
  }

  let appliedCount = 0;

  for (const item of incoming) {
    const current = byId.get(item.id);
    if (!current) {
      byId.set(item.id, item);
      appliedCount += 1;
      continue;
    }
    if (isIncomingStrictlyNewer(current.updatedAt, item.updatedAt)) {
      byId.set(item.id, item);
      appliedCount += 1;
    }
  }

  const merged = Array.from(byId.values()).sort(compareEntitiesDeterministically);
  return { merged, appliedCount };
}

export function mergeDatabaseWithPayload(
  current: TreckerDatabaseSnapshot,
  payload: SyncPushPayload,
): { next: TreckerDatabaseSnapshot; applied: SyncPushResponse['applied'] } {
  const incomingWorkouts = (payload.workouts ?? []).map(sanitizeWorkout);
  const workoutsRes = mergeCollectionLww(current.workouts, incomingWorkouts);
  const customExercisesRes = mergeCollectionLww(
    current.customExercises,
    payload.customExercises ?? [],
  );
  const templatesRes = mergeCollectionLww(current.templates, payload.templates ?? []);
  const sleepEntriesRes = mergeCollectionLww(
    current.sleepEntries ?? [],
    payload.sleepEntries ?? [],
  );
  const dailyCheckInsRes = mergeCollectionLww(
    current.dailyCheckIns ?? [],
    payload.dailyCheckIns ?? [],
  );

  let mergedFocusGoal = current.focusGoal;
  let focusGoalApplied = 0;

  if (payload.focusGoal) {
    if (
      !current.focusGoal ||
      isIncomingStrictlyNewer(current.focusGoal.updatedAt, payload.focusGoal.updatedAt)
    ) {
      mergedFocusGoal = payload.focusGoal;
      focusGoalApplied = 1;
    }
  }

  let mergedFavorites = current.favorites;
  let favoritesApplied = 0;

  if (payload.favorites) {
    if (
      !current.favorites ||
      isIncomingStrictlyNewer(current.favorites.updatedAt, payload.favorites.updatedAt)
    ) {
      mergedFavorites = payload.favorites;
      favoritesApplied = 1;
    }
  }

  const applied: SyncPushResponse['applied'] = {
    workouts: workoutsRes.appliedCount,
    customExercises: customExercisesRes.appliedCount,
    templates: templatesRes.appliedCount,
    sleepEntries: sleepEntriesRes.appliedCount,
    ...(payload.dailyCheckIns !== undefined
      ? { dailyCheckIns: dailyCheckInsRes.appliedCount }
      : {}),
    ...(payload.favorites !== undefined ? { favorites: favoritesApplied } : {}),
    ...(payload.focusGoal !== undefined ? { focusGoal: focusGoalApplied } : {}),
  };

  const totalApplied =
    applied.workouts +
    applied.customExercises +
    applied.templates +
    applied.sleepEntries +
    dailyCheckInsRes.appliedCount +
    favoritesApplied +
    focusGoalApplied;

  const next: TreckerDatabaseSnapshot = {
    version: current.version >= 1 ? current.version : 1,
    updatedAt: totalApplied > 0 ? new Date().toISOString() : current.updatedAt,
    workouts: workoutsRes.merged,
    customExercises: customExercisesRes.merged,
    templates: templatesRes.merged,
    sleepEntries: sleepEntriesRes.merged,
    dailyCheckIns: dailyCheckInsRes.merged,
    ...(mergedFavorites ? { favorites: mergedFavorites } : {}),
    ...(mergedFocusGoal ? { focusGoal: mergedFocusGoal } : {}),
  };

  return { next, applied };
}
