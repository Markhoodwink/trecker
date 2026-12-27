import type { WorkoutTemplate } from '../../shared/types';

const BUILT_IN_UPDATED_AT = '2026-01-01T00:00:00.000Z';

export const BUILT_IN_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'tpl-chest-triceps',
    name: 'Грудь и трицепс',
    description:
      'Классический жимовой день с акцентом на грудные мышцы и доработкой трицепса.',
    isBuiltIn: true,
    updatedAt: BUILT_IN_UPDATED_AT,
    items: [
      {
        exerciseId: 'barbell-bench-press',
        targetSets: 4,
        targetRepsHint: '6–8 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'incline-dumbbell-press',
        targetSets: 3,
        targetRepsHint: '8–10 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'cable-crossover',
        targetSets: 3,
        targetRepsHint: '12–15 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'dips-bodyweight',
        targetSets: 3,
        targetRepsHint: '8–12 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'cable-tricep-pushdown',
        targetSets: 3,
        targetRepsHint: '10–12 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'overhead-rope-extension',
        targetSets: 3,
        targetRepsHint: '12–15 повт',
        targetRir: 1,
      },
    ],
  },
  {
    id: 'tpl-back-biceps',
    name: 'Спина и бицепс',
    description:
      'Вертикальные и горизонтальные тяги для ширины и толщины спины с изолированной работой на бицепс.',
    isBuiltIn: true,
    updatedAt: BUILT_IN_UPDATED_AT,
    items: [
      {
        exerciseId: 'pullup-wide',
        targetSets: 3,
        targetRepsHint: '6–10 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'barbell-bent-over-row',
        targetSets: 4,
        targetRepsHint: '6–8 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'seated-cable-row',
        targetSets: 3,
        targetRepsHint: '10–12 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'lat-pulldown-wide',
        targetSets: 3,
        targetRepsHint: '10–12 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'barbell-curl',
        targetSets: 3,
        targetRepsHint: '8–10 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'dumbbell-hammer-curl',
        targetSets: 3,
        targetRepsHint: '10–12 повт',
        targetRir: 1,
      },
    ],
  },
  {
    id: 'tpl-legs-abs',
    name: 'Ноги и пресс',
    description:
      'Базовая нагрузка на переднюю и заднюю поверхность бедра, икры и мышцы корпуса.',
    isBuiltIn: true,
    updatedAt: BUILT_IN_UPDATED_AT,
    items: [
      {
        exerciseId: 'barbell-back-squat',
        targetSets: 4,
        targetRepsHint: '6–8 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'romanian-deadlift',
        targetSets: 3,
        targetRepsHint: '8–10 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'leg-press',
        targetSets: 3,
        targetRepsHint: '10–12 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'lying-leg-curl',
        targetSets: 3,
        targetRepsHint: '10–12 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'standing-calf-raise',
        targetSets: 4,
        targetRepsHint: '12–15 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'hanging-leg-raise',
        targetSets: 3,
        targetRepsHint: '10–15 повт',
        targetRir: 1,
      },
    ],
  },
  {
    id: 'tpl-shoulders-arms',
    name: 'Плечи и руки',
    description:
      'Проработка всех пучков дельт, бицепса, трицепса и предплечий.',
    isBuiltIn: true,
    updatedAt: BUILT_IN_UPDATED_AT,
    items: [
      {
        exerciseId: 'barbell-ohp',
        targetSets: 4,
        targetRepsHint: '6–8 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'dumbbell-lateral-raise',
        targetSets: 4,
        targetRepsHint: '12–15 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'reverse-pec-deck',
        targetSets: 3,
        targetRepsHint: '12–15 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'incline-dumbbell-curl',
        targetSets: 3,
        targetRepsHint: '10–12 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'skull-crusher',
        targetSets: 3,
        targetRepsHint: '8–12 повт',
        targetRir: 1,
      },
      {
        exerciseId: 'barbell-wrist-curl',
        targetSets: 3,
        targetRepsHint: '12–15 повт',
        targetRir: 1,
      },
    ],
  },
  {
    id: 'tpl-fullbody',
    name: 'Фулбоди',
    description:
      'Сбалансированная тренировка на всё тело из базовых движений и работы на корпус.',
    isBuiltIn: true,
    updatedAt: BUILT_IN_UPDATED_AT,
    items: [
      {
        exerciseId: 'barbell-back-squat',
        targetSets: 3,
        targetRepsHint: '6–8 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'barbell-bench-press',
        targetSets: 3,
        targetRepsHint: '6–8 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'lat-pulldown-wide',
        targetSets: 3,
        targetRepsHint: '8–12 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'romanian-deadlift',
        targetSets: 3,
        targetRepsHint: '8–10 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'dumbbell-shoulder-press',
        targetSets: 3,
        targetRepsHint: '8–12 повт',
        targetRir: 2,
      },
      {
        exerciseId: 'cable-crunch',
        targetSets: 3,
        targetRepsHint: '12–15 повт',
        targetRir: 1,
      },
    ],
  },
];
