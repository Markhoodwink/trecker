import { describe, expect, it } from 'vitest';
import type { ActiveWorkoutDraft, WorkoutSession } from '../../shared/types';
import { BUILT_IN_EXERCISES } from '../data/exercises';
import {
  buildLiveWorkoutsForMuscleLoad,
  computeLiveOverviewWithFeelings,
  computeLiveWeeklyOverviewMetrics,
  countActiveWorkingSets,
  getActiveWorkoutMuscleSets,
} from './liveWorkoutLoad';
import type { StorageLike } from './syncClient';
import {
  clearCollapsedExercises,
  loadCollapsedExercises,
  pruneCollapsedExercises,
  saveCollapsedExercises,
  WORKOUT_COLLAPSED_STORAGE_KEY,
} from './workoutCollapsed';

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

const NOW = new Date('2026-12-28T12:00:00.000Z');
const NOW_ISO = NOW.toISOString();

describe('liveWorkoutLoad', () => {
  it('возвращает исходный массив без изменений при пустом черновике, неотмеченных подходах и разминке', () => {
    const finished: WorkoutSession[] = [];
    expect(buildLiveWorkoutsForMuscleLoad(finished, null, NOW_ISO)).toBe(finished);

    const draftWithOnlyDraftAndWarmup: ActiveWorkoutDraft = {
      id: 'draft-1',
      title: 'Ноги плечи',
      startedAt: '2026-12-28T11:30:00.000Z',
      notes: '',
      exercises: [
        {
          id: 'log-1',
          exerciseId: 'leg-extension',
          sets: [
            { id: 's-warmup', weightKg: 30, reps: 15, rir: 4, isWarmup: true, completed: true },
            { id: 's-unchecked', weightKg: 54, reps: 9, rir: 4, isWarmup: false, completed: false },
          ],
        },
      ],
    };

    expect(countActiveWorkingSets(draftWithOnlyDraftAndWarmup)).toBe(0);
    expect(getActiveWorkoutMuscleSets(draftWithOnlyDraftAndWarmup, BUILT_IN_EXERCISES)).toEqual({});
    expect(
      buildLiveWorkoutsForMuscleLoad(finished, draftWithOnlyDraftAndWarmup, NOW_ISO),
    ).toBe(finished);

    const overview = computeLiveOverviewWithFeelings(
      finished,
      finished,
      BUILT_IN_EXERCISES,
      [],
      NOW,
    );
    expect(overview.muscles.quads.status).toBe('fresh');
    expect(overview.muscles.quads.fatigueScore).toBe(0);
  });

  it('считает живую нагрузку для 6 выполненных рабочих подходов «Разгибание ног» (54×9, RIR 4+) без мутации черновика', () => {
    const draft: ActiveWorkoutDraft = {
      id: 'draft-legs',
      title: 'Ноги плечи',
      startedAt: '2026-12-28T11:20:00.000Z',
      notes: '',
      exercises: [
        {
          id: 'log-ext',
          exerciseId: 'leg-extension',
          sets: [
            { id: 'w1', weightKg: 25, reps: 12, rir: 4, isWarmup: true, completed: true },
            { id: 's1', weightKg: 54, reps: 9, rir: 4, isWarmup: false, completed: true },
            { id: 's2', weightKg: 54, reps: 9, rir: 4, isWarmup: false, completed: true },
            { id: 's3', weightKg: 54, reps: 9, rir: 4, isWarmup: false, completed: true },
            { id: 's4', weightKg: 54, reps: 9, rir: 4, isWarmup: false, completed: true },
            { id: 's5', weightKg: 54, reps: 9, rir: 4, isWarmup: false, completed: true },
            { id: 's6', weightKg: 54, reps: 9, rir: 4, isWarmup: false, completed: true },
            { id: 's7', weightKg: 54, reps: 9, rir: 4, isWarmup: false, completed: false },
          ],
        },
      ],
    };

    const snapshotBefore = JSON.stringify(draft);
    const finished: WorkoutSession[] = [];
    const liveWorkouts = buildLiveWorkoutsForMuscleLoad(finished, draft, NOW_ISO);

    expect(liveWorkouts).not.toBe(finished);
    expect(liveWorkouts).toHaveLength(1);
    expect(finished).toHaveLength(0);
    expect(JSON.stringify(draft)).toBe(snapshotBefore);

    // Разминка сохраняет флаг isWarmup, неотмеченный подход отфильтрован
    const syntheticSets = liveWorkouts[0].exercises[0].sets;
    expect(syntheticSets).toHaveLength(7);
    expect(syntheticSets.filter((s) => s.isWarmup)).toHaveLength(1);
    expect(syntheticSets.some((s) => s.id === 's7')).toBe(false);

    expect(countActiveWorkingSets(draft)).toBe(6);
    expect(getActiveWorkoutMuscleSets(draft, BUILT_IN_EXERCISES)).toEqual({ quads: 6 });

    const overview = computeLiveOverviewWithFeelings(
      liveWorkouts,
      finished,
      BUILT_IN_EXERCISES,
      [],
      NOW,
    );
    // По калибровке v1.9.0 (изоляция ×0.9, RIR 4+ ×0.42): 6 лёгких подходов дают ~25 ед. усталости —
    // мышца сразу выходит из «fresh» (видна на карте тела как «ready»), но не уходит в перегруз.
    expect(overview.muscles.quads.status).toBe('ready');
    expect(overview.muscles.quads.fatigueScore).toBeGreaterThanOrEqual(20);
    expect(overview.muscles.quads.fatigueScore).toBeLessThan(35);
    expect(overview.muscles.quads.stats7d.workingSets).toBe(6);
    expect(overview.muscles.quads.stats7d.tonnageKg).toBe(54 * 9 * 6);
    expect(overview.muscles.chest.status).toBe('fresh');

    // KPI обновляют подходы и тоннаж, но НЕ счётчик завершённых тренировок и серию недель
    const metrics = computeLiveWeeklyOverviewMetrics(
      finished,
      liveWorkouts,
      NOW,
      BUILT_IN_EXERCISES,
    );
    expect(metrics.workoutsCount).toBe(0);
    expect(metrics.streakWeeks).toBe(0);
    expect(metrics.totalSets).toBe(6);
    expect(metrics.totalTonnageKg).toBe(54 * 9 * 6);
    expect(metrics.dailyWorkingSets[6].sets).toBe(6);
  });
});

