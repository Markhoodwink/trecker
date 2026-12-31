import { describe, expect, it, vi } from 'vitest';
import type { DailyCheckIn, WorkoutSession } from '../../shared/types';
import { BUILT_IN_EXERCISES, findExerciseById } from '../data/exercises';
import { computeSmartOverview } from './analytics';
import { analyzePeriodization } from './periodization';
import {
  buildAiStatsPayload,
  buildExportFilename,
  formatAiStatsJson,
  formatAiStatsMarkdown,
  resolveExportDateRange,
} from './aiStatsExport';
import {
  checkForGitHubUpdate,
  compareSemver,
  formatBytesRu,
} from './appUpdater';

const NOW = new Date(2026, 11, 28, 12, 0, 0);

function makeWorkoutAt(
  id: string,
  y: number,
  m: number,
  d: number,
  title: string,
  weightKg: number,
  reps: number,
): WorkoutSession {
  const iso = new Date(y, m - 1, d, 12, 0, 0).toISOString();
  return {
    id,
    title,
    startedAt: iso,
    finishedAt: iso,
    updatedAt: iso,
    exercises: [
      {
        id: `${id}-ex`,
        exerciseId: 'incline-dumbbell-curl',
        sets: [
          { id: `${id}-w`, weightKg: 8, reps: 15, rir: 4, isWarmup: true, completed: true },
          { id: `${id}-s1`, weightKg, reps, rir: 2, isWarmup: false, completed: true },
          { id: `${id}-s2`, weightKg, reps, rir: 1, isWarmup: false, completed: true },
          { id: `${id}-u`, weightKg: 99, reps: 10, rir: 0, isWarmup: false, completed: false },
        ],
      },
    ],
  };
}

describe('База упражнений v1.6.0', () => {
  it('исправлено название сгибания рук с гантелями стоя с сохранением ID', () => {
    const ex = findExerciseById(BUILT_IN_EXERCISES, 'incline-dumbbell-curl');
    expect(ex).toBeDefined();
    expect(ex?.name).toBe('Сгибание рук с гантелями стоя');
  });

  it('разделяет нагрузку плеч (махи в стороны) и задней дельты (тяга косички в блоке)', () => {
    const facePull = findExerciseById(BUILT_IN_EXERCISES, 'cable-face-pull');
    expect(facePull).toBeDefined();
    expect(facePull?.name).toContain('Тяга косички');
    expect(facePull?.primaryMuscles).toEqual(['rear_delts']);

    const iso = NOW.toISOString();
    const lateralOnly: WorkoutSession[] = [
      {
        id: 'w-lat',
        title: 'Махи',
        startedAt: iso,
        finishedAt: iso,
        updatedAt: iso,
        exercises: [
          {
            id: 'e-lat',
            exerciseId: 'dumbbell-lateral-raise',
            sets: [
              { id: 's1', weightKg: 10, reps: 15, rir: 1, isWarmup: false, completed: true },
              { id: 's2', weightKg: 10, reps: 15, rir: 1, isWarmup: false, completed: true },
              { id: 's3', weightKg: 10, reps: 15, rir: 1, isWarmup: false, completed: true },
            ],
          },
        ],
      },
    ];
    const latOverview = computeSmartOverview(lateralOnly, BUILT_IN_EXERCISES, NOW);
    expect(latOverview.muscles.shoulders.fatigueScore).toBeGreaterThan(0);
    expect(latOverview.muscles.rear_delts.status).toBe('fresh');
    expect(latOverview.muscles.rear_delts.fatigueScore).toBe(0);

    const facePullOnly: WorkoutSession[] = [
      {
        id: 'w-fp',
        title: 'Задняя дельта',
        startedAt: iso,
        finishedAt: iso,
        updatedAt: iso,
        exercises: [
          {
            id: 'e-fp',
            exerciseId: 'cable-face-pull',
            sets: [
              { id: 's1', weightKg: 25, reps: 15, rir: 1, isWarmup: false, completed: true },
              { id: 's2', weightKg: 25, reps: 15, rir: 1, isWarmup: false, completed: true },
              { id: 's3', weightKg: 25, reps: 15, rir: 1, isWarmup: false, completed: true },
            ],
          },
        ],
      },
    ];
    const fpOverview = computeSmartOverview(facePullOnly, BUILT_IN_EXERCISES, NOW);
    expect(fpOverview.muscles.rear_delts.fatigueScore).toBeGreaterThan(0);
    expect(fpOverview.muscles.shoulders.status).toBe('fresh');
    expect(fpOverview.muscles.shoulders.fatigueScore).toBe(0);
  });
});

