import { describe, expect, it, vi } from 'vitest';
import type {
  TreckerDatabaseSnapshot,
  WorkoutSession,
} from '../../shared/types';
import {
  countPendingMutations,
  createInitialSnapshot,
  enqueueMutation,
  loadLocalSnapshot,
  loadPendingMutations,
  mergeSnapshots,
  saveLocalSnapshot,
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
      settings: { apiBaseUrl: 'http://localhost:3002', apiKey: '' },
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
      settings: { apiBaseUrl: 'http://localhost:3002', apiKey: '' },
    });

    expect(result.ok).toBe(true);
    expect(result.pendingCount).toBe(0);
    expect(countPendingMutations(loadPendingMutations(storage))).toBe(0);
    expect(result.lastSyncedAt).toBeTruthy();
  });
});
