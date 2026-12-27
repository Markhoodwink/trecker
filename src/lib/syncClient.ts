import {
  SYNC_CODE_HEADER,
  type ActiveWorkoutDraft,
  type CustomExercise,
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
import { BUILT_IN_TEMPLATES } from '../data/templates';

export const SNAPSHOT_STORAGE_KEY = 'trecker.snapshot.v1';
export const PENDING_STORAGE_KEY = 'trecker.pending.v1';
export const SETTINGS_STORAGE_KEY = 'trecker.settings.v1';
export const DRAFT_STORAGE_KEY = 'trecker.draft.v1';
export const LAST_SYNCED_STORAGE_KEY = 'trecker.lastSyncedAt.v1';
export const SYNC_CODE_STORAGE_KEY = 'trecker_sync_code_v1';

const SYNC_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SYNC_CODE_PATTERN =
  /^(?:[A-Z0-9]{2,6}(?:-[A-Z0-9]{2,8}){1,3}|[A-Z0-9]{6,24})$/;

export function normalizeSyncCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidSyncCode(raw: string): boolean {
  const normalized = normalizeSyncCode(raw);
  if (!normalized) return false;
  if (
    normalized.includes('.') ||
    normalized.includes('/') ||
    normalized.includes('\\') ||
    /\s/.test(normalized)
  ) {
    return false;
  }
  return SYNC_CODE_PATTERN.test(normalized);
}

function randomByte(index: number): number {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const arr = new Uint8Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0] ?? 0;
  }
  return Math.floor((Math.random() * 256 + index * 37) % 256);
}

export function generateSyncCode(): string {
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i += 1) {
    part1 += SYNC_CODE_ALPHABET[randomByte(i) % SYNC_CODE_ALPHABET.length];
    part2 += SYNC_CODE_ALPHABET[randomByte(i + 4) % SYNC_CODE_ALPHABET.length];
  }
  return `TRK-${part1}-${part2}`;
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

function mergeFocusGoalLww(
  localGoal?: TrainingFocusGoal,
  remoteGoal?: TrainingFocusGoal,
): TrainingFocusGoal | undefined {
  if (!localGoal) return remoteGoal;
  if (!remoteGoal) return localGoal;
  return parseTimestamp(remoteGoal.updatedAt) > parseTimestamp(localGoal.updatedAt)
    ? remoteGoal
    : localGoal;
}

export function mergeSnapshots(
  local: TreckerDatabaseSnapshot,
  remote: TreckerDatabaseSnapshot,
): TreckerDatabaseSnapshot {
  const localMs = parseTimestamp(local.updatedAt);
  const remoteMs = parseTimestamp(remote.updatedAt);
  const updatedAt = remoteMs >= localMs ? remote.updatedAt : local.updatedAt;
  const focusGoal = mergeFocusGoalLww(local.focusGoal, remote.focusGoal);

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
    ...(focusGoal ? { focusGoal } : {}),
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
  const stored = readJson<PendingMutations>(PENDING_STORAGE_KEY, storage);
  if (!stored) return createEmptyPendingMutations();
  return {
    workouts: Array.isArray(stored.workouts) ? stored.workouts : [],
    customExercises: Array.isArray(stored.customExercises)
      ? stored.customExercises
      : [],
    templates: Array.isArray(stored.templates) ? stored.templates : [],
    sleepEntries: Array.isArray(stored.sleepEntries) ? stored.sleepEntries : [],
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

export function enqueueFocusGoal(
  focusGoal: TrainingFocusGoal,
  storage?: StorageLike,
): PendingMutations {
  const pending = loadPendingMutations(storage);
  const updated: PendingMutations = {
    ...pending,
    focusGoal,
  };
  savePendingMutations(updated, storage);
  return updated;
}

export function countPendingMutations(pending: PendingMutations): number {
  return (
    pending.workouts.length +
    pending.customExercises.length +
    pending.templates.length +
    pending.sleepEntries.length +
    (pending.focusGoal ? 1 : 0)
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

export async function syncWithServer(
  options: SyncWithServerOptions = {},
): Promise<SyncWithServerResult> {
  const storage = options.storage;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const settings = options.settings ?? loadSyncSettings(storage);
  const syncCode = options.syncCode
    ? normalizeSyncCode(options.syncCode)
    : loadSyncCode(storage);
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
  if (isValidSyncCode(syncCode)) {
    headers[SYNC_CODE_HEADER] = syncCode;
  }

  try {
    let remoteSnapshot: TreckerDatabaseSnapshot;

    if (pendingCountBefore > 0) {
      const sentWorkouts = buildSentIndex(pending.workouts);
      const sentExercises = buildSentIndex(pending.customExercises);
      const sentTemplates = buildSentIndex(pending.templates);
      const sentSleep = buildSentIndex(pending.sleepEntries);
      const sentFocusGoalUpdatedAt = pending.focusGoal?.updatedAt;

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
      const keepFocusGoal =
        currentPending.focusGoal &&
        currentPending.focusGoal.updatedAt !== sentFocusGoalUpdatedAt
          ? currentPending.focusGoal
          : undefined;
      const remainingPending: PendingMutations = {
        workouts: pruneSentItems(currentPending.workouts, sentWorkouts),
        customExercises: pruneSentItems(
          currentPending.customExercises,
          sentExercises,
        ),
        templates: pruneSentItems(currentPending.templates, sentTemplates),
        sleepEntries: pruneSentItems(currentPending.sleepEntries, sentSleep),
        ...(keepFocusGoal ? { focusGoal: keepFocusGoal } : {}),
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

export type CheckRemoteProfileResult =
  | { ok: true; exists: boolean; workoutsCount: number; normalizedCode: string }
  | { ok: false; error: string };

export async function checkRemoteProfile(
  rawCode: string,
  options: Omit<SyncWithServerOptions, 'syncCode'> = {},
): Promise<CheckRemoteProfileResult> {
  const normalizedCode = normalizeSyncCode(rawCode);
  if (!isValidSyncCode(normalizedCode)) {
    return {
      ok: false,
      error: 'Проверь формат кода (например, TRK-A1B2-C3D4).',
    };
  }

  const storage = options.storage;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const settings = options.settings ?? loadSyncSettings(storage);

  if (typeof fetchFn !== 'function') {
    return {
      ok: false,
      error: 'Сетевые запросы недоступны в текущем окружении.',
    };
  }

  const headers: Record<string, string> = {
    [SYNC_CODE_HEADER]: normalizedCode,
  };
  if (settings.apiKey.trim()) {
    headers['X-API-Key'] = settings.apiKey.trim();
  }

  try {
    const response = await fetchFn(
      buildEffectiveApiUrl(settings, '/api/profile/check'),
      { method: 'GET', headers },
    );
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
      workoutsCount:
        typeof data.workoutsCount === 'number' ? data.workoutsCount : 0,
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
      sleepEntries: current.sleepEntries,
      ...(current.focusGoal ? { focusGoal: current.focusGoal } : {}),
    };
    savePendingMutations(mergeQueue, storage);
    removeKey(LAST_SYNCED_STORAGE_KEY, storage);
    saveSyncCode(normalizedCode, storage);
  }

  const result = await syncWithServer({
    ...options,
    syncCode: normalizedCode,
  });

  return {
    ...result,
    syncCode: normalizedCode,
  };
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
