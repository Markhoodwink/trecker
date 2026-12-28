import { promises as fs } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  SYNC_CODE_HEADER,
  type CustomExercise,
  type DailyCheckIn,
  type FavoriteExercisesState,
  type HealthResponse,
  type ProfileCheckResponse,
  type SleepEntry,
  type SyncPushResponse,
  type TrainingFocusGoal,
  type TreckerDatabaseSnapshot,
  type WorkoutSession,
  type WorkoutTemplate,
} from '../shared/types.js';
import {
  createApp,
  shouldStartServer,
  type CreateAppOptions,
} from './index.js';

interface TestServer {
  baseUrl: string;
  dbFilePath: string;
  close: () => Promise<void>;
}

const activeServers: TestServer[] = [];

async function startTestServer(
  options: Omit<CreateAppOptions, 'dbFilePath'> = {},
): Promise<TestServer> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'trecker-api-'));
  const dbFilePath = path.join(tempDir, 'trecker-db.json');
  const { app } = createApp({
    ...options,
    dbFilePath,
    distDir: path.join(tempDir, 'no-dist'),
    version: options.version ?? '1.6.0',
  });

  const server: Server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });

  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const handle: TestServer = {
    baseUrl,
    dbFilePath,
    close: async () => {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      await fs.rm(tempDir, { recursive: true, force: true });
    },
  };

  activeServers.push(handle);
  return handle;
}

afterEach(async () => {
  while (activeServers.length > 0) {
    const item = activeServers.pop();
    if (item) {
      await item.close();
    }
  }
});

function makeWorkout(id: string, title: string, updatedAt: string): WorkoutSession {
  return {
    id,
    title,
    startedAt: '2026-04-01T10:00:00.000Z',
    finishedAt: '2026-04-01T11:00:00.000Z',
    updatedAt,
    exercises: [
      {
        id: `${id}-ex-1`,
        exerciseId: 'barbell_bench_press',
        sets: [
          {
            id: `${id}-set-1`,
            weightKg: 80,
            reps: 8,
            rir: 2,
            isWarmup: false,
            completed: true,
          },
        ],
      },
    ],
  };
}

function makeCustomExercise(id: string, name: string, updatedAt: string): CustomExercise {
  return {
    id,
    name,
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps'],
    inputMode: 'weighted',
    pose: 'bench_flat',
    equipmentLabel: 'Гантели',
    defaultWeightStep: 2,
    isCustom: true,
    updatedAt,
  };
}

function makeTemplate(id: string, name: string, updatedAt: string): WorkoutTemplate {
  return {
    id,
    name,
    description: 'Базовый день',
    items: [
      {
        exerciseId: 'barbell_bench_press',
        targetSets: 3,
        targetRepsHint: '6-8',
        targetRir: 2,
      },
    ],
    updatedAt,
  };
}

function makeSleep(id: string, date: string, durationMin: number, updatedAt: string): SleepEntry {
  return {
    id,
    date,
    durationMin,
    source: 'manual',
    updatedAt,
  };
}

