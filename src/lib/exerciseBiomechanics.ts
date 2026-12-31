import {
  type ExerciseDefinition,
  type ExerciseInputMode,
  type MuscleGroup,
  type RirValue,
  type WorkoutSet,
} from '../../shared/types';

export type ExerciseLoadTier = 'heavy_compound' | 'compound' | 'isolation';

export interface ExerciseLoadTierConfig {
  labelRu: string;
  fatigueMultiplier: number;
  strainMultiplier: number;
  decayTimeConstantHours: number;
}

export const EXERCISE_LOAD_TIER_CONFIG: Record<ExerciseLoadTier, ExerciseLoadTierConfig> = {
  heavy_compound: {
    labelRu: 'Тяжёлая база',
    fatigueMultiplier: 1.3,
    strainMultiplier: 1.3,
    decayTimeConstantHours: 46,
  },
  compound: {
    labelRu: 'Средняя база',
    fatigueMultiplier: 1.15,
    strainMultiplier: 1.15,
    decayTimeConstantHours: 38,
  },
  isolation: {
    labelRu: 'Изоляция',
    fatigueMultiplier: 0.9,
    strainMultiplier: 0.9,
    decayTimeConstantHours: 29,
  },
};

/**
 * Нелинейная кривая усталости/нагрузки по RIR на базе исследований гипертрофии
 * (Refalo et al., 2023; Robinson et al., 2024; профиль: 16–17 лет, ~72 кг, сухой).
 * 0 RIR резко повышает острую и остаточную усталость; 4+ RIR даёт мягкий стимул.
 */
export const RIR_LOAD_FACTOR: Record<RirValue, number> = {
  0: 1.55,
  1: 1.18,
  2: 1.0,
  3: 0.76,
  4: 0.42,
};

export const AUTO_FEEDER_CONFIG = {
  maxWeightRatioToPeak: 0.72,
  maxE1RmRatioToPeak: 0.8,
  minRir: 3,
} as const;

const HEAVY_COMPOUND_IDS = new Set<string>([
  'barbell-bench-press',
  'incline-barbell-press',
  'pullup-wide',
  'pullup-chin',
  'barbell-bent-over-row',
  't-bar-row',
  'barbell-ohp',
  'dips-bodyweight',
  'barbell-back-squat',
  'barbell-front-squat',
  'hack-squat',
  'leg-press',
  'bulgarian-split-squat',
  'dumbbell-walking-lunge',
  'conventional-deadlift',
  'romanian-deadlift',
  'barbell-hip-thrust',
]);

const COMPOUND_IDS = new Set<string>([
  'dumbbell-bench-press',
  'incline-dumbbell-press',
  'pushups',
  'gravitron-pullup',
  'lat-pulldown-wide',
  'lat-pulldown-neutral',
  'dumbbell-one-arm-row',
  'seated-cable-row',
  'dumbbell-shoulder-press',
  'machine-shoulder-press',
  'gravitron-dip',
  'farmers-walk',
  'hyperextension',
  'machine-hip-thrust',
  'bodyweight-glute-bridge',
  'dumbbell-rdl',
]);

const ISOLATION_IDS = new Set<string>([
  'cable-crossover',
  'pec-deck-fly',
  'dumbbell-lateral-raise',
  'cable-lateral-raise',
  'reverse-pec-deck',
  'cable-face-pull',
  'bent-over-dumbbell-rear-delt-fly',
  'cable-rear-delt-fly',
  'barbell-curl',
  'ez-bar-curl',
  'incline-dumbbell-curl',
  'dumbbell-hammer-curl',
  'cable-bicep-curl',
  'cable-tricep-pushdown',
  'overhead-rope-extension',
  'skull-crusher',
  'barbell-wrist-curl',
  'reverse-wrist-curl',
  'reverse-barbell-curl',
  'hanging-leg-raise',
  'floor-crunch',
  'plank',
  'reverse-crunch',
  'cable-crunch',
  'leg-extension',
  'lying-leg-curl',
  'seated-leg-curl',
  'hip-abduction-machine',
  'standing-calf-raise',
  'seated-calf-raise',
  'leg-press-calf-raise',
  'smith-calf-raise',
]);

const MINOR_STABILIZER_MUSCLES = new Set<MuscleGroup>(['forearms', 'calves']);

/**
 * Определяет биомеханический уровень упражнения для расчёта усталости и времени восстановления.
 * Явный реестр защищает изоляцию с вторичными предплечьями/икрами/спиной от ложного попадания в базу.
 */
