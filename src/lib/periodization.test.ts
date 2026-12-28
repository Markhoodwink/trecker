import { describe, expect, it } from 'vitest';
import {
  ALL_MUSCLE_GROUPS,
  type DailyCheckIn,
  type WorkoutSession,
} from '../../shared/types';
import { BUILT_IN_EXERCISES } from '../data/exercises';
import { computeSmartOverview } from './analytics';
import {
  analyzePeriodization,
  applyFeelingsToMuscleStates,
  BLOCK_PHASE_LABELS_RU,
  buildCalendarMonth,
  classifyWorkoutIntensity,
  INTENSITY_LABELS_RU,
  toLocalDateKey,
} from './periodization';

const NOW = new Date(2026, 11, 27, 15, 0, 0); // Вс, 27 дек. 2026

function daysAgoIso(daysAgo: number, hour = 12): string {
  return new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - daysAgo, hour, 0, 0).toISOString();
}

function makeSet(
  id: string,
  weightKg: number,
  reps: number,
  rir: 0 | 1 | 2 | 3 | 4 = 1,
  isWarmup = false,
  completed = true,
) {
  return { id, weightKg, reps, rir, isWarmup, completed };
}

function makeLegWorkout(
  id: string,
  daysAgo: number,
  setsCount = 8,
  rir: 0 | 1 | 2 | 3 | 4 = 1,
  feedback?: WorkoutSession['feedback'],
): WorkoutSession {
  const finishedAt = daysAgoIso(daysAgo);
  const squatSets = Array.from({ length: setsCount }, (_, idx) =>
    makeSet(`${id}-sq-${idx}`, 100, 8, rir),
  );
  return {
    id,
    title: 'Ноги',
    startedAt: finishedAt,
    finishedAt,
    updatedAt: finishedAt,
    feedback,
    exercises: [
      {
        id: `${id}-log`,
        exerciseId: 'barbell-back-squat',
        sets: squatSets,
      },
    ],
  };
}