describe('Trecker API server', () => {
  it('returns health check payload', async () => {
    const srv = await startTestServer({ version: '1.6.0' });
    const res = await fetch(`${srv.baseUrl}/api/health`);
    expect(res.status).toBe(200);

    const data = (await res.json()) as HealthResponse;
    expect(data.ok).toBe(true);
    expect(data.version).toBe('1.6.0');
    expect(Number.isNaN(Date.parse(data.now))).toBe(false);
  });

  it('returns empty snapshot from bootstrap initially', async () => {
    const srv = await startTestServer();
    const res = await fetch(`${srv.baseUrl}/api/sync/bootstrap`);
    expect(res.status).toBe(200);

    const snapshot = (await res.json()) as TreckerDatabaseSnapshot;
    expect(snapshot.version).toBe(1);
    expect(snapshot.workouts).toEqual([]);
    expect(snapshot.customExercises).toEqual([]);
    expect(snapshot.templates).toEqual([]);
    expect(snapshot.sleepEntries).toEqual([]);
    expect(snapshot.dailyCheckIns).toEqual([]);
  });

  it('persists all collections, is idempotent on replay, and applies LWW including tombstones', async () => {
    const srv = await startTestServer();

    const initialPayload = {
      workouts: [makeWorkout('w1', 'Грудь и трицепс', '2026-04-02T10:00:00.000Z')],
      customExercises: [
        makeCustomExercise('c1', 'Жим в тренажёре', '2026-04-02T10:00:00.000Z'),
      ],
      templates: [makeTemplate('t1', 'Верх А', '2026-04-02T10:00:00.000Z')],
      sleepEntries: [makeSleep('s1', '2026-04-02', 450, '2026-04-02T10:00:00.000Z')],
    };

    const firstPush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(initialPayload),
    });
    expect(firstPush.status).toBe(200);
    const firstData = (await firstPush.json()) as SyncPushResponse;
    expect(firstData.ok).toBe(true);
    expect(firstData.applied).toEqual({
      workouts: 1,
      customExercises: 1,
      templates: 1,
      sleepEntries: 1,
    });

    // Повторная отправка того же пакета — строго идемпотентна
    const replayPush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(initialPayload),
    });
    expect(replayPush.status).toBe(200);
    const replayData = (await replayPush.json()) as SyncPushResponse;
    expect(replayData.applied).toEqual({
      workouts: 0,
      customExercises: 0,
      templates: 0,
      sleepEntries: 0,
    });
    expect(replayData.snapshot.workouts).toHaveLength(1);
    expect(replayData.snapshot.customExercises).toHaveLength(1);
    expect(replayData.snapshot.templates).toHaveLength(1);
    expect(replayData.snapshot.sleepEntries).toHaveLength(1);

    // Более старый updatedAt не перезаписывает более свежую запись
    const stalePush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workouts: [makeWorkout('w1', 'Устаревшее название', '2026-04-01T08:00:00.000Z')],
      }),
    });
    const staleData = (await stalePush.json()) as SyncPushResponse;
    expect(staleData.applied.workouts).toBe(0);
    expect(staleData.snapshot.workouts[0]?.title).toBe('Грудь и трицепс');

    // Более свежий updatedAt с tombstone (deletedAt) побеждает и сохраняется
    const tombstoneAt = '2026-04-03T12:00:00.000Z';
    const deletePush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workouts: [
          {
            ...makeWorkout('w1', 'Грудь и трицепс', tombstoneAt),
            deletedAt: tombstoneAt,
          },
        ],
      }),
    });
    const deleteData = (await deletePush.json()) as SyncPushResponse;
    expect(deleteData.applied.workouts).toBe(1);
    expect(deleteData.snapshot.workouts[0]?.deletedAt).toBe(tombstoneAt);
  });

  it('serializes concurrent sync pushes without losing data', async () => {
    const srv = await startTestServer();
    const total = 15;

    const responses = await Promise.all(
      Array.from({ length: total }, (_, idx) =>
        fetch(`${srv.baseUrl}/api/sync/push`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workouts: [
              makeWorkout(
                `concurrent-${idx}`,
                `Тренировка ${idx}`,
                `2026-04-05T10:${String(idx).padStart(2, '0')}:00.000Z`,
              ),
            ],
          }),
        }),
      ),
    );

    for (const res of responses) {
      expect(res.status).toBe(200);
    }

    const bootstrapRes = await fetch(`${srv.baseUrl}/api/sync/bootstrap`);
    const snapshot = (await bootstrapRes.json()) as TreckerDatabaseSnapshot;
    expect(snapshot.workouts).toHaveLength(total);
  });

  it('rejects malformed JSON and invalid sync payloads with 400 and Russian errors', async () => {
    const srv = await startTestServer();

    const badJsonRes = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not-valid-json',
    });
    expect(badJsonRes.status).toBe(400);
    const badJsonBody = (await badJsonRes.json()) as { ok: false; error: string };
    expect(badJsonBody.ok).toBe(false);
    expect(badJsonBody.error).toContain('JSON');

    const badPayloadRes = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workouts: [{ title: 'Без id и updatedAt' }],
      }),
    });
    expect(badPayloadRes.status).toBe(400);
    const badPayloadBody = (await badPayloadRes.json()) as { ok: false; error: string };
    expect(badPayloadBody.ok).toBe(false);
    expect(/[А-Яа-яЁё]/.test(badPayloadBody.error)).toBe(true);
  });

  it('supports export and import in merge and replace modes', async () => {
    const srv = await startTestServer();

    await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workouts: [makeWorkout('w-base', 'Базовая', '2026-04-01T10:00:00.000Z')],
        sleepEntries: [makeSleep('s-base', '2026-04-01', 420, '2026-04-01T10:00:00.000Z')],
      }),
    });

    const exportRes = await fetch(`${srv.baseUrl}/api/export`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get('content-disposition')).toBe(
      'attachment; filename="trecker-backup.json"',
    );
    const exported = (await exportRes.json()) as TreckerDatabaseSnapshot;
    expect(exported.workouts).toHaveLength(1);

    // Режим merge через прямой snapshot
    const mergeSnapshot: TreckerDatabaseSnapshot = {
      version: 1,
      updatedAt: '2026-04-06T10:00:00.000Z',
      workouts: [makeWorkout('w-new', 'Новая', '2026-04-06T10:00:00.000Z')],
      customExercises: [],
      templates: [],
      sleepEntries: [],
    };

    const mergeRes = await fetch(`${srv.baseUrl}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mergeSnapshot),
    });
    expect(mergeRes.status).toBe(200);
    const mergeData = (await mergeRes.json()) as {
      ok: true;
      snapshot: TreckerDatabaseSnapshot;
    };
    expect(mergeData.ok).toBe(true);
    expect(mergeData.snapshot.workouts).toHaveLength(2);
    expect(mergeData.snapshot.sleepEntries).toHaveLength(1);

    // Режим replace
    const replaceSnapshot: TreckerDatabaseSnapshot = {
      version: 1,
      updatedAt: '2026-04-07T10:00:00.000Z',
      workouts: [makeWorkout('w-only', 'Единственная', '2026-04-07T10:00:00.000Z')],
      customExercises: [],
      templates: [],
      sleepEntries: [],
    };

    const replaceRes = await fetch(`${srv.baseUrl}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'replace', snapshot: replaceSnapshot }),
    });
    expect(replaceRes.status).toBe(200);
    const replaceData = (await replaceRes.json()) as {
      ok: true;
      snapshot: TreckerDatabaseSnapshot;
    };
    expect(replaceData.snapshot.workouts).toHaveLength(1);
    expect(replaceData.snapshot.workouts[0]?.id).toBe('w-only');
    expect(replaceData.snapshot.sleepEntries).toHaveLength(0);
  });

  it('enforces optional TRECKER_API_KEY while keeping /api/health open', async () => {
    const openSrv = await startTestServer({ apiKey: '' });
    const openRes = await fetch(`${openSrv.baseUrl}/api/sync/bootstrap`);
    expect(openRes.status).toBe(200);

    const lockedSrv = await startTestServer({ apiKey: 'secret-trecker-key-42' });

    const healthRes = await fetch(`${lockedSrv.baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);

    const noKeyRes = await fetch(`${lockedSrv.baseUrl}/api/sync/bootstrap`);
    expect(noKeyRes.status).toBe(401);
    const noKeyBody = (await noKeyRes.json()) as { ok: false; error: string };
    expect(noKeyBody.error).toBe('Неверный ключ доступа API');

    const wrongKeyRes = await fetch(`${lockedSrv.baseUrl}/api/sync/bootstrap`, {
      headers: { 'X-API-Key': 'wrong-key' },
    });
    expect(wrongKeyRes.status).toBe(401);

    const xApiKeyRes = await fetch(`${lockedSrv.baseUrl}/api/sync/bootstrap`, {
      headers: { 'X-API-Key': 'secret-trecker-key-42' },
    });
    expect(xApiKeyRes.status).toBe(200);

    const bearerRes = await fetch(`${lockedSrv.baseUrl}/api/sync/bootstrap`, {
      headers: { Authorization: 'Bearer secret-trecker-key-42' },
    });
    expect(bearerRes.status).toBe(200);
  });

  it('isolates profiles by X-Sync-Code, checks profile status, rejects invalid codes, and syncs focusGoal via LWW', async () => {
    const srv = await startTestServer();
    const codeA = 'TRK-AAAA-1111';
    const codeB = 'TRK-BBBB-2222';

    // До первого push профиль не существует
    const checkBefore = await fetch(`${srv.baseUrl}/api/profile/check`, {
      headers: { [SYNC_CODE_HEADER]: codeA },
    });
    expect(checkBefore.status).toBe(200);
    expect((await checkBefore.json()) as ProfileCheckResponse).toEqual({
      ok: true,
      exists: false,
      workoutsCount: 0,
    });

    // Пользователь A сохраняет тренировку и focusGoal
    const goalOlder: TrainingFocusGoal = {
      target: 'legs',
      periodWeeks: 6,
      startedAt: '2026-04-01T10:00:00.000Z',
      endsAt: '2026-05-13T10:00:00.000Z',
      weeklySetTarget: 14,
      updatedAt: '2026-04-02T10:00:00.000Z',
    };

    const pushA = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [SYNC_CODE_HEADER]: codeA,
      },
      body: JSON.stringify({
        workouts: [makeWorkout('wa-1', 'День ног A', '2026-04-02T10:00:00.000Z')],
        focusGoal: goalOlder,
      }),
    });
    expect(pushA.status).toBe(200);
    const pushAData = (await pushA.json()) as SyncPushResponse;
    expect(pushAData.applied.focusGoal).toBe(1);
    expect(pushAData.snapshot.focusGoal?.target).toBe('legs');

    // Проверка профиля A теперь показывает 1 тренировку
    const checkAfter = await fetch(`${srv.baseUrl}/api/profile/check`, {
      headers: { [SYNC_CODE_HEADER]: 'trk-aaaa-1111' },
    });
    expect(checkAfter.status).toBe(200);
    expect((await checkAfter.json()) as ProfileCheckResponse).toEqual({
      ok: true,
      exists: true,
      workoutsCount: 1,
    });

    // Профиль B полностью изолирован от A
    const bootstrapB = await fetch(`${srv.baseUrl}/api/sync/bootstrap`, {
      headers: { [SYNC_CODE_HEADER]: codeB },
    });
    expect(bootstrapB.status).toBe(200);
    const snapB = (await bootstrapB.json()) as TreckerDatabaseSnapshot;
    expect(snapB.workouts).toEqual([]);
    expect(snapB.focusGoal).toBeUndefined();

    // Legacy-запрос без X-Sync-Code также изолирован от A
    const legacyBootstrap = await fetch(`${srv.baseUrl}/api/sync/bootstrap`);
    expect(legacyBootstrap.status).toBe(200);
    const legacySnap = (await legacyBootstrap.json()) as TreckerDatabaseSnapshot;
    expect(legacySnap.workouts).toEqual([]);

    // Экспорт по ?syncCode= возвращает данные профиля A
    const exportA = await fetch(`${srv.baseUrl}/api/export?syncCode=${codeA}`);
    expect(exportA.status).toBe(200);
    const exportedA = (await exportA.json()) as TreckerDatabaseSnapshot;
    expect(exportedA.workouts).toHaveLength(1);
    expect(exportedA.focusGoal?.target).toBe('legs');

    // Более старый focusGoal не перезаписывает текущий
    const staleGoalPush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [SYNC_CODE_HEADER]: codeA,
      },
      body: JSON.stringify({
        focusGoal: {
          ...goalOlder,
          target: 'chest',
          updatedAt: '2026-04-01T08:00:00.000Z',
        },
      }),
    });
    const staleGoalData = (await staleGoalPush.json()) as SyncPushResponse;
    expect(staleGoalData.applied.focusGoal).toBe(0);
    expect(staleGoalData.snapshot.focusGoal?.target).toBe('legs');

    // Более свежий focusGoal побеждает
    const newerGoalPush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [SYNC_CODE_HEADER]: codeA,
      },
      body: JSON.stringify({
        focusGoal: {
          ...goalOlder,
          target: 'back',
          updatedAt: '2026-04-05T10:00:00.000Z',
        },
      }),
    });
    const newerGoalData = (await newerGoalPush.json()) as SyncPushResponse;
    expect(newerGoalData.applied.focusGoal).toBe(1);
    expect(newerGoalData.snapshot.focusGoal?.target).toBe('back');

    // Небезопасные коды / path traversal отклоняются с HTTP 400
    for (const badCode of ['../secret', 'foo/bar', 'bad code', 'a\\b']) {
      const badRes = await fetch(`${srv.baseUrl}/api/sync/bootstrap`, {
        headers: { [SYNC_CODE_HEADER]: badCode },
      });
      expect(badRes.status).toBe(400);
      const badBody = (await badRes.json()) as { ok: false; error: string };
      expect(badBody.ok).toBe(false);
      expect(/[А-Яа-яЁё]/.test(badBody.error)).toBe(true);
    }

    // Проверка CORS allow-headers включает X-Sync-Code
    const preflightRes = await fetch(`${srv.baseUrl}/api/sync/bootstrap`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://localhost',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': SYNC_CODE_HEADER,
      },
    });
    expect(preflightRes.status).toBe(204);
    expect(
      preflightRes.headers.get('access-control-allow-headers')?.toLowerCase(),
    ).toContain('x-sync-code');
  });

  it('sanitizes and syncs workout.feedback round-trip with clamping, muscle filtering, and note trimming', async () => {
    const srv = await startTestServer();
    const workout = makeWorkout('w-fb', 'Грудь и плечи', '2026-04-10T12:00:00.000Z');

    const pushRes = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workouts: [
          {
            ...workout,
            feedback: {
              energyLevel: 0,
              sessionFeel: 9,
              bodyReadiness: 3.6,
              painOrTightMuscles: ['shoulders', 'invalid_muscle', 'shoulders', 'chest'],
              note: '  Плечо слегка тянуло  ',
              submittedAt: '   ',
            },
          },
        ],
      }),
    });
    expect(pushRes.status).toBe(200);
    const pushData = (await pushRes.json()) as SyncPushResponse;
    expect(pushData.applied.workouts).toBe(1);
    expect(pushData.snapshot.workouts[0]?.feedback).toEqual({
      energyLevel: 1,
      sessionFeel: 5,
      bodyReadiness: 4,
      painOrTightMuscles: ['shoulders', 'chest'],
      note: 'Плечо слегка тянуло',
      submittedAt: workout.finishedAt,
    });

    // Некорректный feedback отклоняется с 400 и русским сообщением
    const invalidRes = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workouts: [
          {
            ...makeWorkout('w-fb-bad', 'Плохой отзыв', '2026-04-11T12:00:00.000Z'),
            feedback: {
              energyLevel: 'high',
              sessionFeel: 3,
              bodyReadiness: 3,
            },
          },
        ],
      }),
    });
    expect(invalidRes.status).toBe(400);
    const invalidBody = (await invalidRes.json()) as { ok: false; error: string };
    expect(invalidBody.ok).toBe(false);
    expect(/[А-Яа-яЁё]/.test(invalidBody.error)).toBe(true);

    // Повторное чтение через bootstrap сохраняет очищенный feedback
    const bootstrapRes = await fetch(`${srv.baseUrl}/api/sync/bootstrap`);
    const snapshot = (await bootstrapRes.json()) as TreckerDatabaseSnapshot;
    expect(snapshot.workouts[0]?.feedback?.note).toBe('Плечо слегка тянуло');
  });

  it('merges dailyCheckIns with LWW and tombstones, and isolates profiles', async () => {
    const srv = await startTestServer();
    const codeA = 'TRK-AAAA-1111';
    const codeB = 'TRK-BBBB-2222';

    const firstPush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [SYNC_CODE_HEADER]: codeA,
      },
      body: JSON.stringify({
        dailyCheckIns: [
          {
            id: 'ci-1',
            date: '2026-04-10',
            energyLevel: 0,
            bodyFeel: 8,
            sorenessLevel: 2,
            soreMuscles: ['quads', 'unknown_group', 'quads'],
            note: '  Хорошее утро  ',
            updatedAt: '2026-04-10T08:00:00.000Z',
          },
        ],
      }),
    });
    expect(firstPush.status).toBe(200);
    const firstData = (await firstPush.json()) as SyncPushResponse;
    expect(firstData.applied.dailyCheckIns).toBe(1);
    expect(firstData.snapshot.dailyCheckIns).toEqual([
      {
        id: 'ci-1',
        date: '2026-04-10',
        energyLevel: 1,
        bodyFeel: 5,
        sorenessLevel: 2,
        soreMuscles: ['quads'],
        note: 'Хорошее утро',
        updatedAt: '2026-04-10T08:00:00.000Z',
      },
    ]);

    // Более старый check-in игнорируется
    const stalePush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [SYNC_CODE_HEADER]: codeA,
      },
      body: JSON.stringify({
        dailyCheckIns: [
          {
            id: 'ci-1',
            date: '2026-04-10',
            energyLevel: 5,
            bodyFeel: 5,
            sorenessLevel: 1,
            updatedAt: '2026-04-09T08:00:00.000Z',
          },
        ],
      }),
    });
    const staleData = (await stalePush.json()) as SyncPushResponse;
    expect(staleData.applied.dailyCheckIns).toBe(0);
    expect(staleData.snapshot.dailyCheckIns?.[0]?.energyLevel).toBe(1);

    // Профиль B полностью изолирован
    const bootstrapB = await fetch(`${srv.baseUrl}/api/sync/bootstrap`, {
      headers: { [SYNC_CODE_HEADER]: codeB },
    });
    const snapB = (await bootstrapB.json()) as TreckerDatabaseSnapshot;
    expect(snapB.dailyCheckIns).toEqual([]);

    // Tombstone с более свежим updatedAt побеждает
    const deletedAt = '2026-04-11T09:00:00.000Z';
    const deletePush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [SYNC_CODE_HEADER]: codeA,
      },
      body: JSON.stringify({
        dailyCheckIns: [
          {
            id: 'ci-1',
            date: '2026-04-10',
            energyLevel: 3,
            bodyFeel: 3,
            sorenessLevel: 3,
            updatedAt: deletedAt,
            deletedAt,
          } satisfies DailyCheckIn,
        ],
      }),
    });
    const deleteData = (await deletePush.json()) as SyncPushResponse;
    expect(deleteData.applied.dailyCheckIns).toBe(1);
    expect(deleteData.snapshot.dailyCheckIns?.[0]?.deletedAt).toBe(deletedAt);
  });

  it('merges favorites with LWW, deduplicates IDs, and isolates profiles', async () => {
    const srv = await startTestServer();
    const codeA = 'TRK-AAAA-1111';
    const codeB = 'TRK-BBBB-2222';

    const pushA = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [SYNC_CODE_HEADER]: codeA,
      },
      body: JSON.stringify({
        favorites: {
          ids: [' bench ', 'squat', 'bench', '', 'deadlift'],
          updatedAt: '2026-04-10T10:00:00.000Z',
        },
      }),
    });
    expect(pushA.status).toBe(200);
    const dataA = (await pushA.json()) as SyncPushResponse;
    expect(dataA.applied.favorites).toBe(1);
    expect(dataA.snapshot.favorites).toEqual({
      ids: ['bench', 'squat', 'deadlift'],
      updatedAt: '2026-04-10T10:00:00.000Z',
    } satisfies FavoriteExercisesState);

    // Более старые favorites игнорируются
    const stalePush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [SYNC_CODE_HEADER]: codeA,
      },
      body: JSON.stringify({
        favorites: {
          ids: ['curl'],
          updatedAt: '2026-04-09T10:00:00.000Z',
        },
      }),
    });
    const staleData = (await stalePush.json()) as SyncPushResponse;
    expect(staleData.applied.favorites).toBe(0);
    expect(staleData.snapshot.favorites?.ids).toEqual(['bench', 'squat', 'deadlift']);

    // Более свежие favorites побеждают
    const newerPush = await fetch(`${srv.baseUrl}/api/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [SYNC_CODE_HEADER]: codeA,
      },
      body: JSON.stringify({
        favorites: {
          ids: ['pullup', 'pullup', 'dip'],
          updatedAt: '2026-04-11T10:00:00.000Z',
        },
      }),
    });
    const newerData = (await newerPush.json()) as SyncPushResponse;
    expect(newerData.applied.favorites).toBe(1);
    expect(newerData.snapshot.favorites).toEqual({
      ids: ['pullup', 'dip'],
      updatedAt: '2026-04-11T10:00:00.000Z',
    });

    // Профиль B изолирован
    const bootstrapB = await fetch(`${srv.baseUrl}/api/sync/bootstrap`, {
      headers: { [SYNC_CODE_HEADER]: codeB },
    });
    const snapB = (await bootstrapB.json()) as TreckerDatabaseSnapshot;
    expect(snapB.favorites).toBeUndefined();
  });

  it('imports legacy snapshots with sleepEntries and without sleepEntries cleanly', async () => {
    const srv = await startTestServer();

    // Legacy snapshot с sleepEntries и без dailyCheckIns/favorites
    const legacyWithSleep = {
      version: 1,
      updatedAt: '2026-04-01T10:00:00.000Z',
      workouts: [makeWorkout('w-legacy', 'Старая', '2026-04-01T10:00:00.000Z')],
      customExercises: [],
      templates: [],
      sleepEntries: [makeSleep('s-legacy', '2026-04-01', 430, '2026-04-01T10:00:00.000Z')],
    };

    const res1 = await fetch(`${srv.baseUrl}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'replace', snapshot: legacyWithSleep }),
    });
    expect(res1.status).toBe(200);
    const data1 = (await res1.json()) as { ok: true; snapshot: TreckerDatabaseSnapshot };
    expect(data1.snapshot.workouts).toHaveLength(1);
    expect(data1.snapshot.sleepEntries).toHaveLength(1);
    expect(data1.snapshot.dailyCheckIns).toEqual([]);
    expect(data1.snapshot.favorites).toBeUndefined();

    // Snapshot без sleepEntries (v1.5.0+)
    const modernWithoutSleep = {
      version: 1,
      updatedAt: '2026-04-12T10:00:00.000Z',
      workouts: [makeWorkout('w-modern', 'Новая', '2026-04-12T10:00:00.000Z')],
      customExercises: [],
      templates: [],
      dailyCheckIns: [
        {
          id: 'ci-m',
          date: '2026-04-12',
          energyLevel: 4,
          bodyFeel: 4,
          sorenessLevel: 2,
          updatedAt: '2026-04-12T08:00:00.000Z',
        },
      ],
      favorites: {
        ids: ['bench', 'bench'],
        updatedAt: '2026-04-12T09:00:00.000Z',
      },
    };

    const res2 = await fetch(`${srv.baseUrl}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'merge', snapshot: modernWithoutSleep }),
    });
    expect(res2.status).toBe(200);
    const data2 = (await res2.json()) as { ok: true; snapshot: TreckerDatabaseSnapshot };
    expect(data2.snapshot.workouts).toHaveLength(2);
    expect(data2.snapshot.sleepEntries).toHaveLength(1);
    expect(data2.snapshot.dailyCheckIns).toHaveLength(1);
    expect(data2.snapshot.favorites?.ids).toEqual(['bench']);

    const res3 = await fetch(`${srv.baseUrl}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'replace', snapshot: modernWithoutSleep }),
    });
    expect(res3.status).toBe(200);
    const data3 = (await res3.json()) as { ok: true; snapshot: TreckerDatabaseSnapshot };
    expect(data3.snapshot.sleepEntries).toEqual([]);
    expect(data3.snapshot.workouts).toHaveLength(1);
    expect(data3.snapshot.dailyCheckIns).toHaveLength(1);
    expect(data3.snapshot.favorites?.ids).toEqual(['bench']);
  });
});

describe('shouldStartServer', () => {
  const serverEntryPath = path.resolve('dist-server/index.js');
  const serverModuleUrl = pathToFileURL(serverEntryPath).href;

  it('возвращает true при прямом запуске через node dist-server/index.js', () => {
    expect(
      shouldStartServer({
        env: {},
        argv: [process.execPath, serverEntryPath],
        moduleUrl: serverModuleUrl,
      }),
    ).toBe(true);
  });

  it('возвращает true в PM2 fork mode через pm_exec_path', () => {
    expect(
      shouldStartServer({
        env: { pm_exec_path: serverEntryPath },
        argv: [
          process.execPath,
          '/usr/lib/node_modules/pm2/lib/ProcessContainerFork.js',
        ],
        moduleUrl: serverModuleUrl,
      }),
    ).toBe(true);
  });

  it('возвращает false при импорте из другого скрипта', () => {
    expect(
      shouldStartServer({
        env: { pm_exec_path: path.resolve('other-app/index.js') },
        argv: [process.execPath, path.resolve('other-script.js')],
        moduleUrl: serverModuleUrl,
      }),
    ).toBe(false);
  });

  it('возвращает false при VITEST=true или NODE_ENV=test даже если pm_exec_path совпадает', () => {
    expect(
      shouldStartServer({
        env: { VITEST: 'true', pm_exec_path: serverEntryPath },
        argv: [process.execPath, serverEntryPath],
        moduleUrl: serverModuleUrl,
      }),
    ).toBe(false);

    expect(
      shouldStartServer({
        env: { NODE_ENV: 'test', pm_exec_path: serverEntryPath },
        argv: [process.execPath, serverEntryPath],
        moduleUrl: serverModuleUrl,
      }),
    ).toBe(false);
  });
});
