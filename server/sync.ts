import type {
  CustomExercise,
  SleepEntry,
  SyncPushPayload,
  SyncPushResponse,
  TrainingFocusGoal,
  TreckerDatabaseSnapshot,
  WorkoutSession,
  WorkoutTemplate,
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
} as const;

type CollectionKey = keyof typeof COLLECTION_LABELS_RU;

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

  const keys: CollectionKey[] = [
    'workouts',
    'customExercises',
    'templates',
    'sleepEntries',
  ];

  for (const key of keys) {
    if (!validateCollection(raw[key], key).ok) {
      return false;
    }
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
    payload.workouts = raw.workouts as WorkoutSession[];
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
  const workoutsRes = mergeCollectionLww(current.workouts, payload.workouts ?? []);
  const customExercisesRes = mergeCollectionLww(
    current.customExercises,
    payload.customExercises ?? [],
  );
  const templatesRes = mergeCollectionLww(current.templates, payload.templates ?? []);
  const sleepEntriesRes = mergeCollectionLww(
    current.sleepEntries,
    payload.sleepEntries ?? [],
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

  const applied: SyncPushResponse['applied'] = {
    workouts: workoutsRes.appliedCount,
    customExercises: customExercisesRes.appliedCount,
    templates: templatesRes.appliedCount,
    sleepEntries: sleepEntriesRes.appliedCount,
    ...(payload.focusGoal ? { focusGoal: focusGoalApplied } : {}),
  };

  const totalApplied =
    applied.workouts +
    applied.customExercises +
    applied.templates +
    applied.sleepEntries +
    focusGoalApplied;

  const next: TreckerDatabaseSnapshot = {
    version: current.version >= 1 ? current.version : 1,
    updatedAt: totalApplied > 0 ? new Date().toISOString() : current.updatedAt,
    workouts: workoutsRes.merged,
    customExercises: customExercisesRes.merged,
    templates: templatesRes.merged,
    sleepEntries: sleepEntriesRes.merged,
    ...(mergedFocusGoal ? { focusGoal: mergedFocusGoal } : {}),
  };

  return { next, applied };
}
