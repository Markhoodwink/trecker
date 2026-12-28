import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_EXERCISE_POSES,
  ALL_MUSCLE_GROUPS,
  type ExerciseInputMode,
  type SleepEntry,
  type WorkoutSession,
} from '../../shared/types';
import {
  BUILT_IN_EXERCISES,
  findExerciseById,
  getAllExercises,
} from '../data/exercises';
import {
  CANONICAL_POSE_IMAGES,
  resolveExerciseImageAsset,
  resolveExerciseImageUrl,
} from '../data/exerciseImages';
import { BUILT_IN_TEMPLATES } from '../data/templates';
import {
  calculateE1RmKg,
  computeSmartOverview,
  getExerciseLastSession,
  getExercisePersonalBests,
  getExerciseProgressSeries,
  getLastExercisePerformance,
  getTemplatesForMuscle,
  getWeeklyOverviewMetrics,
  getWorkoutPersonalRecords,
  isSetPersonalRecord,
} from './analytics';
import {
  formatDateRu,
  formatDaysAgoRu,
  formatDurationMinRu,
  formatSetBriefRu,
  formatTonnageKg,
  formatWeightKg,
} from './format';

const NOW = new Date('2026-12-27T12:00:00.000Z');

function hoursBeforeNow(hours: number): string {
  return new Date(NOW.getTime() - hours * 3_600_000).toISOString();
}

function makeWorkout(
  id: string,
  hoursAgo: number,
  exercises: WorkoutSession['exercises'],
  deletedAt?: string,
): WorkoutSession {
  const finishedAt = hoursBeforeNow(hoursAgo);
  return {
    id,
    title: 'Тренировка',
    startedAt: hoursBeforeNow(hoursAgo + 1),
    finishedAt,
    exercises,
    updatedAt: finishedAt,
    deletedAt,
  };
}

