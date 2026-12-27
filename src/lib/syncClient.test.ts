import { describe, expect, it, vi } from 'vitest';
import {
  SYNC_CODE_HEADER,
  type TrainingFocusGoal,
  type TreckerDatabaseSnapshot,
  type WorkoutSession,
} from '../../shared/types';
import {
  checkRemoteProfile,
  countPendingMutations,
  createFreshProfile,
  createInitialSnapshot,
  enqueueFocusGoal,
  enqueueMutation,
  generateSyncCode,
  isValidSyncCode,
  loadLocalSnapshot,
  loadPendingMutations,
  loadSyncCode,
  mergeSnapshots,
  saveLocalSnapshot,
  switchSyncCode,
  syncWithServer,
  type StorageLike,
} from './syncClient';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function makeWorkout(
  id: string,
  title: string,
  updatedAt: string,
  deletedAt?: string,
): WorkoutSession {
  return {
    id,
    title,
    startedAt: '2026-12-27T10:00:00.000Z',
    finishedAt: '2026-12-27T11:00:00.000Z',
    exercises: [],
    updatedAt,
    deletedAt,
  };
}

describe('syncClient', () => {
  it('LWW merge идемпотентен и сохраняет tombstones (deletedAt)', () => {
    const local: TreckerDatabaseSnapshot = {
      ...createInitialSnapshot(),
      updatedAt: '2026-12-27T12:00:00.000Z',
      workouts: [
        makeWorkout('w1', 'Старое', '2026-12-27T10:00:00.000Z'),
        makeWorkout(
          'w2',
          'Удалена локально',
          '2026-12-27T12:00:00.000Z',
          '2026-12-27T12:00:00.000Z',
        ),
      ],
    };

    const remote: TreckerDatabaseSnapshot = {
      ...createInitialSnapshot(),
      updatedAt: '2026-12-27T11:30:00.000Z',
      workouts: [
        makeWorkout('w1', 'Новое', '2026-12-27T11:00:00.000Z'),
        makeWorkout('w2', 'Старая живая', '2026-12-27T10:30:00.000Z'),
      ],
    };

    const mergedOnce = mergeSnapshots(local, remote);
    const mergedTwice = mergeSnapshots(mergedOnce, remote);
    expect(mergedTwice).toEqual(mergedOnce);
    expect(mergedOnce.workouts.find((w) => w.id === 'w1')?.title).toBe('Новое');
    expect(mergedOnce.workouts.find((w) => w.id === 'w2')?.deletedAt).toBe(
      '2026-12-27T12:00:00.000Z',
    );
  });

  it('сохраняет офлайн-очередь при ошибке сети', async () => {
    const storage = createMemoryStorage();
    const w1 = makeWorkout('w1', 'Офлайн тренировка', '2026-12-27T12:00:00.000Z');
    enqueueMutation('workouts', w1, storage);

    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const result = await syncWithServer({
      storage,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      settings: { apiBaseUrl: 'http://localhost:3010', apiKey: '' },
    });

    expect(result.ok).toBe(false);
    expect(result.offline).toBe(true);
    expect(result.pendingCount).toBe(1);
    expect(countPendingMutations(loadPendingMutations(storage))).toBe(1);
  });

  it('отправляет X-API-Key, выполняет push-then-clear и сохраняет правки, сделанные во время запроса', async () => {
    const storage = createMemoryStorage();
    const w1 = makeWorkout('w1', 'Версия 1', '2026-12-27T12:00:00.000Z');
    const w2 = makeWorkout('w2', 'Создана в полёте', '2026-12-27T12:00:05.000Z');
    saveLocalSnapshot(
      { ...createInitialSnapshot(), workouts: [w1] },
      storage,
    );
    enqueueMutation('workouts', w1, storage);

    let capturedHeaders: HeadersInit | undefined;
    let capturedUrl = '';
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedHeaders = init?.headers;

      // Имитируем параллельные правки, пока POST ещё выполняется
      enqueueMutation('workouts', w2, storage);
      enqueueMutation(
        'workouts',
        makeWorkout('w1', 'Версия 2', '2026-12-27T12:00:10.000Z'),
        storage,
      );

      const responseSnapshot: TreckerDatabaseSnapshot = {
        ...createInitialSnapshot(),
        updatedAt: '2026-12-27T12:00:01.000Z',
        workouts: [w1],
      };

      return new Response(
        JSON.stringify({
          ok: true,
          applied: {
            workouts: 1,
            customExercises: 0,
            templates: 0,
            sleepEntries: 0,
          },
          snapshot: responseSnapshot,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const result = await syncWithServer({
      storage,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      settings: { apiBaseUrl: 'https://trecker.mark-kun.ru/', apiKey: 'secret-123' },
    });

    expect(capturedUrl).toBe('https://trecker.mark-kun.ru/api/sync/push');
    expect((capturedHeaders as Record<string, string>)['X-API-Key']).toBe(
      'secret-123',
    );
    expect(result.ok).toBe(true);
    // Обе правки, сделанные во время запроса (w2 и новая версия w1), остались в очереди
    const remaining = loadPendingMutations(storage);
    expect(remaining.workouts.map((w) => w.id).sort()).toEqual(['w1', 'w2']);
    expect(remaining.workouts.find((w) => w.id === 'w1')?.title).toBe('Версия 2');
    expect(result.pendingCount).toBe(2);
    expect(loadLocalSnapshot(storage).workouts.find((w) => w.id === 'w1')).toBeDefined();
  });

  it('очищает очередь полностью после успешного push без параллельных правок', async () => {
    const storage = createMemoryStorage();
    const w1 = makeWorkout('w1', 'Готовая', '2026-12-27T12:00:00.000Z');
    enqueueMutation('workouts', w1, storage);

    const fetchImpl = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          ok: true,
          applied: {
            workouts: 1,
            customExercises: 0,
            templates: 0,
            sleepEntries: 0,
          },
          snapshot: {
            ...createInitialSnapshot(),
            updatedAt: '2026-12-27T12:00:01.000Z',
            workouts: [w1],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const result = await syncWithServer({
      storage,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      settings: { apiBaseUrl: 'http://localhost:3010', apiKey: '' },
    });

    expect(result.ok).toBe(true);
    expect(result.pendingCount).toBe(0);
    expect(countPendingMutations(loadPendingMutations(storage))).toBe(0);
    expect(result.lastSyncedAt).toBeTruthy();
  });

  it('генерирует и валидирует коды синхронизации TRK-XXXX-XXXX и отправляет X-Sync-Code', async () => {
    const storage = createMemoryStorage();
    const code = generateSyncCode();
    expect(code).toMatch(/^TRK-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(isValidSyncCode(code)).toBe(true);
    expect(isValidSyncCode('../evil')).toBe(false);
    expect(isValidSyncCode('foo/bar')).toBe(false);
    expect(isValidSyncCode('bad code')).toBe(false);

    const loadedFirst = loadSyncCode(storage);
    expect(isValidSyncCode(loadedFirst)).toBe(true);
    expect(loadSyncCode(storage)).toBe(loadedFirst);

    let sentCode = '';
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      sentCode = headers[SYNC_CODE_HEADER] ?? '';
      return new Response(JSON.stringify(createInitialSnapshot()), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    await syncWithServer({
      storage,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      settings: { apiBaseUrl: 'http://localhost:3010', apiKey: '' },
    });
    expect(sentCode).toBe(loadedFirst);
  });

  it('синхронизирует focusGoal по LWW и не смешивает очереди при switchSyncCode', async () => {
    const storage = createMemoryStorage();
    const goalOlder: TrainingFocusGoal = {
      target: 'legs',
      periodWeeks: 6,
      startedAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    };
    const goalNewer: TrainingFocusGoal = {
      target: 'back',
      periodWeeks: 4,
      startedAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
    };

    const merged = mergeSnapshots(
      { ...createInitialSnapshot(), focusGoal: goalOlder },
      { ...createInitialSnapshot(), focusGoal: goalNewer },
    );
    expect(merged.focusGoal?.target).toBe('back');

    // В очереди профиля A есть несинхронизированная тренировка и цель
    enqueueMutation('workouts', makeWorkout('wa-1', 'Только для A', '2026-12-27T10:00:00.000Z'), storage);
    enqueueFocusGoal(goalOlder, storage);
    expect(countPendingMutations(loadPendingMutations(storage))).toBe(2);

    const checkFetch = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true, exists: true, workoutsCount: 3 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const checkRes = await checkRemoteProfile('trk-bbbb-2222', {
      storage,
      fetchImpl: checkFetch as unknown as typeof fetch,
      settings: { apiBaseUrl: 'http://localhost:3010', apiKey: '' },
    });
    expect(checkRes).toEqual({
      ok: true,
      exists: true,
      workoutsCount: 3,
      normalizedCode: 'TRK-BBBB-2222',
    });

    // Replace-переключение очищает очередь профиля A и подтягивает профиль B
    let lastMethod = '';
    const replaceFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      lastMethod = init?.method ?? '';
      return new Response(
        JSON.stringify({
          ...createInitialSnapshot(),
          workouts: [makeWorkout('wb-1', 'Из B', '2026-12-27T11:00:00.000Z')],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    const replaced = await switchSyncCode('TRK-BBBB-2222', 'replace', {
      storage,
      fetchImpl: replaceFetch as unknown as typeof fetch,
      settings: { apiBaseUrl: 'http://localhost:3010', apiKey: '' },
    });
    expect(lastMethod).toBe('GET');
    expect(replaced.syncCode).toBe('TRK-BBBB-2222');
    expect(replaced.snapshot.workouts.map((w) => w.id)).toEqual(['wb-1']);
    expect(replaced.pendingCount).toBe(0);

    // Создание нового пустого профиля сбрасывает данные и генерирует новый код
    const fresh = createFreshProfile({ storage });
    expect(fresh.syncCode).not.toBe('TRK-BBBB-2222');
    expect(fresh.snapshot.workouts).toEqual([]);
  });
});