describe('Периодизация и календарь v1.5.0', () => {
  it('classifyWorkoutIntensity разделяет лёгкие, средние и тяжёлые тренировки и исключает разминку', () => {
    const light = makeLegWorkout('w-light', 2, 4, 4);
    // Добавляем много тяжёлой разминки — не должна учитываться
    light.exercises[0].sets.push(
      makeSet('warm-1', 150, 10, 0, true, true),
      makeSet('warm-2', 150, 10, 0, true, true),
      makeSet('inc-1', 150, 10, 0, false, false),
    );
    const medium = makeLegWorkout('w-medium', 2, 12, 2);
    const heavy = makeLegWorkout('w-heavy', 2, 18, 0);

    const resLight = classifyWorkoutIntensity(light, BUILT_IN_EXERCISES);
    const resMedium = classifyWorkoutIntensity(medium, BUILT_IN_EXERCISES);
    const resHeavy = classifyWorkoutIntensity(heavy, BUILT_IN_EXERCISES);

    expect(resLight.workingSets).toBe(4);
    expect(resLight.intensity).toBe('light');
    expect(resLight.labelRu).toBe(INTENSITY_LABELS_RU.light);
    expect(resMedium.intensity).toBe('medium');
    expect(resHeavy.intensity).toBe('heavy');
    expect(resHeavy.score).toBeGreaterThan(resMedium.score);
    expect(resMedium.score).toBeGreaterThan(resLight.score);

    // Нулевые рабочие подходы
    const emptyWorkout: WorkoutSession = {
      id: 'w-empty',
      title: 'Пустая',
      startedAt: daysAgoIso(1),
      finishedAt: daysAgoIso(1),
      updatedAt: daysAgoIso(1),
      exercises: [
        {
          id: 'l-empty',
          exerciseId: 'barbell-bench-press',
          sets: [makeSet('w0', 60, 10, 3, true, true)],
        },
      ],
    };
    const resEmpty = classifyWorkoutIntensity(emptyWorkout, BUILT_IN_EXERCISES);
    expect(resEmpty.score).toBe(0);
    expect(resEmpty.intensity).toBe('light');
    expect(resEmpty.avgRir).toBeNull();
    expect(resEmpty.detailRu).toBe('Нет отмеченных рабочих подходов');
  });

  it('classifyWorkoutIntensity учитывает базовую нагрузку и субъективную оценку', () => {
    const baseline = makeLegWorkout('base', 10, 12, 2);
    const heavier = makeLegWorkout('curr', 1, 10, 2, {
      energyLevel: 1,
      sessionFeel: 1,
      bodyReadiness: 2,
      submittedAt: daysAgoIso(1),
    });
    heavier.exercises[0].sets.forEach((s) => {
      s.weightKg = 115; // >= 1.05x
    });

    const plain = classifyWorkoutIntensity(
      { ...heavier, feedback: undefined },
      BUILT_IN_EXERCISES,
      [baseline],
    );
    const feltHard = classifyWorkoutIntensity(heavier, BUILT_IN_EXERCISES, [baseline]);
    expect(feltHard.score).toBeGreaterThan(plain.score);
    expect(feltHard.detailRu).toContain('тяжелее по самочувствию');

    const feltEasy = classifyWorkoutIntensity(
      {
        ...heavier,
        feedback: {
          energyLevel: 5,
          sessionFeel: 5,
          bodyReadiness: 5,
          submittedAt: daysAgoIso(1),
        },
      },
      BUILT_IN_EXERCISES,
      [baseline],
    );
    expect(feltEasy.score).toBeLessThan(plain.score);
    expect(feltEasy.detailRu).toContain('легче по самочувствию');
  });

  it('buildCalendarMonth строит сетку с понедельника (декабрь 2026 и февраль 2024)', () => {
    // Декабрь 2026 начинается во вторник -> 1 ведущая ячейка (30 ноября)
    const wLight = makeLegWorkout('cal-l', 5, 4, 4); // 22 дек
    const wHeavy = makeLegWorkout('cal-h', 5, 18, 0); // 22 дек — доминирующая
    wHeavy.startedAt = daysAgoIso(5, 18);
    wHeavy.finishedAt = daysAgoIso(5, 18);
    const checkIn: DailyCheckIn = {
      id: 'ci-1',
      date: toLocalDateKey(new Date(2026, 11, 22)),
      energyLevel: 3,
      bodyFeel: 3,
      sorenessLevel: 4,
      soreMuscles: ['quads'],
      updatedAt: daysAgoIso(5, 20),
    };

    const dec2026 = buildCalendarMonth(2026, 11, [wLight, wHeavy], BUILT_IN_EXERCISES, [checkIn], NOW);
    expect(dec2026.monthLabelRu).toBe('Декабрь 2026');
    expect(dec2026.days.length % 7).toBe(0);
    expect(dec2026.days[0].isCurrentMonth).toBe(false);
    expect(dec2026.days[0].dayNumber).toBe(30);
    expect(dec2026.days[1].isCurrentMonth).toBe(true);
    expect(dec2026.days[1].dayNumber).toBe(1);

    const day22 = dec2026.days.find((d) => d.isCurrentMonth && d.dayNumber === 22);
    expect(day22?.workoutsCount).toBe(2);
    expect(day22?.dominantIntensity).toBe('heavy');
    expect(day22?.checkIn?.id).toBe('ci-1');
    expect(dec2026.summary.workoutsCount).toBe(2);
    expect(dec2026.summary.lightCount).toBe(1);
    expect(dec2026.summary.heavyCount).toBe(1);
    expect(dec2026.summary.checkInsCount).toBe(1);

    // Високосный февраль 2024: 29 дней
    const feb2024 = buildCalendarMonth(2024, 1, [], BUILT_IN_EXERCISES, [], NOW);
    expect(feb2024.monthLabelRu).toBe('Февраль 2024');
    const febCurrent = feb2024.days.filter((d) => d.isCurrentMonth);
    expect(febCurrent).toHaveLength(29);
    expect(feb2024.days.length % 7).toBe(0);
  });

  it('analyzePeriodization рекомендует разгрузку после 6 недель тяжёлых тренировок ног', () => {
    const workouts: WorkoutSession[] = [];
    for (let week = 0; week < 6; week += 1) {
      const daysBackA = week * 7 + 1;
      const daysBackB = week * 7 + 4;
      workouts.push(makeLegWorkout(`wk-${week}-a`, daysBackA, 10, 1));
      workouts.push(makeLegWorkout(`wk-${week}-b`, daysBackB, 8, 1));
    }

    const analysis = analyzePeriodization(workouts, BUILT_IN_EXERCISES, [], NOW);
    expect(analysis.phase).toBe('deload_recommended');
    expect(analysis.phaseLabelRu).toBe(BLOCK_PHASE_LABELS_RU.deload_recommended);
    expect(analysis.deloadRecommended).toBe(true);
    expect(analysis.consecutiveHeavyWeeks).toBeGreaterThanOrEqual(5);
    expect(analysis.deloadPlanRu).toContain('40–50%');
    expect(analysis.rationaleRu.toLowerCase()).toMatch(/квадрицепс|ягодиц/);
    expect(analysis.rationaleRu).toMatch(/недел/);
    expect(analysis.headlineRu).not.toContain('!');
    expect(analysis.rationaleRu).not.toContain('!');
    expect(analysis.deloadPlanRu).not.toContain('!');

    const quads = analysis.muscles.find((m) => m.muscle === 'quads');
    expect(quads?.deloadRecommended).toBe(true);
    expect(quads?.cueTone).toBe('deload');
  });

  it('analyzePeriodization для новичка (< 2 активных недель) остаётся в building_base', () => {
    const singleWorkout = makeLegWorkout('fresh-w1', 1, 10, 0, {
      energyLevel: 2,
      sessionFeel: 2,
      bodyReadiness: 2,
      painOrTightMuscles: ['quads'],
      submittedAt: daysAgoIso(1),
    });

    const analysis = analyzePeriodization([singleWorkout], BUILT_IN_EXERCISES, [], NOW);
    expect(analysis.phase).toBe('building_base');
    expect(analysis.deloadRecommended).toBe(false);
    expect(analysis.deloadPlanRu).toBeNull();
    expect(analysis.activeWeeksCount).toBe(1);

    const quads = analysis.muscles.find((m) => m.muscle === 'quads');
    expect(quads?.deloadRecommended).toBe(false);
    expect(quads?.recentPainFlag).toBe(true);
    expect(quads?.cueTone).toBe('caution');
  });

  it('applyFeelingsToMuscleStates честно повышает усталость от обратной связи и чек-ина без мутации входа', () => {
    const bench = {
      id: 'w-bench',
      title: 'Грудь',
      startedAt: daysAgoIso(1),
      finishedAt: daysAgoIso(1),
      updatedAt: daysAgoIso(1),
      exercises: [
        {
          id: 'lb-1',
          exerciseId: 'barbell-bench-press',
          sets: [makeSet('b1', 80, 8, 2), makeSet('b2', 80, 8, 2)],
        },
      ],
    } satisfies WorkoutSession;

    const legPain = makeLegWorkout('w-pain', 1, 3, 2, {
      energyLevel: 1,
      sessionFeel: 2,
      bodyReadiness: 2,
      painOrTightMuscles: ['quads'],
      submittedAt: daysAgoIso(1),
    });

    const checkIn: DailyCheckIn = {
      id: 'ci-sore',
      date: toLocalDateKey(NOW),
      energyLevel: 2,
      bodyFeel: 2,
      sorenessLevel: 5,
      soreMuscles: ['chest'],
      updatedAt: NOW.toISOString(),
    };

    const base = computeSmartOverview([bench, legPain], BUILT_IN_EXERCISES, NOW).muscles;
    const origQuadsFatigue = base.quads.fatigueScore;
    const origChestFatigue = base.chest.fatigueScore;
    const origQuadsReason = base.quads.reasonText;

    const adjusted = applyFeelingsToMuscleStates(base, [bench, legPain], [checkIn], NOW);

    // Входной объект не мутирован
    expect(base.quads.fatigueScore).toBe(origQuadsFatigue);
    expect(base.chest.fatigueScore).toBe(origChestFatigue);
    expect(base.quads.reasonText).toBe(origQuadsReason);

    // Усталость выросла честно
    expect(adjusted.quads.fatigueScore).toBeGreaterThan(origQuadsFatigue);
    expect(adjusted.chest.fatigueScore).toBeGreaterThan(origChestFatigue);
    expect(adjusted.quads.reasonText).toContain('боль');
    expect(adjusted.chest.reasonText).toContain('крепатура');

    for (const m of ALL_MUSCLE_GROUPS) {
      expect(adjusted[m].sleepPenaltyApplied).toBe(false);
      expect(adjusted[m].fatigueScore).toBeGreaterThanOrEqual(0);
      expect(adjusted[m].fatigueScore).toBeLessThanOrEqual(100);
    }
  });
});
