import { describe, expect, it } from 'vitest';
import type { WorkoutSession, WorkoutSet } from '../../shared/types';
import { BUILT_IN_EXERCISES, findExerciseById } from '../data/exercises';
import { computeSmartOverview } from './analytics';
import {
  classifyWorkoutExerciseSets,
  EXERCISE_LOAD_TIER_CONFIG,
  getExerciseLoadTier,
} from './exerciseBiomechanics';
import { classifyWorkoutIntensity } from './periodization';

function set(
  id: string,
  weightKg: number,
  reps: number,
  rir: 0 | 1 | 2 | 3 | 4,
  isWarmup = false,
  completed = true,
): WorkoutSet {
  return { id, weightKg, reps, rir, isWarmup, completed };
}

describe('exerciseBiomechanics v1.9.0', () => {
  it('корректно делит тяжёлую базу, среднюю базу и изоляцию (не путает изоляцию с предплечьями/икрами/спиной)', () => {
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'barbell-bench-press'))).toBe('heavy_compound');
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'barbell-back-squat'))).toBe('heavy_compound');
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'leg-press'))).toBe('heavy_compound');

    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'incline-dumbbell-press'))).toBe('compound');
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'lat-pulldown-neutral'))).toBe('compound');

    // Изоляция с вторичными предплечьями/икрами/спиной должна оставаться изоляцией
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'dumbbell-lateral-raise'))).toBe('isolation');
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'cable-face-pull'))).toBe('isolation');
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'reverse-pec-deck'))).toBe('isolation');
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'incline-dumbbell-curl'))).toBe('isolation');
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'skull-crusher'))).toBe('isolation');
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'lying-leg-curl'))).toBe('isolation');
    expect(getExerciseLoadTier(findExerciseById(BUILT_IN_EXERCISES, 'cable-tricep-pushdown'))).toBe('isolation');

    // 3 подхода жима штанги тяжелее 4 подходов трицепса в блоке
    const bench3 = 3 * EXERCISE_LOAD_TIER_CONFIG.heavy_compound.fatigueMultiplier;
    const tricep4 = 4 * EXERCISE_LOAD_TIER_CONFIG.isolation.fatigueMultiplier;
    expect(bench3).toBeGreaterThan(tricep4);
  });

  it('умно распознаёт подводящие подходы и защищает дроп-сеты, бэк-офф, многоповторки, свой вес и гравитрон', () => {
    // Реальный кейс трицепса: 20×8 RIR 4+ перед 29×8 RIR 1
    const tricep = classifyWorkoutExerciseSets(
      [
        set('t1', 20, 8, 4),
        set('t2', 29, 8, 1),
        set('t3', 27, 8, 0),
      ],
      'weighted',
    );
    expect(tricep.autoFeederSets.map((s) => s.id)).toEqual(['t1']);
    expect(tricep.workingSets.map((s) => s.id)).toEqual(['t2', 't3']);

    // Реальный кейс жима ногами: 63×10 RIR 3 перед 90×10 RIR 2 и 101.3×10 RIR 2
    const legPress = classifyWorkoutExerciseSets(
      [
        set('lp1', 63, 10, 3),
        set('lp2', 90, 10, 2),
        set('lp3', 101.3, 10, 2),
      ],
      'weighted',
    );
    expect(legPress.autoFeederSets.map((s) => s.id)).toEqual(['lp1']);
    expect(legPress.workingSets.map((s) => s.id)).toEqual(['lp2', 'lp3']);

    // Дроп-сет в конце (24×11 RIR 0) и плотный первый подход (26×12 RIR 1) не отсеиваются
    const inclineDb = classifyWorkoutExerciseSets(
      [
        set('d1', 26, 12, 1),
        set('d2', 30, 8, 0),
        set('d3', 28, 8, 0),
        set('d4', 24, 11, 0),
      ],
      'weighted',
    );
    expect(inclineDb.autoFeederSets).toHaveLength(0);
    expect(inclineDb.workingSets).toHaveLength(4);

    // Бэк-офф сет в конце (даже с RIR 3 и низким весом) не отсеивается, т.к. стоит ПОСЛЕ пика
    const backOff = classifyWorkoutExerciseSets(
      [set('b1', 100, 5, 1), set('b2', 60, 10, 3)],
      'weighted',
    );
    expect(backOff.autoFeederSets).toHaveLength(0);

    // Многоповторный лёгкий подход (20×25 RIR 3 перед 30×8) защищён проверкой e1RM
    const highRep = classifyWorkoutExerciseSets(
      [set('h1', 20, 25, 3), set('h2', 30, 8, 1)],
      'weighted',
    );
    expect(highRep.autoFeederSets).toHaveLength(0);

    // Bodyweight и assisted никогда не переопределяются как auto-feeder
    const bw = classifyWorkoutExerciseSets(
      [set('bw1', 0, 10, 3), set('bw2', 15, 8, 1)],
      'bodyweight',
    );
    expect(bw.autoFeederSets).toHaveLength(0);

    const assisted = classifyWorkoutExerciseSets(
      [set('a1', 35, 10, 4), set('a2', 20, 8, 1)],
      'assisted',
    );
    expect(assisted.autoFeederSets).toHaveLength(0);
  });

  it('регрессия по реальным тренировкам 28.12 («Лёгкая») и 31.12 («Тяжёлая»)', () => {
    const w28: WorkoutSession = {
      id: 'w-28',
      title: 'Ноги плечи',
      startedAt: '2026-12-28T12:00:00.000Z',
      finishedAt: '2026-12-28T12:00:00.000Z',
      updatedAt: '2026-12-28T12:00:00.000Z',
      feedback: {
        energyLevel: 3,
        sessionFeel: 3,
        bodyReadiness: 3,
        submittedAt: '2026-12-28T12:00:00.000Z',
      },
      exercises: [
        {
          id: 'e1',
          exerciseId: 'leg-extension',
          sets: [set('le1', 54, 9, 4), set('le2', 54, 8, 4), set('le3', 50, 8, 4)],
        },
        {
          id: 'e2',
          exerciseId: 'dumbbell-shoulder-press',
          sets: [set('sp1', 18, 10, 2), set('sp2', 18, 9, 2), set('sp3', 18, 9, 2)],
        },
        {
          id: 'e3',
          exerciseId: 'leg-press',
          sets: [set('lp1', 63, 10, 3), set('lp2', 90, 10, 2), set('lp3', 101.3, 10, 2)],
        },
        {
          id: 'e4',
          exerciseId: 'dumbbell-lateral-raise',
          sets: [set('lr1', 10, 8, 4), set('lr2', 10, 9, 3), set('lr3', 10, 10, 3)],
        },
      ],
    };

    const w31: WorkoutSession = {
      id: 'w-31',
      title: 'Верх',
      startedAt: '2026-12-31T12:00:00.000Z',
      finishedAt: '2026-12-31T12:00:00.000Z',
      updatedAt: '2026-12-31T12:00:00.000Z',
      feedback: {
        energyLevel: 4,
        sessionFeel: 4,
        bodyReadiness: 3,
        painOrTightMuscles: ['abs'],
        submittedAt: '2026-12-31T12:00:00.000Z',
      },
      exercises: [
        {
          id: 'u1',
          exerciseId: 'leg-extension',
          sets: [set('ule1', 50, 8, 4), set('ule2', 50, 8, 3), set('ule3', 50, 8, 4)],
        },
        {
          id: 'u2',
          exerciseId: 'lat-pulldown-neutral',
          sets: [set('ulp1', 45, 10, 4), set('ulp2', 45, 10, 4), set('ulp3', 45, 10, 3)],
        },
        {
          id: 'u3',
          exerciseId: 'incline-dumbbell-press',
          sets: [set('udb1', 26, 12, 1), set('udb2', 30, 8, 0), set('udb3', 28, 8, 0), set('udb4', 24, 11, 0)],
        },
        {
          id: 'u4',
          exerciseId: 'incline-dumbbell-curl',
          sets: [set('uc1', 16, 10, 2), set('uc2', 16, 10, 2), set('uc3', 16, 10, 2)],
        },
        {
          id: 'u5',
          exerciseId: 'cable-tricep-pushdown',
          sets: [set('ut1', 20, 8, 4), set('ut2', 29, 8, 1), set('ut3', 27, 8, 0)],
        },
      ],
    };

    const res28 = classifyWorkoutIntensity(w28, BUILT_IN_EXERCISES, [w28, w31]);
    const res31 = classifyWorkoutIntensity(w31, BUILT_IN_EXERCISES, [w28, w31]);

    expect(res28.intensity).toBe('light');
    expect(res28.autoFeederSets).toBe(1);
    expect(res31.intensity).toBe('heavy');
    expect(res31.autoFeederSets).toBe(1);
    expect(res31.rir0Sets).toBe(4);
    expect(res31.detailRu).toContain('отказ (RIR 0): 4');
    expect(res31.detailRu).toContain('подводящих: 1');

    // После 31.12 грудь (4 подхода, 3 в RIR 0 на базе) имеет ощутимую усталость, выше чем спина (3× RIR 3–4+)
    const overview = computeSmartOverview([w28, w31], BUILT_IN_EXERCISES, new Date('2026-12-31T13:00:00.000Z'));
    expect(overview.muscles.chest.fatigueScore).toBeGreaterThanOrEqual(65);
    expect(overview.muscles.chest.status).toBe('overloaded');
    expect(overview.muscles.chest.fatigueScore).toBeGreaterThan(overview.muscles.back.fatigueScore);
  });
});
