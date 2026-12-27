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
import { BUILT_IN_TEMPLATES } from '../data/templates';
import {
  calculateE1RmKg,
  computeSleepRecoverySummary,
  computeSmartOverview,
  getExerciseProgressSeries,
  getLastExercisePerformance,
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
  it('содержит 62 упражнения с уникальными ID, всеми 11 мышцами, 20 позами и 3 режимами', () => {
    expect(BUILT_IN_EXERCISES.length).toBeGreaterThanOrEqual(60);
    expect(BUILT_IN_EXERCISES.length).toBe(62);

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
    for (const pose of ALL_EXERCISE_POSES) {
      expect(usedPoses.has(pose)).toBe(true);
    }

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
    expect(combined).toHaveLength(63);
    expect(findExerciseById(combined, 'custom-active')).toBeDefined();
    expect(findExerciseById(combined, 'custom-deleted')).toBeUndefined();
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

  it('недосып < 390 мин применяет коэффициент 0.85 и замедляет спад усталости', () => {
    const workout = makeWorkout('w-sleep', 36, [
      {
        id: 'ls',
        exerciseId: 'barbell-bench-press',
        sets: [
          { id: 's1', weightKg: 90, reps: 8, rir: 1, isWarmup: false, completed: true },
          { id: 's2', weightKg: 90, reps: 8, rir: 1, isWarmup: false, completed: true },
          { id: 's3', weightKg: 90, reps: 8, rir: 1, isWarmup: false, completed: true },
          { id: 's4', weightKg: 90, reps: 8, rir: 1, isWarmup: false, completed: true },
        ],
      },
    ]);

    const lowSleep: SleepEntry[] = [
      { id: 'sl1', date: '2026-12-27', durationMin: 330, source: 'manual', updatedAt: NOW.toISOString() },
      { id: 'sl2', date: '2026-12-26', durationMin: 360, source: 'manual', updatedAt: NOW.toISOString() },
    ];
    const goodSleep: SleepEntry[] = [
      { id: 'sg1', date: '2026-12-27', durationMin: 480, source: 'manual', updatedAt: NOW.toISOString() },
    ];

    const summaryLow = computeSleepRecoverySummary(lowSleep, NOW);
    expect(summaryLow.isSleepLow).toBe(true);
    expect(summaryLow.recoveryMultiplier).toBe(0.85);

    const overviewLow = computeSmartOverview([workout], BUILT_IN_EXERCISES, lowSleep, NOW);
    const overviewGood = computeSmartOverview([workout], BUILT_IN_EXERCISES, goodSleep, NOW);

    expect(overviewLow.muscles.chest.sleepPenaltyApplied).toBe(true);
    expect(overviewGood.muscles.chest.sleepPenaltyApplied).toBe(false);
    expect(overviewLow.muscles.chest.fatigueScore).toBeGreaterThan(
      overviewGood.muscles.chest.fatigueScore,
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
    expect(hint.prefillWeightKg).toBe(80);
    expect(hint.prefillReps).toBe(8);
    expect(hint.prefillRir).toBe(1);
  });
});
