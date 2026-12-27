import type {
  ActiveWorkoutDraft,
  CustomExercise,
  PendingMutations,
  SleepEntry,
  SyncPushResponse,
  SyncSettings,
  TreckerDatabaseSnapshot,
  WorkoutSession,
  WorkoutTemplate,
} from '../../shared/types';
import { BUILT_IN_TEMPLATES } from '../data/templates';

export const SNAPSHOT_STORAGE_KEY = 'trecker.snapshot.v1';
export const PENDING_STORAGE_KEY = 'trecker.pending.v1';
export const SETTINGS_STORAGE_KEY = 'trecker.settings.v1';
export const DRAFT_STORAGE_KEY = 'trecker.draft.v1';
export const LAST_SYNCED_STORAGE_KEY = 'trecker.lastSyncedAt.v1';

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
};

export type SyncEntityType = keyof EntityMap;

interface VersionedEntity {
  id: string;
  updatedAt: string;
  deletedAt?: string;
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

function readJson<T>(key: string, storage?: StorageLike): T | null {
  const store = storage ?? getDefaultStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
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

function parseTimestamp(iso: string | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

function mergeEntityLists<T extends VersionedEntity>(
  localList: T[],
  remoteList: T[],
): T[] {
  const byId = new Map<string, T>();

  const upsert = (item: T): void => {
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
      return;
    }
    const existingMs = parseTimestamp(existing.updatedAt);
    const candidateMs = parseTimestamp(item.updatedAt);
    if (candidateMs > existingMs) {
      byId.set(item.id, item);
      return;
    }
    if (candidateMs === existingMs && item.deletedAt && !existing.deletedAt) {
      byId.set(item.id, item);
    }
  };

  for (const item of localList) upsert(item);
  for (const item of remoteList) upsert(item);

  return Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id));
}

export function mergeSnapshots(
  local: TreckerDatabaseSnapshot,
  remote: TreckerDatabaseSnapshot,
): TreckerDatabaseSnapshot {
  const localMs = parseTimestamp(local.updatedAt);
  const remoteMs = parseTimestamp(remote.updatedAt);
  const updatedAt = remoteMs >= localMs ? remote.updatedAt : local.updatedAt;

  return {
    version: Math.max(local.version || 1, remote.version || 1),
    updatedAt,
    workouts: mergeEntityLists(local.workouts, remote.workouts),
    customExercises: mergeEntityLists(
      local.customExercises,
      remote.customExercises,
    ),
    templates: mergeEntityLists(local.templates, remote.templates),
    sleepEntries: mergeEntityLists(local.sleepEntries, remote.sleepEntries),
  };
}

export function createInitialSnapshot(): TreckerDatabaseSnapshot {
  return {
    version: 1,
    updatedAt: '2026-01-01T00:00:00.000Z',
    workouts: [],
    customExercises: [],
    templates: BUILT_IN_TEMPLATES.map((tpl) => ({
      ...tpl,
      items: tpl.items.map((item) => ({ ...item })),
    })),
    sleepEntries: [],
  };
}

export function createEmptyPendingMutations(): PendingMutations {
  return {
    workouts: [],
    customExercises: [],
    templates: [],
    sleepEntries: [],
  };
}

export function loadLocalSnapshot(
  storage?: StorageLike,
): TreckerDatabaseSnapshot {
  const stored = readJson<TreckerDatabaseSnapshot>(
    SNAPSHOT_STORAGE_KEY,
    storage,
  );
  if (!stored || !Array.isArray(stored.workouts)) {
    return createInitialSnapshot();
  }
  return {
    version: typeof stored.version === 'number' ? stored.version : 1,
    updatedAt: stored.updatedAt || '2026-01-01T00:00:00.000Z',
    workouts: stored.workouts,
    customExercises: Array.isArray(stored.customExercises)
      ? stored.customExercises
      : [],
    templates:
      Array.isArray(stored.templates) && stored.templates.length > 0
        ? stored.templates
        : createInitialSnapshot().templates,
    sleepEntries: Array.isArray(stored.sleepEntries) ? stored.sleepEntries : [],
  };
}

export function saveLocalSnapshot(
  snapshot: TreckerDatabaseSnapshot,
  storage?: StorageLike,
): void {
  writeJson(SNAPSHOT_STORAGE_KEY, snapshot, storage);
}