export function getExerciseLoadTier(
  exercise: Pick<ExerciseDefinition, 'id' | 'secondaryMuscles'> | undefined,
): ExerciseLoadTier {
  if (!exercise) return 'isolation';
  if (HEAVY_COMPOUND_IDS.has(exercise.id)) return 'heavy_compound';
  if (COMPOUND_IDS.has(exercise.id)) return 'compound';
  if (ISOLATION_IDS.has(exercise.id)) return 'isolation';

  // Резервная эвристика для пользовательских упражнений
  const hasMajorSecondary = exercise.secondaryMuscles.some(
    (m) => !MINOR_STABILIZER_MUSCLES.has(m),
  );
  return hasMajorSecondary ? 'compound' : 'isolation';
}

export function getExerciseLoadConfig(
  exercise: Pick<ExerciseDefinition, 'id' | 'secondaryMuscles'> | undefined,
): ExerciseLoadTierConfig {
  return EXERCISE_LOAD_TIER_CONFIG[getExerciseLoadTier(exercise)];
}

export type ClassifiedSetRole =
  | 'warmup_explicit'
  | 'warmup_auto'
  | 'working'
  | 'ignored';

export interface ClassifiedExerciseSet {
  set: WorkoutSet;
  index: number;
  role: ClassifiedSetRole;
}

function calcQuickE1Rm(weightKg: number, reps: number): number | null {
  if (!Number.isFinite(weightKg) || !Number.isFinite(reps)) return null;
  if (weightKg <= 0 || reps <= 0) return null;
  return weightKg * (1 + reps / 30);
}

/**
 * Умная классификация подходов упражнения без мутации исходных записей.
 * Автоматически помечает подход как `warmup_auto` (подводящий), только если одновременно:
 * 1) Он не отмечен вручную как разминка, выполнен и reps > 0;
 * 2) Тип упражнения — `weighted` (не трогаем свой вес и гравитрон);
 * 3) Подход стоит СТРОГО ДО самого тяжёлого выполненного неразминочного подхода
 *    (дроп-сеты и бэк-офф сеты в конце упражнения никогда не отсеиваются);
 * 4) Его вес ≤ 72% от пикового и расчётный e1RM ≤ 80% от пикового (защита лёгких многоповторок);
 * 5) Запас повторов RIR ≥ 3 (подходы с RIR 0–2 всегда считаются рабочими).
 */
export function classifyWorkoutExerciseSets(
  sets: WorkoutSet[],
  inputMode: ExerciseInputMode,
): {
  classified: ClassifiedExerciseSet[];
  workingSets: WorkoutSet[];
  autoFeederSets: WorkoutSet[];
} {
  let peakIndex = -1;
  let peakWeight = 0;
  let peakE1Rm: number | null = null;

  if (inputMode === 'weighted') {
    for (let i = 0; i < sets.length; i += 1) {
      const s = sets[i];
      if (s.isWarmup || !s.completed || s.reps <= 0 || s.weightKg <= 0) continue;
      if (s.weightKg > peakWeight) {
        peakWeight = s.weightKg;
        peakIndex = i;
        peakE1Rm = calcQuickE1Rm(s.weightKg, s.reps);
      } else if (s.weightKg === peakWeight) {
        const candidateE1Rm = calcQuickE1Rm(s.weightKg, s.reps);
        if (candidateE1Rm !== null && (peakE1Rm === null || candidateE1Rm > peakE1Rm)) {
          peakE1Rm = candidateE1Rm;
        }
      }
    }
  }

  const classified: ClassifiedExerciseSet[] = [];
  const workingSets: WorkoutSet[] = [];
  const autoFeederSets: WorkoutSet[] = [];

  for (let i = 0; i < sets.length; i += 1) {
    const s = sets[i];
    if (!s.completed || s.reps <= 0) {
      classified.push({ set: s, index: i, role: 'ignored' });
      continue;
    }
    if (s.isWarmup) {
      classified.push({ set: s, index: i, role: 'warmup_explicit' });
      continue;
    }

    const isAutoFeeder =
      inputMode === 'weighted' &&
      peakIndex > i &&
      peakWeight > 0 &&
      s.weightKg > 0 &&
      s.rir >= AUTO_FEEDER_CONFIG.minRir &&
      s.weightKg <= peakWeight * AUTO_FEEDER_CONFIG.maxWeightRatioToPeak &&
      (() => {
        const setE1Rm = calcQuickE1Rm(s.weightKg, s.reps);
        if (setE1Rm === null || peakE1Rm === null) return true;
        return setE1Rm <= peakE1Rm * AUTO_FEEDER_CONFIG.maxE1RmRatioToPeak;
      })();

    if (isAutoFeeder) {
      classified.push({ set: s, index: i, role: 'warmup_auto' });
      autoFeederSets.push(s);
    } else {
      classified.push({ set: s, index: i, role: 'working' });
      workingSets.push(s);
    }
  }

  return { classified, workingSets, autoFeederSets };
}
