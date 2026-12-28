import {
  SYNC_CODE_HEADER,
  type ActiveWorkoutDraft,
  type CustomExercise,
  type DailyCheckIn,
  type FavoriteExercisesState,
  type PendingMutations,
  type ProfileCheckResponse,
  type SleepEntry,
  type SyncPushResponse,
  type SyncSettings,
  type TrainingFocusGoal,
  type TreckerDatabaseSnapshot,
  type WorkoutSession,
  type WorkoutTemplate,
} from '../../shared/types';
import {
  countPendingMutations,
  createEmptyPendingMutations,
  createInitialSnapshot,
  generateSyncCode,
  isNetworkError,
  isValidSyncCode,
  mergeSnapshots,
  normalizeSyncCode,
  parseValidFavorites,
  pruneSentMutations,
  snapshotSentMutations,
} from './syncMerge';

export {
  countPendingMutations,
  createEmptyPendingMutations,
  createInitialSnapshot,
  generateSyncCode,
  isValidSyncCode,
  mergeSnapshots,
  normalizeSyncCode,
};

export const SNAPSHOT_STORAGE_KEY = 'trecker.snapshot.v1';
export const PENDING_STORAGE_KEY = 'trecker.pending.v1';
export const SETTINGS_STORAGE_KEY = 'trecker.settings.v1';
export const DRAFT_STORAGE_KEY = 'trecker.draft.v1';
export const LAST_SYNCED_STORAGE_KEY = 'trecker.lastSyncedAt.v1';
export const SYNC_CODE_STORAGE_KEY = 'trecker_sync_code_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

type EntityMap = {
  workouts: WorkoutSession;
  customExercises: CustomExercise;
  templates: WorkoutTemplate;
  sleepEntries: SleepEntry;
  dailyCheckIns: DailyCheckIn;
};

export type SyncEntityType = keyof EntityMap;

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

function readJson<T>(key: string, storage?: StorageLike): T | null {
  const store = storage ?? getDefaultStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown, storage?: StorageLike): void {
  const store = storage ?? getDefaultStorage();
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Хранилище недоступно или переполнено
  }
}

function removeKey(key: string, storage?: StorageLike): void {
  const store = storage ?? getDefaultStorage();
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    // Игнорируем ошибку удаления
  }
}

export function loadSyncCode(storage?: StorageLike): string {
  const store = storage ?? getDefaultStorage();
  if (store) {
    try {
      const existing = store.getItem(SYNC_CODE_STORAGE_KEY);
      if (existing && isValidSyncCode(existing)) {
        return normalizeSyncCode(existing);
      }
    } catch {
      // Переходим к генерации кода
    }
  }
  const generated = generateSyncCode();
  saveSyncCode(generated, storage);
  return generated;
}

export function saveSyncCode(code: string, storage?: StorageLike): void {
  const normalized = normalizeSyncCode(code);
  if (!isValidSyncCode(normalized)) return;
  const store = storage ?? getDefaultStorage();
  if (!store) return;
  try {
    store.setItem(SYNC_CODE_STORAGE_KEY, normalized);
  } catch {
    // Игнорируем ошибку сохранения
  }
}

export function loadLocalSnapshot(storage?: StorageLike): TreckerDatabaseSnapshot {
  const stored = readJson<TreckerDatabaseSnapshot>(SNAPSHOT_STORAGE_KEY, storage);
  if (!stored || !Array.isArray(stored.workouts)) {
    return createInitialSnapshot();
  }
  const favorites = parseValidFavorites(stored.favorites);
  return {
    version: typeof stored.version === 'number' ? stored.version : 1,
    updatedAt: stored.updatedAt || '2026-01-01T00:00:00.000Z',
    workouts: stored.workouts,
    customExercises: Array.isArray(stored.customExercises) ? stored.customExercises : [],
    templates:
      Array.isArray(stored.templates) && stored.templates.length > 0
        ? stored.templates
        : createInitialSnapshot().templates,
    sleepEntries: Array.isArray(stored.sleepEntries) ? stored.sleepEntries : [],
    dailyCheckIns: Array.isArray(stored.dailyCheckIns) ? stored.dailyCheckIns : [],
    ...(favorites ? { favorites } : {}),
    ...(stored.focusGoal && typeof stored.focusGoal.target === 'string'
      ? { focusGoal: stored.focusGoal }
      : {}),
  };
}