describe('aiStatsExport', () => {
  const workouts: WorkoutSession[] = [
    makeWorkoutAt('w-old', 2026, 11, 1, 'Старая тренировка', 12, 10),
    makeWorkoutAt('w-recent-1', 2026, 12, 23, 'Руки А', 14, 10),
    makeWorkoutAt('w-recent-2', 2026, 12, 27, 'Руки Б', 16, 10),
  ];

  const checkIns: DailyCheckIn[] = [
    {
      id: 'ci-old',
      date: '2026-11-01',
      energyLevel: 3,
      bodyFeel: 3,
      sorenessLevel: 2,
      updatedAt: '2026-11-01T09:00:00.000Z',
    },
    {
      id: 'ci-new',
      date: '2026-12-27',
      energyLevel: 4,
      bodyFeel: 4,
      sorenessLevel: 2,
      soreMuscles: ['biceps'],
      note: 'Бодрое утро',
      updatedAt: '2026-12-27T09:00:00.000Z',
    },
  ];

  it('фильтрует тренировки и чек-ины по периоду 7d, custom и all, исключая разминку', () => {
    const overview = computeSmartOverview(workouts, BUILT_IN_EXERCISES, NOW);
    const periodization = analyzePeriodization(workouts, BUILT_IN_EXERCISES, checkIns, NOW);

    const range7d = resolveExportDateRange('7d', '', '', NOW);
    const payload7d = buildAiStatsPayload({
      workouts,
      dailyCheckIns: checkIns,
      allExercises: BUILT_IN_EXERCISES,
      muscles: overview.muscles,
      periodization,
      focusGoal: {
        target: 'arms',
        periodWeeks: 6,
        startedAt: '2026-12-01T00:00:00.000Z',
        weeklySetTarget: 14,
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      range: range7d,
      now: NOW,
    });

    expect(payload7d.schemaVersion).toBe(2);
    expect(payload7d.summary.workoutsCount).toBe(2);
    expect(payload7d.summary.workingSets).toBe(4);
    expect(payload7d.summary.warmupSetsCount).toBe(2);
    expect(payload7d.summary.incompleteSetsCount).toBe(2);
    expect(payload7d.summary.tonnageKg).toBe(14 * 10 * 2 + 16 * 10 * 2);
    expect(payload7d.summary.checkInsCount).toBe(1);
    expect(payload7d.summary.nearFailureSets).toBe(2);
    expect(payload7d.summary.rirDistribution).toEqual({ rir0: 0, rir1: 2, rir2: 2, rir3: 0, rir4Plus: 0 });
    expect(payload7d.summary.personalRecordsCount).toBe(2);
    expect(payload7d.frequency.periodDays).toBe(7);
    expect(payload7d.frequency.avgDaysBetweenWorkouts).toBe(4);
    expect(payload7d.focusGoal?.targetLabelRu).toBe('Руки');
    expect(payload7d.periodization.weeklyPoints).toHaveLength(8);
    expect(payload7d.analyticsConfig.fatigue.baseFatiguePerSet).toBeGreaterThan(0);
    expect(payload7d.analyticsConfig.intensity.lightThreshold).toBeGreaterThan(0);
    expect(payload7d.exercises[0]?.e1RmDeltaKg).toBeGreaterThan(0);
    expect(payload7d.exercises[0]?.sessionHistory).toHaveLength(2);
    expect(payload7d.workouts[1]?.intensityScore).toBeGreaterThan(0);
    expect(payload7d.workouts[1]?.exercises[0]?.sets).toHaveLength(4);
    expect(payload7d.subjectiveSummary.topSoreMuscles[0]).toEqual({ labelRu: 'Бицепс', count: 1 });

    const md = formatAiStatsMarkdown(payload7d);
    expect(md).toContain('# Отчёт по тренировкам (Последние 7 дней)');
    expect(md).toContain('Сгибание рук с гантелями стоя');
    expect(md).toContain('Руки Б');
    expect(md).toContain('Бодрое утро');
    expect(md).toContain('Распределение RIR:');
    expect(md).toContain('Параметры текущего алгоритма анализа');
    expect(md).toContain('Динамика по неделям:');
    expect(md).toContain('Субъективное восстановление');
    expect(md).not.toContain('Старая тренировка');

    const json = formatAiStatsJson(payload7d);
    const parsedJson = JSON.parse(json);
    expect(parsedJson.summary.workoutsCount).toBe(2);
    expect(parsedJson.schemaVersion).toBe(2);
    expect(parsedJson.analyticsConfig.fatigue.decayTimeConstantHours).toBe(38);
    expect(buildExportFilename(range7d, 'markdown')).toBe('trecker-stats-2026-12-22_2026-12-28.md');
    expect(buildExportFilename(range7d, 'json')).toBe('trecker-stats-2026-12-22_2026-12-28.json');

    // Сравнение с прошлым аналогичным периодом при наличии тренировки до окна
    const rangeWithPrev = resolveExportDateRange('custom', '2026-12-27', '2026-12-30', NOW);
    const payloadWithPrev = buildAiStatsPayload({
      workouts,
      dailyCheckIns: checkIns,
      allExercises: BUILT_IN_EXERCISES,
      muscles: overview.muscles,
      periodization,
      range: rangeWithPrev,
      now: NOW,
    });
    expect(payloadWithPrev.previousPeriodComparison?.workoutsCount).toBe(1);
    expect(payloadWithPrev.previousPeriodComparison?.workingSets).toBe(2);

    // Custom range с перепутанными границами автоматически выравнивается
    const customRange = resolveExportDateRange('custom', '2026-12-28', '2026-11-01', NOW);
    expect(customRange.fromDateKey).toBe('2026-11-01');
    expect(customRange.toDateKey).toBe('2026-12-28');

    const allRange = resolveExportDateRange('all', '', '', NOW);
    const payloadAll = buildAiStatsPayload({
      workouts,
      dailyCheckIns: checkIns,
      allExercises: BUILT_IN_EXERCISES,
      muscles: overview.muscles,
      periodization,
      range: allRange,
      now: NOW,
    });
    expect(payloadAll.summary.workoutsCount).toBe(3);
  });
});

describe('appUpdater', () => {
  it('корректно сравнивает semver-версии и форматирует размер файла', () => {
    expect(compareSemver('1.6.0', '1.5.2')).toBeGreaterThan(0);
    expect(compareSemver('v1.6.0', '1.6.0')).toBe(0);
    expect(compareSemver('2.0.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareSemver('1.5.1', '1.5.2')).toBeLessThan(0);
    expect(formatBytesRu(4 * 1024 * 1024 + 200 * 1024)).toBe('4,2 МБ');
  });

  it('обнаруживает новый релиз с APK-файлом, актуальную версию и сетевую ошибку', async () => {
    const fetchAvailable = vi.fn<typeof fetch>().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            tag_name: 'v1.7.0',
            html_url: 'https://github.com/Markhoodwink/trecker/releases/tag/v1.7.0',
            published_at: '2026-12-29T10:00:00Z',
            body: 'Новые улучшения',
            assets: [
              {
                name: 'trecker-v1.7.0-android.apk',
                browser_download_url:
                  'https://github.com/Markhoodwink/trecker/releases/download/v1.7.0/trecker-v1.7.0-android.apk',
                size: 5_242_880,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    );

    const resUpd = await checkForGitHubUpdate('1.6.0', fetchAvailable);
    expect(resUpd.ok).toBe(true);
    if (resUpd.ok) {
      expect(resUpd.info.hasUpdate).toBe(true);
      expect(resUpd.info.latestVersion).toBe('1.7.0');
      expect(resUpd.info.apkName).toBe('trecker-v1.7.0-android.apk');
      expect(resUpd.info.downloadUrl).toContain('.apk');
    }

    const resSame = await checkForGitHubUpdate('1.7.0', fetchAvailable);
    expect(resSame.ok).toBe(true);
    if (resSame.ok) {
      expect(resSame.info.hasUpdate).toBe(false);
    }

    const fetchOffline = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'));
    const resErr = await checkForGitHubUpdate('1.6.0', fetchOffline);
    expect(resErr.ok).toBe(false);
    if (!resErr.ok) {
      expect(resErr.error).toContain('Нет связи с GitHub');
    }
  });
});
