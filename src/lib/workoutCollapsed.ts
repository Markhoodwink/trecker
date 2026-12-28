import type { ActiveWorkoutDraft, WorkoutExerciseLog } from '../../shared/types';
import type { StorageLike } from './syncClient';

export const WORKOUT_COLLAPSED_STORAGE_KEY = 'trecker_workout_collapsed_v1';

interface StoredCollapsedState {
  draftId: string;
  collapsed: Record<string, boolean>;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Загружает карту свёрнутых карточек упражнений для активной тренировки.
 * Игнорирует битый JSON, данные от другого черновика и устаревшие ID записей.
 */
export function loadCollapsedExercises(
  activeDraft: ActiveWorkoutDraft | null,
  storage?: StorageLike,
): Record<string, boolean> {
  if (!activeDraft) return {};
  const store = storage ?? getDefaultStorage();
  if (!store) return {};

  try {
    const raw = store.getItem(WORKOUT_COLLAPSED_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return {};
    if (typeof parsed.draftId !== 'string' || parsed.draftId !== activeDraft.id) {
      return {};
    }
    if (!isPlainObject(parsed.collapsed)) return {};

    const validIds = new Set(activeDraft.exercises.map((log) => log.id));
    const result: Record<string, boolean> = {};
    for (const [entryId, value] of Object.entries(parsed.collapsed)) {
      if (value === true && validIds.has(entryId)) {
        result[entryId] = true;
      }
    }
    return result;
  } catch {
    return {};
  }
}

/**
 * Сохраняет карту свёрнутых упражнений, привязанную к ID активной тренировки.
 * Если черновик отсутствует или свёрнутых карточек нет — очищает ключ.
 */
export function saveCollapsedExercises(
  draftId: string | null,
  collapsed: Record<string, boolean>,
  storage?: StorageLike,
): void {
  const store = storage ?? getDefaultStorage();
  if (!store) return;

  if (!draftId) {
    clearCollapsedExercises(store);
    return;
  }

  const cleaned: Record<string, boolean> = {};
  for (const [entryId, value] of Object.entries(collapsed)) {
    if (value === true) {
      cleaned[entryId] = true;
    }
  }

  if (Object.keys(cleaned).length === 0) {
    clearCollapsedExercises(store);
    return;
  }

  const payload: StoredCollapsedState = { draftId, collapsed: cleaned };
  try {
    store.setItem(WORKOUT_COLLAPSED_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Хранилище недоступно или переполнено
  }
}

/**
 * Удаляет сохранённое состояние свёрнутых карточек.
 */
export function clearCollapsedExercises(storage?: StorageLike): void {
  const store = storage ?? getDefaultStorage();
  if (!store) return;
  try {
    store.removeItem(WORKOUT_COLLAPSED_STORAGE_KEY);
  } catch {
    // Игнорируем ошибку удаления
  }
}

/**
 * Удаляет из карты свёрнутых состояний ID упражнений, которых больше нет в списке.
 * Возвращает ту же ссылку, если ничего не было удалено.
 */
export function pruneCollapsedExercises(
  collapsed: Record<string, boolean>,
  exercises: WorkoutExerciseLog[],
): Record<string, boolean> {
  const keys = Object.keys(collapsed);
  if (keys.length === 0) return collapsed;

  const validIds = new Set(exercises.map((log) => log.id));
  let changed = false;
  const next: Record<string, boolean> = {};

  for (const key of keys) {
    if (collapsed[key] === true && validIds.has(key)) {
      next[key] = true;
    } else {
      changed = true;
    }
  }

  return changed ? next : collapsed;
}