export function loadPendingMutations(storage?: StorageLike): PendingMutations {
  const stored = readJson<PendingMutations>(PENDING_STORAGE_KEY, storage);
  if (!stored) return createEmptyPendingMutations();
  return {
    workouts: Array.isArray(stored.workouts) ? stored.workouts : [],
    customExercises: Array.isArray(stored.customExercises)
      ? stored.customExercises
      : [],
    templates: Array.isArray(stored.templates) ? stored.templates : [],
    sleepEntries: Array.isArray(stored.sleepEntries) ? stored.sleepEntries : [],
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
  const currentList = pending[entityType] as Array<EntityMap[K]>;
  const existingIdx = currentList.findIndex((item) => item.id === entity.id);
  const nextList = [...currentList];
  if (existingIdx >= 0) {
    nextList[existingIdx] = entity;
  } else {
    nextList.push(entity);
  }
  const updated: PendingMutations = {
    ...pending,
    [entityType]: nextList,
  };
  savePendingMutations(updated, storage);
  return updated;
}

export function countPendingMutations(pending: PendingMutations): number {
  return (
    pending.workouts.length +
    pending.customExercises.length +
    pending.templates.length +
    pending.sleepEntries.length
  );
}

export function resolveDefaultApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const cap = (
      window as { Capacitor?: { isNativePlatform?: () => boolean } }
    ).Capacitor;
    if (cap?.isNativePlatform?.()) {
      return 'https://trecker.mark-kun.ru';
    }
    if (window.location?.origin?.startsWith('http')) {
      return window.location.origin;
    }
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

export function saveSyncSettings(
  settings: SyncSettings,
  storage?: StorageLike,
): void {
  writeJson(
    SETTINGS_STORAGE_KEY,
    {
      apiBaseUrl: settings.apiBaseUrl.trim(),
      apiKey: settings.apiKey,
    },
    storage,
  );
}

export function loadActiveDraft(
  storage?: StorageLike,
): ActiveWorkoutDraft | null {
  return readJson<ActiveWorkoutDraft>(DRAFT_STORAGE_KEY, storage);
}

export function saveActiveDraft(
  draft: ActiveWorkoutDraft | null,
  storage?: StorageLike,
): void {
  if (draft === null) {
    removeKey(DRAFT_STORAGE_KEY, storage);
    return;
  }
  writeJson(DRAFT_STORAGE_KEY, draft, storage);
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

export function saveLastSyncedAt(
  isoTimestamp: string,
  storage?: StorageLike,
): void {
  const store = storage ?? getDefaultStorage();
  if (!store) return;
  try {
    store.setItem(LAST_SYNCED_STORAGE_KEY, isoTimestamp);
  } catch {
    // Игнорируем ошибку сохранения
  }
}

export function buildEffectiveApiUrl(
  settings: SyncSettings,
  path: string,
): string {
  const base = (settings.apiBaseUrl.trim() || resolveDefaultApiBaseUrl()).replace(
    /\/+$/,
    '',
  );
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

function buildSentIndex<T extends VersionedEntity>(
  items: T[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of items) {
    map.set(item.id, item.updatedAt);
  }
  return map;
}

function pruneSentItems<T extends VersionedEntity>(
  current: T[],
  sent: Map<string, string>,
): T[] {
  return current.filter((item) => {
    const sentUpdatedAt = sent.get(item.id);
    return sentUpdatedAt === undefined || item.updatedAt !== sentUpdatedAt;
  });
}

function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes('network') ||
      msg.includes('fetch') ||
      msg.includes('econnrefused') ||
      msg.includes('offline')
    );
  }
  return false;
}

export interface SyncWithServerOptions {
  fetchImpl?: typeof fetch;
  storage?: StorageLike;
  settings?: SyncSettings;
}

export interface SyncWithServerResult {
  ok: boolean;
  snapshot: TreckerDatabaseSnapshot;
  pendingCount: number;
  lastSyncedAt: string | null;
  error: string | null;
  offline: boolean;
}

export async function syncWithServer(
  options: SyncWithServerOptions = {},
): Promise<SyncWithServerResult> {
  const storage = options.storage;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const settings = options.settings ?? loadSyncSettings(storage);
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

  const headers: Record<string, string> = {};
  if (settings.apiKey.trim()) {
    headers['X-API-Key'] = settings.apiKey.trim();
  }

  try {
    let remoteSnapshot: TreckerDatabaseSnapshot;

    if (pendingCountBefore > 0) {
      const sentWorkouts = buildSentIndex(pending.workouts);
      const sentExercises = buildSentIndex(pending.customExercises);
      const sentTemplates = buildSentIndex(pending.templates);
      const sentSleep = buildSentIndex(pending.sleepEntries);

      const response = await fetchFn(
        buildEffectiveApiUrl(settings, '/api/sync/push'),
        {
          method: 'POST',
          headers: {
            ...headers,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(pending),
        },
      );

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
      remoteSnapshot = payload.snapshot;

      // Удаляем из очереди только точно отправленные версии, сохраняя правки, сделанные во время запроса
      const currentPending = loadPendingMutations(storage);
      const remainingPending: PendingMutations = {
        workouts: pruneSentItems(currentPending.workouts, sentWorkouts),
        customExercises: pruneSentItems(
          currentPending.customExercises,
          sentExercises,
        ),
        templates: pruneSentItems(currentPending.templates, sentTemplates),
        sleepEntries: pruneSentItems(currentPending.sleepEntries, sentSleep),
      };
      savePendingMutations(remainingPending, storage);

      const merged = mergeSnapshots(loadLocalSnapshot(storage), remoteSnapshot);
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

    const response = await fetchFn(
      buildEffectiveApiUrl(settings, '/api/sync/bootstrap'),
      {
        method: 'GET',
        headers,
      },
    );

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
    remoteSnapshot =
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