export function saveLocalSnapshot(
  snapshot: TreckerDatabaseSnapshot,
  storage?: StorageLike,
): void {
  writeJson(SNAPSHOT_STORAGE_KEY, snapshot, storage);
}

export function loadPendingMutations(storage?: StorageLike): PendingMutations {
  const stored = readJson<Partial<PendingMutations>>(PENDING_STORAGE_KEY, storage);
  if (!stored) return createEmptyPendingMutations();
  const favorites = parseValidFavorites(stored.favorites);
  return {
    workouts: Array.isArray(stored.workouts) ? stored.workouts : [],
    customExercises: Array.isArray(stored.customExercises) ? stored.customExercises : [],
    templates: Array.isArray(stored.templates) ? stored.templates : [],
    sleepEntries: Array.isArray(stored.sleepEntries) ? stored.sleepEntries : [],
    dailyCheckIns: Array.isArray(stored.dailyCheckIns) ? stored.dailyCheckIns : [],
    ...(favorites ? { favorites } : {}),
    ...(stored.focusGoal && typeof stored.focusGoal.target === 'string'
      ? { focusGoal: stored.focusGoal }
      : {}),
  };
}

export function savePendingMutations(
  pending: PendingMutations,
  storage?: StorageLike,
): void {
  writeJson(PENDING_STORAGE_KEY, pending, storage);
}

export function enqueueMutation<K extends SyncEntityType>(
  entityType: K,
  entity: EntityMap[K],
  storage?: StorageLike,
): PendingMutations {
  const pending = loadPendingMutations(storage);
  const currentList = (pending[entityType] ?? []) as Array<EntityMap[K]>;
  const existingIdx = currentList.findIndex((item) => item.id === entity.id);
  const nextList = [...currentList];
  if (existingIdx >= 0) nextList[existingIdx] = entity;
  else nextList.push(entity);
  const updated: PendingMutations = { ...pending, [entityType]: nextList };
  savePendingMutations(updated, storage);
  return updated;
}

export function enqueueFocusGoal(
  focusGoal: TrainingFocusGoal,
  storage?: StorageLike,
): PendingMutations {
  const updated: PendingMutations = { ...loadPendingMutations(storage), focusGoal };
  savePendingMutations(updated, storage);
  return updated;
}

export function enqueueFavorites(
  favorites: FavoriteExercisesState,
  storage?: StorageLike,
): PendingMutations {
  const updated: PendingMutations = { ...loadPendingMutations(storage), favorites };
  savePendingMutations(updated, storage);
  return updated;
}

export function resolveDefaultApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (cap?.isNativePlatform?.()) return 'https://trecker.mark-kun.ru';
    if (window.location?.origin?.startsWith('http')) return window.location.origin;
  }
  return 'http://localhost:3010';
}

export function loadSyncSettings(storage?: StorageLike): SyncSettings {
  const stored = readJson<Partial<SyncSettings>>(SETTINGS_STORAGE_KEY, storage);
  return {
    apiBaseUrl:
      typeof stored?.apiBaseUrl === 'string' && stored.apiBaseUrl.trim()
        ? stored.apiBaseUrl.trim()
        : resolveDefaultApiBaseUrl(),
    apiKey: typeof stored?.apiKey === 'string' ? stored.apiKey : '',
  };
}

export function saveSyncSettings(settings: SyncSettings, storage?: StorageLike): void {
  writeJson(
    SETTINGS_STORAGE_KEY,
    { apiBaseUrl: settings.apiBaseUrl.trim(), apiKey: settings.apiKey },
    storage,
  );
}

export function loadActiveDraft(storage?: StorageLike): ActiveWorkoutDraft | null {
  return readJson<ActiveWorkoutDraft>(DRAFT_STORAGE_KEY, storage);
}

