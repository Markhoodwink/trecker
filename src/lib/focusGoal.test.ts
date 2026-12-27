import { describe, expect, it } from 'vitest';
import type {
  TrainingFocusGoal,
  WorkoutSession,
  WorkoutTemplate,
} from '../../shared/types';
import { BUILT_IN_EXERCISES } from '../data/exercises';
import { BUILT_IN_TEMPLATES } from '../data/templates';
import { computeSmartOverview } from './analytics';
import {
  buildFocusAwareAdvice,
  DEFAULT_FOCUS_GOAL,
  getFocusProgress,
  rankTemplatesWithFocus,
  resolveFocusMuscles,
} from './focusGoal';

function makeLegWorkout(id: string, finishedAt: string, setsCount: number): WorkoutSession {
  return {
    id,
    title: 'Ноги',
    startedAt: finishedAt,
    finishedAt,
    updatedAt: finishedAt,
    exercises: [
      {
        id: `${id}-ex-1`,
        exerciseId: 'barbell-back-squat',
        sets: Array.from({ length: setsCount }, (_, idx) => ({
          id: `${id}-set-${idx}`,
          weightKg: 100,
          reps: 8,
          rir: idx < setsCount - 1 ? 2 : 1,
          isWarmup: false,
          completed: true,
        })),
      },
      {
        id: `${id}-warmup`,
        exerciseId: 'barbell-back-squat',
        sets: [
          {
            id: `${id}-wu-1`,
            weightKg: 40,
            reps: 10,
            rir: 4,
            isWarmup: true,
            completed: true,
          },
        ],
      },
    ],
  };
}

describe('focusGoal engine', () => {
  it('resolves maintenance as empty and legs/groups accurately', () => {
    expect(resolveFocusMuscles(DEFAULT_FOCUS_GOAL)).toEqual([]);
    expect(
      resolveFocusMuscles({
        target: 'legs',
        periodWeeks: 6,
        startedAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      }),
    ).toEqual(['quads', 'hamstrings', 'glutes', 'calves']);
    expect(
      resolveFocusMuscles({
        target: 'chest',
        periodWeeks: null,
        startedAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      }),
    ).toEqual(['chest']);
  });

  it('counts only completed working sets (no warmups) for focus progress and remaining days', () => {
    const now = new Date('2026-12-27T12:00:00.000Z');
    const goal: TrainingFocusGoal = {
      target: 'legs',
      periodWeeks: 4,
      startedAt: '2026-12-20T12:00:00.000Z',
      endsAt: '2027-01-17T12:00:00.000Z',
      weeklySetTarget: 14,
      updatedAt: '2026-12-20T12:00:00.000Z',
    };
    const workouts = [
      makeLegWorkout('w1', '2026-12-24T12:00:00.000Z', 6),
      makeLegWorkout('w-old', '2026-12-10T12:00:00.000Z', 8),
    ];

    const progress = getFocusProgress(goal, workouts, BUILT_IN_EXERCISES, now);
    expect(progress.isActive).toBe(true);
    expect(progress.workingSets7d).toBe(6);
    expect(progress.weeklyTarget).toBe(14);
    expect(progress.remainingSets).toBe(8);
    expect(progress.completionPct).toBe(43);
    expect(progress.daysRemaining).toBe(21);
    expect(progress.isExpired).toBe(false);
  });

  it('prioritizes ready focus muscles and ranks matching templates first', () => {
    const now = new Date('2026-12-27T12:00:00.000Z');
    const overview = computeSmartOverview([], BUILT_IN_EXERCISES, [], now);
    const goal: TrainingFocusGoal = {
      target: 'legs',
      periodWeeks: 6,
      startedAt: '2026-12-27T00:00:00.000Z',
      weeklySetTarget: 14,
      updatedAt: '2026-12-27T00:00:00.000Z',
    };

    const advice = buildFocusAwareAdvice(
      overview.muscles,
      goal,
      [],
      BUILT_IN_EXERCISES,
      now,
    );
    expect(advice.focusOverloaded).toBe(false);
    expect(advice.recommendedMuscles[0]).toBe('quads');
    expect(advice.headlineRu).toContain('14');

    const ranked = rankTemplatesWithFocus(
      BUILT_IN_TEMPLATES as WorkoutTemplate[],
      BUILT_IN_EXERCISES,
      overview.muscles,
      goal,
    );
    expect(ranked[0]?.matchesFocus).toBe(true);
    expect(ranked[0]?.template.name.toLowerCase()).toContain('ног');
  });

  it('advises rest when target focus muscles are overloaded', () => {
    const now = new Date('2026-12-27T12:00:00.000Z');
    const heavyWorkouts = [
      makeLegWorkout('h1', '2026-12-27T08:00:00.000Z', 12),
      makeLegWorkout('h2', '2026-12-26T08:00:00.000Z', 10),
    ];
    const overview = computeSmartOverview(heavyWorkouts, BUILT_IN_EXERCISES, [], now);
    const goal: TrainingFocusGoal = {
      target: 'quads',
      periodWeeks: 4,
      startedAt: '2026-12-20T00:00:00.000Z',
      weeklySetTarget: 12,
      updatedAt: '2026-12-20T00:00:00.000Z',
    };

    const advice = buildFocusAwareAdvice(
      overview.muscles,
      goal,
      heavyWorkouts,
      BUILT_IN_EXERCISES,
      now,
    );
    expect(advice.focusOverloaded).toBe(true);
    expect(advice.sparedMuscles).toContain('quads');
    expect(advice.recommendedMuscles).not.toContain('quads');
    expect(advice.headlineRu).toMatch(/перегружен/i);
  });
});