describe('База упражнений и шаблонов', () => {
  it('содержит 65 упражнений с уникальными ID, всеми 12 мышцами, 40 позами и 3 режимами', () => {
    expect(BUILT_IN_EXERCISES.length).toBeGreaterThanOrEqual(60);
    expect(BUILT_IN_EXERCISES.length).toBe(65);

    const ids = new Set(BUILT_IN_EXERCISES.map((ex) => ex.id));
    expect(ids.size).toBe(BUILT_IN_EXERCISES.length);

    for (const muscle of ALL_MUSCLE_GROUPS) {
      const count = BUILT_IN_EXERCISES.filter((ex) =>
        ex.primaryMuscles.includes(muscle),
      ).length;
      expect(count).toBeGreaterThanOrEqual(3);
      if (!['forearms', 'calves', 'abs'].includes(muscle)) {
        expect(count).toBeGreaterThanOrEqual(4);
      }
    }

    const usedPoses = new Set(BUILT_IN_EXERCISES.map((ex) => ex.pose));
    expect(ALL_EXERCISE_POSES).toHaveLength(40);
    for (const pose of ALL_EXERCISE_POSES) {
      expect(usedPoses.has(pose)).toBe(true);
    }

    expect(findExerciseById(BUILT_IN_EXERCISES, 'bulgarian-split-squat')?.pose).toBe(
      'bulgarian_split_squat',
    );
    expect(findExerciseById(BUILT_IN_EXERCISES, 'dumbbell-walking-lunge')?.pose).toBe(
      'lunge_dumbbell',
    );
    expect(findExerciseById(BUILT_IN_EXERCISES, 'hack-squat')?.pose).toBe('hack_squat');
    expect(findExerciseById(BUILT_IN_EXERCISES, 'leg-press')?.pose).toBe('leg_press');

    const usedModes = new Set<ExerciseInputMode>(
      BUILT_IN_EXERCISES.map((ex) => ex.inputMode),
    );
    expect(usedModes.has('weighted')).toBe(true);
    expect(usedModes.has('bodyweight')).toBe(true);
    expect(usedModes.has('assisted')).toBe(true);

    // Нет эмодзи и восклицательных знаков в названиях и оборудовании
    for (const ex of BUILT_IN_EXERCISES) {
      expect(ex.name.includes('!')).toBe(false);
      expect(ex.equipmentLabel.includes('!')).toBe(false);
    }
  });

  it('все 5 встроенных шаблонов ссылаются на существующие упражнения', () => {
    expect(BUILT_IN_TEMPLATES).toHaveLength(5);
    const all = getAllExercises([]);

    for (const tpl of BUILT_IN_TEMPLATES) {
      expect(tpl.isBuiltIn).toBe(true);
      expect(tpl.updatedAt).toBe('2026-01-01T00:00:00.000Z');
      expect(tpl.items).toHaveLength(6);
      for (const item of tpl.items) {
        expect(findExerciseById(all, item.exerciseId)).toBeDefined();
      }
    }
  });

  it('getAllExercises исключает удалённые пользовательские упражнения', () => {
    const combined = getAllExercises([
      {
        id: 'custom-active',
        name: 'Свой жим',
        primaryMuscles: ['chest'],
        secondaryMuscles: ['triceps'],
        inputMode: 'weighted',
        pose: 'bench_flat',
        equipmentLabel: 'Тренажёр',
        defaultWeightStep: 2.5,
        isCustom: true,
        updatedAt: NOW.toISOString(),
      },
      {
        id: 'custom-deleted',
        name: 'Удалённое',
        primaryMuscles: ['back'],
        secondaryMuscles: [],
        inputMode: 'weighted',
        pose: 'row_cable',
        equipmentLabel: 'Тренажёр',
        defaultWeightStep: 5,
        isCustom: true,
        updatedAt: NOW.toISOString(),
        deletedAt: NOW.toISOString(),
      },
    ]);
    expect(combined).toHaveLength(66);
    expect(findExerciseById(combined, 'custom-active')).toBeDefined();
    expect(findExerciseById(combined, 'custom-deleted')).toBeUndefined();
  });

  it('все 40 канонических поз, все 62 упражнения и 3D-карта тела имеют реальные локальные файлы', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    const bodyMapPath = path.join(publicDir, 'body-map-base.png');
    expect(fs.existsSync(bodyMapPath)).toBe(true);
    expect(fs.statSync(bodyMapPath).size).toBeGreaterThan(10_000);

    // Пользовательский URL имеет приоритет
    expect(
      resolveExerciseImageUrl('barbell-bench-press', '  https://example.com/bench.webp  '),
    ).toBe('https://example.com/bench.webp');

    // Все 40 канонических поз
    for (const pose of ALL_EXERCISE_POSES) {
      const asset = CANONICAL_POSE_IMAGES[pose];
      expect(asset).toBeDefined();
      expect(['light', 'dark']).toContain(asset.surfaceTone);
      expect(asset.url.startsWith('/exercises/')).toBe(true);

      const filePath = path.join(publicDir, asset.url.replace(/^\//, ''));
      expect(fs.existsSync(filePath), `missing file for pose ${pose}: ${filePath}`).toBe(true);
      expect(fs.statSync(filePath).size).toBeGreaterThan(3072);
    }

    // Все 62 встроенных упражнения
    for (const ex of BUILT_IN_EXERCISES) {
      const asset = resolveExerciseImageAsset(ex.id, ex.imageUrl, ex.pose);
      expect(asset, `missing asset for exercise ${ex.id}`).not.toBeNull();
      const urlById = resolveExerciseImageUrl(ex.id);
      expect(urlById, `missing url by id for exercise ${ex.id}`).not.toBeNull();
      expect(urlById?.startsWith('/exercises/')).toBe(true);

      const urlFull = resolveExerciseImageUrl(ex.id, ex.imageUrl, ex.pose);
      expect(urlFull).toBe(urlById);

      const filePath = path.join(publicDir, urlById!.replace(/^\//, ''));
      expect(fs.existsSync(filePath), `missing file for exercise ${ex.id}: ${filePath}`).toBe(true);
      expect(fs.statSync(filePath).size).toBeGreaterThan(3072);
    }
  });
});

describe('Форматирование', () => {
  it('корректно форматирует вес, тоннаж, длительность, даты и подходы', () => {
    expect(formatWeightKg(80)).toBe('80');
    expect(formatWeightKg(82.5)).toBe('82.5');
    expect(formatTonnageKg(4250)).toBe('4 250 кг');
    expect(formatDurationMinRu(450)).toBe('7 ч 30 мин');
    expect(formatDurationMinRu(60)).toBe('1 ч');
    expect(formatDurationMinRu(45)).toBe('45 мин');
    expect(formatDateRu('2026-12-27')).toContain('27 дек.');
    expect(formatDaysAgoRu(null)).toBe('Не было');
    expect(formatDaysAgoRu(0)).toBe('Сегодня');
    expect(formatDaysAgoRu(1)).toBe('Вчера');
    expect(formatDaysAgoRu(4)).toBe('4 дн. назад');

    expect(
      formatSetBriefRu(
        { weightKg: 80, reps: 8, rir: 1, isWarmup: false },
        'weighted',
      ),
    ).toBe('80 × 8 · RIR 1');
    expect(
      formatSetBriefRu(
        { weightKg: 80, reps: 8, rir: 4, isWarmup: false },
        'weighted',
      ),
    ).toBe('80 × 8 · RIR 4+');
    expect(
      formatSetBriefRu(
        { weightKg: 0, reps: 12, rir: 1, isWarmup: false },
        'bodyweight',
      ),
    ).toBe('12 повт · RIR 1');
    expect(
      formatSetBriefRu(
        { weightKg: 15, reps: 8, rir: 1, isWarmup: false },
        'bodyweight',
      ),
    ).toBe('+15 кг × 8 · RIR 1');
    expect(
      formatSetBriefRu(
        { weightKg: 25, reps: 10, rir: 2, isWarmup: false },
        'assisted',
      ),
    ).toBe('−25 кг × 10 · RIR 2');
  });
});

describe('Аналитика тренировок и восстановления', () => {
  it('calculateE1RmKg использует формулу Эпли и отсекает некорректные значения', () => {
    expect(calculateE1RmKg(100, 10)).toBe(133.3);
    expect(calculateE1RmKg(80, 5)).toBe(93.3);
    expect(calculateE1RmKg(0, 10)).toBeNull();
    expect(calculateE1RmKg(80, 0)).toBeNull();
  });

  it('полностью исключает разминочные и незавершённые подходы, а также удалённые тренировки', () => {
    const workouts: WorkoutSession[] = [
      makeWorkout('w1', 12, [
        {
          id: 'log-1',
          exerciseId: 'barbell-bench-press',
          sets: [
            { id: 's1', weightKg: 100, reps: 10, rir: 0, isWarmup: true, completed: true },
            { id: 's2', weightKg: 80, reps: 8, rir: 2, isWarmup: false, completed: true },
            { id: 's3', weightKg: 120, reps: 5, rir: 0, isWarmup: false, completed: false },
          ],
        },
      ]),
      makeWorkout(
        'w-deleted',
        6,
        [
          {
            id: 'log-del',
            exerciseId: 'barbell-bench-press',
            sets: [
              { id: 'sd', weightKg: 150, reps: 10, rir: 0, isWarmup: false, completed: true },
            ],
          },
        ],
        NOW.toISOString(),
      ),
    ];

    const overview = computeSmartOverview(workouts, BUILT_IN_EXERCISES, [], NOW);
    expect(overview.workouts7d).toBe(1);
    expect(overview.workingSets7d).toBe(1);
    expect(overview.tonnage7dKg).toBe(640);
    expect(overview.muscles.chest.stats7d.workingSets).toBe(1);
    expect(overview.muscles.chest.stats7d.bestE1RmKg).toBe(101.3);

    const series = getExerciseProgressSeries(workouts, 'barbell-bench-press', 'weighted');
    expect(series).toHaveLength(1);
    expect(series[0].tonnageKg).toBe(640);
    expect(series[0].maxWeightKg).toBe(80);
  });

  it('подходы с RIR 0 дают больше усталости, чем подходы с RIR 3', () => {
    const rir0Workout = makeWorkout('w-rir0', 8, [
      {
        id: 'l0',
        exerciseId: 'barbell-bench-press',
        sets: [
          { id: 'a1', weightKg: 80, reps: 8, rir: 0, isWarmup: false, completed: true },
          { id: 'a2', weightKg: 80, reps: 8, rir: 0, isWarmup: false, completed: true },
          { id: 'a3', weightKg: 80, reps: 8, rir: 0, isWarmup: false, completed: true },
        ],
      },
    ]);

    const rir3Workout = makeWorkout('w-rir3', 8, [
      {
        id: 'l3',
        exerciseId: 'barbell-bench-press',
        sets: [
          { id: 'b1', weightKg: 80, reps: 8, rir: 3, isWarmup: false, completed: true },
          { id: 'b2', weightKg: 80, reps: 8, rir: 3, isWarmup: false, completed: true },
          { id: 'b3', weightKg: 80, reps: 8, rir: 3, isWarmup: false, completed: true },
        ],
      },
    ]);

    const o0 = computeSmartOverview([rir0Workout], BUILT_IN_EXERCISES, [], NOW);
    const o3 = computeSmartOverview([rir3Workout], BUILT_IN_EXERCISES, [], NOW);
    expect(o0.muscles.chest.fatigueScore).toBeGreaterThan(
      o3.muscles.chest.fatigueScore,
    );
  });

  it('обнаруживает вес тяжелее 4-недельной базы (>= 1.05x) и усиливает усталость', () => {
    const baselineWorkout = makeWorkout('w-base', 24 * 12, [
      {
        id: 'lb',
        exerciseId: 'barbell-back-squat',
        sets: [
          { id: 'b1', weightKg: 100, reps: 8, rir: 2, isWarmup: false, completed: true },
          { id: 'b2', weightKg: 100, reps: 8, rir: 2, isWarmup: false, completed: true },
        ],
      },
    ]);

    const heavierWorkout = makeWorkout('w-heavy', 10, [
      {
        id: 'lh',
        exerciseId: 'barbell-back-squat',
        sets: [
          { id: 'h1', weightKg: 110, reps: 8, rir: 2, isWarmup: false, completed: true },
          { id: 'h2', weightKg: 110, reps: 8, rir: 2, isWarmup: false, completed: true },
          { id: 'h3', weightKg: 110, reps: 8, rir: 2, isWarmup: false, completed: true },
        ],
      },
    ]);

    const withBaseline = computeSmartOverview(
      [baselineWorkout, heavierWorkout],
      BUILT_IN_EXERCISES,
      [],
      NOW,
    );
    const withoutBaseline = computeSmartOverview(
      [heavierWorkout],
      BUILT_IN_EXERCISES,
      [],
      NOW,
    );

    expect(withBaseline.muscles.quads.heavierThanBaseline).toBe(true);
    expect(withoutBaseline.muscles.quads.heavierThanBaseline).toBe(false);
    expect(withBaseline.muscles.quads.fatigueScore).toBeGreaterThan(
      withoutBaseline.muscles.quads.fatigueScore,
    );
  });

  it('затухание усталости зависит только от нагрузки, RIR и времени без влияния сна', () => {
    const recentWorkout = makeWorkout('w-recent', 12, [
      {
        id: 'ls-r',
        exerciseId: 'barbell-bench-press',
        sets: [
          { id: 'r1', weightKg: 90, reps: 8, rir: 1, isWarmup: false, completed: true },
          { id: 'r2', weightKg: 90, reps: 8, rir: 1, isWarmup: false, completed: true },
          { id: 'r3', weightKg: 90, reps: 8, rir: 1, isWarmup: false, completed: true },
          { id: 'r4', weightKg: 90, reps: 8, rir: 1, isWarmup: false, completed: true },
        ],
      },
    ]);
    const olderWorkout = makeWorkout('w-old', 48, recentWorkout.exercises);

    const legacyLowSleep: SleepEntry[] = [
      { id: 'sl1', date: '2026-12-27', durationMin: 300, source: 'manual', updatedAt: NOW.toISOString() },
      { id: 'sl2', date: '2026-12-26', durationMin: 320, source: 'manual', updatedAt: NOW.toISOString() },
    ];
    const legacyGoodSleep: SleepEntry[] = [
      { id: 'sg1', date: '2026-12-27', durationMin: 540, source: 'manual', updatedAt: NOW.toISOString() },
    ];

    const overviewNoSleep = computeSmartOverview([recentWorkout], BUILT_IN_EXERCISES, NOW);
    const overviewLow = computeSmartOverview([recentWorkout], BUILT_IN_EXERCISES, legacyLowSleep, NOW);
    const overviewGood = computeSmartOverview([recentWorkout], BUILT_IN_EXERCISES, legacyGoodSleep, NOW);
    const overviewOlder = computeSmartOverview([olderWorkout], BUILT_IN_EXERCISES, NOW);

    expect(overviewLow.sleep).toBeUndefined();
    expect(overviewNoSleep.sleep).toBeUndefined();
    expect(overviewLow.muscles.chest.sleepPenaltyApplied).toBe(false);
    expect(overviewGood.muscles.chest.sleepPenaltyApplied).toBe(false);
    expect(overviewNoSleep.muscles.chest.sleepPenaltyApplied).toBe(false);
    expect(overviewLow.muscles.chest.fatigueScore).toBe(overviewNoSleep.muscles.chest.fatigueScore);
    expect(overviewGood.muscles.chest.fatigueScore).toBe(overviewNoSleep.muscles.chest.fatigueScore);
    expect(overviewLow.headlineRu).not.toContain('недосып');
    expect(overviewNoSleep.muscles.chest.fatigueScore).toBeGreaterThan(
      overviewOlder.muscles.chest.fatigueScore,
    );
  });

  it('getLastExercisePerformance возвращает подсказку и предзаполнение из последней сессии', () => {
    const emptyHint = getLastExercisePerformance([], 'barbell-bench-press', 'weighted');
    expect(emptyHint.lastTrainedAt).toBeNull();
    expect(emptyHint.prefillWeightKg).toBe(0);
    expect(emptyHint.prefillReps).toBe(10);
    expect(emptyHint.prefillRir).toBe(2);

    const workouts: WorkoutSession[] = [
      makeWorkout('w-old', 100, [
        {
          id: 'lo',
          exerciseId: 'barbell-bench-press',
          sets: [
            { id: 'so', weightKg: 75, reps: 8, rir: 2, isWarmup: false, completed: true },
          ],
        },
      ]),
      makeWorkout('w-new', 20, [
        {
          id: 'ln',
          exerciseId: 'barbell-bench-press',
          sets: [
            { id: 'sw', weightKg: 40, reps: 12, rir: 4, isWarmup: true, completed: true },
            { id: 'sn', weightKg: 80, reps: 8, rir: 1, isWarmup: false, completed: true },
          ],
        },
      ]),
    ];

    const hint = getLastExercisePerformance(workouts, 'barbell-bench-press', 'weighted');
    expect(hint.lastSessionLabel).toBe('Прошлый раз: 80 × 8 · RIR 1');
    expect(hint.targetHint).toBe(
      'Хорошая рабочая интенсивность — повтори вес или добавь повтор.',
    );
    expect(hint.prefillWeightKg).toBe(80);
    expect(hint.prefillReps).toBe(8);
    expect(hint.prefillRir).toBe(1);
  });

  it('getWeeklyOverviewMetrics возвращает нули и серию 0 для пустой истории', () => {
    const empty = getWeeklyOverviewMetrics([], NOW);
    expect(empty.workoutsCount).toBe(0);
    expect(empty.weeklyTarget).toBe(4);
    expect(empty.dailyWorkingSets).toHaveLength(7);
    expect(empty.dailyWorkingSets[6].isToday).toBe(true);
    expect(empty.dailyWorkingSets.every((d) => d.sets === 0)).toBe(true);
    expect(empty.dailyTonnage).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(empty.totalSets).toBe(0);
    expect(empty.totalTonnageKg).toBe(0);
    expect(empty.streakWeeks).toBe(0);
  });

  it('getWeeklyOverviewMetrics считает 7-дневные столбцы и тоннаж без разминок, незавершённых, удалённых и гравитрона', () => {
    const localNow = new Date(2026, 11, 27, 15, 0, 0); // Вс, 27 дек. 2026
    const isoAtDaysAgo = (daysAgo: number) =>
      new Date(2026, 11, 27 - daysAgo, 12, 0, 0).toISOString();

    const makeLocalWorkout = (
      id: string,
      daysAgo: number,
      exercises: WorkoutSession['exercises'],
      deletedAt?: string,
    ): WorkoutSession => {
      const finishedAt = isoAtDaysAgo(daysAgo);
      return {
        id,
        title: 'Тренировка',
        startedAt: finishedAt,
        finishedAt,
        exercises,
        updatedAt: finishedAt,
        deletedAt,
      };
    };

    const workouts: WorkoutSession[] = [
      makeLocalWorkout('w-today', 0, [
        {
          id: 'l1',
          exerciseId: 'barbell-bench-press',
          sets: [
            { id: 'w1', weightKg: 60, reps: 10, rir: 3, isWarmup: true, completed: true },
            { id: 'w2', weightKg: 80, reps: 8, rir: 2, isWarmup: false, completed: true },
            { id: 'w3', weightKg: 100, reps: 5, rir: 1, isWarmup: false, completed: false },
          ],
        },
        {
          id: 'l2',
          exerciseId: 'gravitron-pullup',
          sets: [
            { id: 'a1', weightKg: 30, reps: 10, rir: 2, isWarmup: false, completed: true },
          ],
        },
      ]),
      makeLocalWorkout('w-2d', 2, [
        {
          id: 'l3',
          exerciseId: 'barbell-back-squat',
          sets: [
            { id: 'q1', weightKg: 100, reps: 5, rir: 1, isWarmup: false, completed: true },
          ],
        },
      ]),
      makeLocalWorkout(
        'w-del',
        1,
        [
          {
            id: 'ld',
            exerciseId: 'barbell-bench-press',
            sets: [
              { id: 'sd', weightKg: 120, reps: 10, rir: 0, isWarmup: false, completed: true },
            ],
          },
        ],
        isoAtDaysAgo(0),
      ),
    ];

    const metrics = getWeeklyOverviewMetrics(workouts, localNow);
    expect(metrics.workoutsCount).toBe(2);
    expect(metrics.totalSets).toBe(3); // 1 жим + 1 гравитрон + 1 присед
    expect(metrics.totalTonnageKg).toBe(1140); // 640 + 0 + 500
    expect(metrics.dailyWorkingSets[6].sets).toBe(2);
    expect(metrics.dailyTonnage[6]).toBe(640);
    expect(metrics.dailyWorkingSets[4].sets).toBe(1);
    expect(metrics.dailyTonnage[4]).toBe(500);
    expect(metrics.dailyWorkingSets[5].sets).toBe(0);
    expect(metrics.dailyTonnage[5]).toBe(0);
    expect(metrics.dailyWorkingSets[6].label).toBe('Вс');
    expect(metrics.streakWeeks).toBe(1);
  });

  it('getWeeklyOverviewMetrics честно считает streakWeeks для подряд идущих и прерванной серии', () => {
    const localNow = new Date(2026, 11, 27, 15, 0, 0); // Вс, неделя 21-27 дек.
    const makeOnDate = (id: string, y: number, m: number, d: number): WorkoutSession => {
      const finishedAt = new Date(y, m, d, 12, 0, 0).toISOString();
      return {
        id,
        title: 'Тренировка',
        startedAt: finishedAt,
        finishedAt,
        updatedAt: finishedAt,
        exercises: [
          {
            id: `l-${id}`,
            exerciseId: 'barbell-bench-press',
            sets: [
              { id: `s-${id}`, weightKg: 80, reps: 8, rir: 2, isWarmup: false, completed: true },
            ],
          },
        ],
      };
    };

    const consecutive = [
      makeOnDate('c0', 2026, 11, 22), // текущая неделя (Пн-Вс: 21-27)
      makeOnDate('c1', 2026, 11, 15), // прошлая (14-20)
      makeOnDate('c2', 2026, 11, 8), // позапрошлая (7-13)
    ];
    expect(getWeeklyOverviewMetrics(consecutive, localNow).streakWeeks).toBe(3);

    const prevWeekOnly = [
      makeOnDate('p1', 2026, 11, 18),
      makeOnDate('p2', 2026, 11, 10),
    ];
    expect(getWeeklyOverviewMetrics(prevWeekOnly, localNow).streakWeeks).toBe(2);

    const broken = [
      makeOnDate('b1', 2026, 11, 10), // пропущены текущая и прошлая недели
    ];
    expect(getWeeklyOverviewMetrics(broken, localNow).streakWeeks).toBe(0);
  });

  it('определяет личные рекорды (PR) без ложных срабатываний на разминке и первой сессии', () => {
    const emptyBests = getExercisePersonalBests('barbell-bench-press', []);
    expect(emptyBests.hasHistory).toBe(false);
    expect(
      isSetPersonalRecord(
        { id: 's1', weightKg: 100, reps: 5, rir: 1, isWarmup: false, completed: true },
        { inputMode: 'weighted' },
        emptyBests,
      ),
    ).toEqual({ isPR: false });

    const history: WorkoutSession[] = [
      {
        id: 'w-prev',
        title: 'Грудь',
        startedAt: '2026-12-20T10:00:00.000Z',
        finishedAt: '2026-12-20T11:00:00.000Z',
        updatedAt: '2026-12-20T11:00:00.000Z',
        exercises: [
          {
            id: 'l-1',
            exerciseId: 'barbell-bench-press',
            sets: [
              // Разминка с большим весом не должна портить базу
              { id: 'w-s', weightKg: 120, reps: 2, rir: 3, isWarmup: true, completed: true },
              // Невыполненный подход тоже игнорируется
              { id: 'u-s', weightKg: 110, reps: 5, rir: 2, isWarmup: false, completed: false },
              { id: 'ok-1', weightKg: 80, reps: 8, rir: 2, isWarmup: false, completed: true },
            ],
          },
          {
            id: 'l-2',
            exerciseId: 'pullup-wide',
            sets: [
              { id: 'bw-1', weightKg: 0, reps: 10, rir: 1, isWarmup: false, completed: true },
            ],
          },
        ],
      },
    ];

    const benchBests = getExercisePersonalBests('barbell-bench-press', history);
    expect(benchBests.hasHistory).toBe(true);
    expect(benchBests.bestWeight).toBe(80);
    expect(benchBests.bestE1RM).toBe(calculateE1RmKg(80, 8));

    // Разминка и невыполненный подход не дают PR
    expect(
      isSetPersonalRecord(
        { id: 'x1', weightKg: 90, reps: 5, rir: 1, isWarmup: true, completed: true },
        { inputMode: 'weighted' },
        benchBests,
      ).isPR,
    ).toBe(false);
    expect(
      isSetPersonalRecord(
        { id: 'x2', weightKg: 90, reps: 5, rir: 1, isWarmup: false, completed: false },
        { inputMode: 'weighted' },
        benchBests,
      ).isPR,
    ).toBe(false);

    // Новый рабочий вес
    expect(
      isSetPersonalRecord(
        { id: 'x3', weightKg: 82.5, reps: 6, rir: 2, isWarmup: false, completed: true },
        { inputMode: 'weighted' },
        benchBests,
      ),
    ).toEqual({ isPR: true, kind: 'weight' });

    // Тот же вес, но больше повторов -> новый расчётный 1ПМ
    expect(
      isSetPersonalRecord(
        { id: 'x4', weightKg: 80, reps: 10, rir: 1, isWarmup: false, completed: true },
        { inputMode: 'weighted' },
        benchBests,
      ),
    ).toEqual({ isPR: true, kind: 'e1rm' });

    // Свой вес: больше повторов -> reps PR
    const pullupBests = getExercisePersonalBests('pullup-wide', history);
    expect(
      isSetPersonalRecord(
        { id: 'bw-2', weightKg: 0, reps: 12, rir: 1, isWarmup: false, completed: true },
        { inputMode: 'bodyweight' },
        pullupBests,
      ),
    ).toEqual({ isPR: true, kind: 'reps' });

    // Свой вес с доп. весом -> weight PR
    expect(
      isSetPersonalRecord(
        { id: 'bw-3', weightKg: 5, reps: 8, rir: 2, isWarmup: false, completed: true },
        { inputMode: 'bodyweight' },
        pullupBests,
      ),
    ).toEqual({ isPR: true, kind: 'weight' });

    // Сводка PR по тренировке оставляет по одному лучшему рекорду на упражнение
    const summaryPrs = getWorkoutPersonalRecords(
      {
        id: 'w-curr',
        exercises: [
          {
            id: 'lc-1',
            exerciseId: 'barbell-bench-press',
            sets: [
              { id: 'c1', weightKg: 80, reps: 10, rir: 1, isWarmup: false, completed: true },
              { id: 'c2', weightKg: 85, reps: 5, rir: 1, isWarmup: false, completed: true },
            ],
          },
        ],
      },
      history,
      BUILT_IN_EXERCISES,
    );
    expect(summaryPrs).toHaveLength(1);
    expect(summaryPrs[0]?.kind).toBe('weight');
    expect(summaryPrs[0]?.exerciseName).toBe('Жим штанги лёжа');

    const lastBench = getExerciseLastSession('barbell-bench-press', history, 'weighted');
    expect(lastBench?.sets).toHaveLength(1);
    expect(lastBench?.setLabels[0]).toContain('80 × 8');
  });

  it('getTemplatesForMuscle ранжирует шаблоны с приоритетом основных мышц', () => {
    const chestRanked = getTemplatesForMuscle('chest', BUILT_IN_TEMPLATES, BUILT_IN_EXERCISES);
    expect(chestRanked.length).toBeGreaterThan(0);
    expect(chestRanked[0]?.template.name).toBe('Грудь и трицепс');
    expect(chestRanked[0]?.primaryHits).toBeGreaterThan(0);

    const legsRanked = getTemplatesForMuscle('quads', BUILT_IN_TEMPLATES, BUILT_IN_EXERCISES);
    expect(legsRanked.length).toBeGreaterThan(0);
    expect(legsRanked[0]?.score).toBeGreaterThanOrEqual(legsRanked[legsRanked.length - 1]?.score ?? 0);
  });
});