export function saveActiveDraft(
  draft: ActiveWorkoutDraft | null,
  storage?: StorageLike,
): void {
  if (draft === null) removeKey(DRAFT_STORAGE_KEY, storage);
  else writeJson(DRAFT_STORAGE_KEY, draft, storage);
}

export function loadLastSyncedAt(storage?: StorageLike): string | null {
  const store = storage ?? getDefaultStorage();
  if (!store) return null;
  try {
    return store.getItem(LAST_SYNCED_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLastSyncedAt(isoTimestamp: string, storage?: StorageLike): void {
  const store = storage ?? getDefaultStorage();
  if (!store) return;
  try {
    store.setItem(LAST_SYNCED_STORAGE_KEY, isoTimestamp);
  } catch {
    // Игнорируем ошибку сохранения
  }
}

export function buildEffectiveApiUrl(settings: SyncSettings, path: string): string {
  const base = (settings.apiBaseUrl.trim() || resolveDefaultApiBaseUrl()).replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export interface SyncWithServerOptions {
  fetchImpl?: typeof fetch;
  storage?: StorageLike;
  settings?: SyncSettings;
  syncCode?: string;
}

export interface SyncWithServerResult {
  ok: boolean;
  snapshot: TreckerDatabaseSnapshot;
  pendingCount: number;
  lastSyncedAt: string | null;
  error: string | null;
  offline: boolean;
}

function buildAuthHeaders(settings: SyncSettings, syncCode: string): Record<string, string> {
  const headers: Record<string, string> = {};
  if (settings.apiKey.trim()) headers['X-API-Key'] = settings.apiKey.trim();
  if (isValidSyncCode(syncCode)) headers[SYNC_CODE_HEADER] = syncCode;
  return headers;
}

export async function syncWithServer(
  options: SyncWithServerOptions = {},
): Promise<SyncWithServerResult> {
  const storage = options.storage;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const settings = options.settings ?? loadSyncSettings(storage);
  const syncCode = options.syncCode ? normalizeSyncCode(options.syncCode) : loadSyncCode(storage);
  const localSnapshot = loadLocalSnapshot(storage);
  const pending = loadPendingMutations(storage);
  const pendingCountBefore = countPendingMutations(pending);

  if (typeof fetchFn !== 'function') {
    return {
      ok: false,
      snapshot: localSnapshot,
      pendingCount: pendingCountBefore,
      lastSyncedAt: loadLastSyncedAt(storage),
      error: 'Сетевые запросы недоступны в текущем окружении.',
      offline: true,
    };
  }

  const headers = buildAuthHeaders(settings, syncCode);

  try {
    if (pendingCountBefore > 0) {
      const sent = snapshotSentMutations(pending);
      const response = await fetchFn(buildEffectiveApiUrl(settings, '/api/sync/push'), {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(pending),
      });

      if (!response.ok) {
        return {
          ok: false,
          snapshot: localSnapshot,
          pendingCount: pendingCountBefore,
          lastSyncedAt: loadLastSyncedAt(storage),
          error:
            response.status === 401
              ? 'Неверный API-ключ сервера.'
              : `Ошибка синхронизации (код ${response.status}).`,
          offline: false,
        };
      }

      const payload = (await response.json()) as SyncPushResponse;
      // Удаляем из очереди только точно отправленные версии, сохраняя правки, сделанные во время запроса
      const remainingPending = pruneSentMutations(loadPendingMutations(storage), sent);
      savePendingMutations(remainingPending, storage);

      const merged = mergeSnapshots(loadLocalSnapshot(storage), payload.snapshot);
      saveLocalSnapshot(merged, storage);
      const nowIso = new Date().toISOString();
      saveLastSyncedAt(nowIso, storage);

      return {
        ok: true,
        snapshot: merged,
        pendingCount: countPendingMutations(remainingPending),
        lastSyncedAt: nowIso,
        error: null,
        offline: false,
      };
    }

    const response = await fetchFn(buildEffectiveApiUrl(settings, '/api/sync/bootstrap'), {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      return {
        ok: false,
        snapshot: localSnapshot,
        pendingCount: pendingCountBefore,
        lastSyncedAt: loadLastSyncedAt(storage),
        error:
          response.status === 401
            ? 'Неверный API-ключ сервера.'
            : `Не удалось получить данные (код ${response.status}).`,
        offline: false,
      };
    }

    const data = (await response.json()) as
      | TreckerDatabaseSnapshot
      | { snapshot: TreckerDatabaseSnapshot };
    const remoteSnapshot =
      'snapshot' in data && data.snapshot ? data.snapshot : (data as TreckerDatabaseSnapshot);

    const merged = mergeSnapshots(loadLocalSnapshot(storage), remoteSnapshot);
    saveLocalSnapshot(merged, storage);
    const nowIso = new Date().toISOString();
    saveLastSyncedAt(nowIso, storage);

    return {
      ok: true,
      snapshot: merged,
      pendingCount: countPendingMutations(loadPendingMutations(storage)),
      lastSyncedAt: nowIso,
      error: null,
      offline: false,
    };
  } catch (error) {
    const offline = isNetworkError(error);
    return {
      ok: false,
      snapshot: loadLocalSnapshot(storage),
      pendingCount: countPendingMutations(loadPendingMutations(storage)),
      lastSyncedAt: loadLastSyncedAt(storage),
      error: offline
        ? 'Нет связи с сервером. Изменения сохранены локально.'
        : 'Не удалось выполнить синхронизацию.',
      offline,
    };
  }
}

export type CheckRemoteProfileResult =
  | { ok: true; exists: boolean; workoutsCount: number; normalizedCode: string }
  | { ok: false; error: string };

export async function checkRemoteProfile(
  rawCode: string,
  options: Omit<SyncWithServerOptions, 'syncCode'> = {},
): Promise<CheckRemoteProfileResult> {
  const normalizedCode = normalizeSyncCode(rawCode);
  if (!isValidSyncCode(normalizedCode)) {
    return { ok: false, error: 'Проверь формат кода (например, TRK-A1B2-C3D4).' };
  }

  const storage = options.storage;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const settings = options.settings ?? loadSyncSettings(storage);

  if (typeof fetchFn !== 'function') {
    return { ok: false, error: 'Сетевые запросы недоступны в текущем окружении.' };
  }

  try {
    const response = await fetchFn(buildEffectiveApiUrl(settings, '/api/profile/check'), {
      method: 'GET',
      headers: buildAuthHeaders(settings, normalizedCode),
    });
    if (!response.ok) {
      return {
        ok: false,
        error:
          response.status === 401
            ? 'Неверный API-ключ сервера.'
            : `Не удалось проверить профиль (код ${response.status}).`,
      };
    }
    const data = (await response.json()) as ProfileCheckResponse;
    return {
      ok: true,
      exists: Boolean(data.exists),
      workoutsCount: typeof data.workoutsCount === 'number' ? data.workoutsCount : 0,
      normalizedCode,
    };
  } catch (error) {
    return {
      ok: false,
      error: isNetworkError(error)
        ? 'Нет связи с сервером. Не удалось проверить код.'
        : 'Ошибка при проверке кода профиля.',
    };
  }
}

export async function switchSyncCode(
  rawNewCode: string,
  mode: 'replace' | 'merge',
  options: Omit<SyncWithServerOptions, 'syncCode'> = {},
): Promise<SyncWithServerResult & { syncCode: string }> {
  const storage = options.storage;
  const normalizedCode = normalizeSyncCode(rawNewCode);

  if (!isValidSyncCode(normalizedCode)) {
    return {
      ok: false,
      syncCode: loadSyncCode(storage),
      snapshot: loadLocalSnapshot(storage),
      pendingCount: countPendingMutations(loadPendingMutations(storage)),
      lastSyncedAt: loadLastSyncedAt(storage),
      error: 'Некорректный код синхронизации.',
      offline: false,
    };
  }

  if (mode === 'replace') {
    savePendingMutations(createEmptyPendingMutations(), storage);
    saveActiveDraft(null, storage);
    saveLocalSnapshot(createInitialSnapshot(), storage);
    removeKey(LAST_SYNCED_STORAGE_KEY, storage);
    saveSyncCode(normalizedCode, storage);
  } else {
    const current = loadLocalSnapshot(storage);
    const mergeQueue: PendingMutations = {
      workouts: current.workouts,
      customExercises: current.customExercises,
      templates: current.templates,
      sleepEntries: current.sleepEntries ?? [],
      dailyCheckIns: current.dailyCheckIns ?? [],
      ...(current.favorites ? { favorites: current.favorites } : {}),
      ...(current.focusGoal ? { focusGoal: current.focusGoal } : {}),
    };
    savePendingMutations(mergeQueue, storage);
    removeKey(LAST_SYNCED_STORAGE_KEY, storage);
    saveSyncCode(normalizedCode, storage);
  }

  const result = await syncWithServer({ ...options, syncCode: normalizedCode });
  return { ...result, syncCode: normalizedCode };
}

export function createFreshProfile(
  options: { storage?: StorageLike } = {},
): { syncCode: string; snapshot: TreckerDatabaseSnapshot } {
  const storage = options.storage;
  const newCode = generateSyncCode();
  const freshSnapshot = createInitialSnapshot();

  savePendingMutations(createEmptyPendingMutations(), storage);
  saveActiveDraft(null, storage);
  removeKey(LAST_SYNCED_STORAGE_KEY, storage);
  saveLocalSnapshot(freshSnapshot, storage);
  saveSyncCode(newCode, storage);

  return { syncCode: newCode, snapshot: freshSnapshot };
}

export function downloadBackupSnapshot(snapshot: TreckerDatabaseSnapshot): void {
  const json = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `trecker-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function applyImportedBackup(
  currentSnapshot: TreckerDatabaseSnapshot,
  incoming: TreckerDatabaseSnapshot,
  mode: 'merge' | 'replace',
  settings: SyncSettings,
  syncCode: string,
  storage?: StorageLike,
): { nextSnapshot: TreckerDatabaseSnapshot; pendingCount: number } {
  const nowIso = new Date().toISOString();
  const nextSnapshot: TreckerDatabaseSnapshot =
    mode === 'replace'
      ? {
          version: incoming.version || 1,
          updatedAt: nowIso,
          workouts: incoming.workouts ?? [],
          customExercises: incoming.customExercises ?? [],
          templates:
            incoming.templates && incoming.templates.length > 0
              ? incoming.templates
              : currentSnapshot.templates.filter((t) => t.isBuiltIn),
          sleepEntries: incoming.sleepEntries ?? [],
          dailyCheckIns: incoming.dailyCheckIns ?? [],
          ...(incoming.favorites ? { favorites: incoming.favorites } : {}),
          ...(incoming.focusGoal ? { focusGoal: incoming.focusGoal } : {}),
        }
      : mergeSnapshots(currentSnapshot, incoming);

  saveLocalSnapshot(nextSnapshot, storage);

  let latestPending = loadPendingMutations(storage);
  for (const w of incoming.workouts ?? []) latestPending = enqueueMutation('workouts', w, storage);
  for (const e of incoming.customExercises ?? []) latestPending = enqueueMutation('customExercises', e, storage);
  for (const t of incoming.templates ?? []) latestPending = enqueueMutation('templates', t, storage);
  for (const s of incoming.sleepEntries ?? []) latestPending = enqueueMutation('sleepEntries', s, storage);
  for (const c of incoming.dailyCheckIns ?? []) latestPending = enqueueMutation('dailyCheckIns', c, storage);
  if (incoming.favorites) latestPending = enqueueFavorites(incoming.favorites, storage);
  if (incoming.focusGoal) latestPending = enqueueFocusGoal(incoming.focusGoal, storage);

  if (mode === 'replace') {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...buildAuthHeaders(settings, syncCode),
    };
    void fetch(buildEffectiveApiUrl(settings, '/api/import'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ mode: 'replace', snapshot: nextSnapshot }),
    }).catch(() => {
      // Офлайн — локальные данные сохранены
    });
  }

  return { nextSnapshot, pendingCount: countPendingMutations(latestPending) };
}