describe('workoutCollapsed', () => {
  const draft: ActiveWorkoutDraft = {
    id: 'draft-abc',
    title: 'Ноги',
    startedAt: NOW_ISO,
    notes: '',
    exercises: [
      { id: 'entry-1', exerciseId: 'leg-extension', sets: [] },
      { id: 'entry-2', exerciseId: 'barbell-back-squat', sets: [] },
    ],
  };

  it('сохраняет и восстанавливает свёрнутое состояние по стабильному entryId и draftId', () => {
    const storage = createMemoryStorage();
    saveCollapsedExercises(draft.id, { 'entry-1': true, 'entry-2': false }, storage);

    expect(loadCollapsedExercises(draft, storage)).toEqual({ 'entry-1': true });

    // Переупорядочивание упражнений сохраняет привязку по ID
    const reordered: ActiveWorkoutDraft = {
      ...draft,
      exercises: [draft.exercises[1], draft.exercises[0]],
    };
    expect(loadCollapsedExercises(reordered, storage)).toEqual({ 'entry-1': true });

    // Удаление упражнения очищает его ключ
    const pruned = pruneCollapsedExercises({ 'entry-1': true, 'entry-gone': true }, [
      draft.exercises[0],
    ]);
    expect(pruned).toEqual({ 'entry-1': true });

    clearCollapsedExercises(storage);
    expect(loadCollapsedExercises(draft, storage)).toEqual({});
  });

  it('игнорирует битый JSON и данные от другого черновика', () => {
    const storage = createMemoryStorage();
    storage.setItem(WORKOUT_COLLAPSED_STORAGE_KEY, '{corrupt json');
    expect(loadCollapsedExercises(draft, storage)).toEqual({});

    saveCollapsedExercises('another-draft', { 'entry-1': true }, storage);
    expect(loadCollapsedExercises(draft, storage)).toEqual({});

    storage.setItem(
      WORKOUT_COLLAPSED_STORAGE_KEY,
      JSON.stringify({ draftId: draft.id, collapsed: { 'entry-1': true, stale: true } }),
    );
    expect(loadCollapsedExercises(draft, storage)).toEqual({ 'entry-1': true });
  });
});
