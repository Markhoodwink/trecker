import {
  ALL_MUSCLE_GROUPS,
  MUSCLE_LABELS_RU,
  type ExerciseDefinition,
  type MuscleGroup,
} from '../../shared/types';

export type MuscleFilterValue = 'all' | 'legs' | MuscleGroup;

export const LEG_MUSCLE_GROUPS: readonly MuscleGroup[] = [
  'quads',
  'hamstrings',
  'glutes',
  'calves',
];

export interface MuscleFilterOption {
  value: MuscleFilterValue;
  label: string;
}

export const MUSCLE_FILTER_OPTIONS: readonly MuscleFilterOption[] = [
  { value: 'all', label: 'Все' },
  ...ALL_MUSCLE_GROUPS.flatMap<MuscleFilterOption>((muscle) => {
    const option: MuscleFilterOption = {
      value: muscle,
      label: MUSCLE_LABELS_RU[muscle],
    };
    if (muscle === 'shoulders') {
      return [option, { value: 'legs', label: 'Ноги' }];
    }
    return [option];
  }),
];

export function isPrimaryMuscleFilterMatch(
  exercise: Pick<ExerciseDefinition, 'primaryMuscles'>,
  filter: MuscleFilterValue,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'legs') {
    return exercise.primaryMuscles.some((m) => LEG_MUSCLE_GROUPS.includes(m));
  }
  return exercise.primaryMuscles.includes(filter);
}

export function matchesMuscleFilter(
  exercise: Pick<ExerciseDefinition, 'primaryMuscles' | 'secondaryMuscles'>,
  filter: MuscleFilterValue,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'legs') {
    return (
      exercise.primaryMuscles.some((m) => LEG_MUSCLE_GROUPS.includes(m)) ||
      exercise.secondaryMuscles.some((m) => LEG_MUSCLE_GROUPS.includes(m))
    );
  }
  return (
    exercise.primaryMuscles.includes(filter) ||
    exercise.secondaryMuscles.includes(filter)
  );
}
