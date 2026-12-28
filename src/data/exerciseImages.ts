import {
  normalizeExercisePose,
  type CanonicalExercisePose,
  type ExerciseDefinition,
  type ExercisePose,
} from '../../shared/types';

export type ExerciseImageSurfaceTone = 'light' | 'dark';

export interface ExerciseImageAsset {
  url: string;
  posterUrl: string;
  surfaceTone: ExerciseImageSurfaceTone;
}

function toExercisePosterUrl(url: string): string {
  if (/^\/exercises\/[^/]+\.gif$/i.test(url)) {
    return url.replace(/^\/exercises\//i, '/exercises/posters/');
  }
  return url;
}

function lightGif(fileName: string): ExerciseImageAsset {
  const url = `/exercises/${fileName}`;
  return {
    url,
    posterUrl: toExercisePosterUrl(url),
    surfaceTone: 'light',
  };
}

/**
 * Локальные анатомические иллюстрации (360x360 GIF, серый силуэт с красными
 * рабочими мышцами на светлом фоне) для всех 40 канонических поз.
 */
export const CANONICAL_POSE_IMAGES: Record<CanonicalExercisePose, ExerciseImageAsset> = {
  // Ноги (14)
  squat_back: lightGif('squat_back.gif'),
  squat_front: lightGif('squat_front.gif'),
  hack_squat: lightGif('hack_squat.gif'),
  leg_press: lightGif('leg_press.gif'),
  bulgarian_split_squat: lightGif('bulgarian_split_squat.gif'),
  lunge_dumbbell: lightGif('lunge_dumbbell.gif'),
  romanian_deadlift: lightGif('romanian_deadlift.gif'),
  deadlift: lightGif('deadlift.gif'),
  leg_extension: lightGif('leg_extension.gif'),
  leg_curl_lying: lightGif('leg_curl_lying.gif'),
  leg_curl_seated: lightGif('leg_curl_seated.gif'),
  hip_thrust: lightGif('hip_thrust.gif'),
  calf_raise_standing: lightGif('calf_raise_standing.gif'),
  calf_raise_seated: lightGif('calf_raise_seated.gif'),
  // Жим (10)
  bench_barbell: lightGif('bench_barbell.gif'),
  bench_dumbbell: lightGif('bench_dumbbell.gif'),
  incline_bench: lightGif('incline_bench.gif'),
  fly_cable: lightGif('fly_cable.gif'),
  pushup: lightGif('pushup.gif'),
  dip: lightGif('dip.gif'),
  ohp_barbell: lightGif('ohp_barbell.gif'),
  ohp_dumbbell: lightGif('ohp_dumbbell.gif'),
  lateral_raise: lightGif('lateral_raise.gif'),
  rear_delt_fly: lightGif('rear_delt_fly.gif'),
  // Тяги (6)
  pullup: lightGif('pullup.gif'),
  pulldown_wide: lightGif('pulldown_wide.gif'),
  row_barbell: lightGif('row_barbell.gif'),
  row_dumbbell: lightGif('row_dumbbell.gif'),
  row_cable: lightGif('row_cable.gif'),
  back_extension: lightGif('back_extension.gif'),
  // Руки и пресс (10)
  curl_barbell: lightGif('curl_barbell.gif'),
  curl_dumbbell: lightGif('curl_dumbbell.gif'),
  hammer_curl: lightGif('hammer_curl.gif'),
  tricep_pushdown: lightGif('tricep_pushdown.gif'),
  tricep_overhead: lightGif('tricep_overhead.gif'),
  skullcrusher: lightGif('skullcrusher.gif'),
  wrist_curl: lightGif('wrist_curl.gif'),
  plank: lightGif('plank.gif'),
  crunch: lightGif('crunch.gif'),
  hanging_leg_raise: lightGif('hanging_leg_raise.gif'),
};

/**
 * Полный реестр изображений для всех 62 встроенных упражнений.
 * Для заметно отличающихся вариаций используются отдельные файлы-переопределения.
 */
export const BUILT_IN_EXERCISE_IMAGES: Record<string, ExerciseImageAsset> = {
  // Грудь (7)
  'barbell-bench-press': CANONICAL_POSE_IMAGES.bench_barbell,
  'incline-barbell-press': CANONICAL_POSE_IMAGES.incline_bench,
  'dumbbell-bench-press': CANONICAL_POSE_IMAGES.bench_dumbbell,
  'incline-dumbbell-press': lightGif('incline-dumbbell-press.gif'),
  'cable-crossover': CANONICAL_POSE_IMAGES.fly_cable,
  'pec-deck-fly': lightGif('pec-deck-fly.gif'),
  pushups: CANONICAL_POSE_IMAGES.pushup,

  // Спина (9)
  'pullup-wide': CANONICAL_POSE_IMAGES.pullup,
  'pullup-chin': lightGif('chinup.gif'),
  'gravitron-pullup': lightGif('gravitron-pullup.gif'),
  'lat-pulldown-wide': CANONICAL_POSE_IMAGES.pulldown_wide,
  'lat-pulldown-neutral': CANONICAL_POSE_IMAGES.pulldown_wide,
  'barbell-bent-over-row': CANONICAL_POSE_IMAGES.row_barbell,
  'dumbbell-one-arm-row': CANONICAL_POSE_IMAGES.row_dumbbell,
  'seated-cable-row': CANONICAL_POSE_IMAGES.row_cable,
  't-bar-row': lightGif('t-bar-row.gif'),

  // Плечи (5) и задняя дельта (4)
  'barbell-ohp': CANONICAL_POSE_IMAGES.ohp_barbell,
  'dumbbell-shoulder-press': CANONICAL_POSE_IMAGES.ohp_dumbbell,
  'machine-shoulder-press': CANONICAL_POSE_IMAGES.ohp_dumbbell,
  'dumbbell-lateral-raise': CANONICAL_POSE_IMAGES.lateral_raise,
  'cable-lateral-raise': lightGif('cable-lateral-raise.gif'),
  'reverse-pec-deck': CANONICAL_POSE_IMAGES.rear_delt_fly,
  'cable-face-pull': CANONICAL_POSE_IMAGES.rear_delt_fly,
  'bent-over-dumbbell-rear-delt-fly': CANONICAL_POSE_IMAGES.rear_delt_fly,
  'cable-rear-delt-fly': CANONICAL_POSE_IMAGES.rear_delt_fly,

  // Бицепс (5)
  'barbell-curl': CANONICAL_POSE_IMAGES.curl_barbell,
  'ez-bar-curl': CANONICAL_POSE_IMAGES.curl_barbell,
  'incline-dumbbell-curl': CANONICAL_POSE_IMAGES.curl_dumbbell,
  'dumbbell-hammer-curl': CANONICAL_POSE_IMAGES.hammer_curl,
  'cable-bicep-curl': CANONICAL_POSE_IMAGES.curl_dumbbell,

  // Трицепс (5)
  'dips-bodyweight': CANONICAL_POSE_IMAGES.dip,
  'gravitron-dip': lightGif('gravitron-dip.gif'),
  'cable-tricep-pushdown': CANONICAL_POSE_IMAGES.tricep_pushdown,
  'overhead-rope-extension': CANONICAL_POSE_IMAGES.tricep_overhead,
  'skull-crusher': CANONICAL_POSE_IMAGES.skullcrusher,

  // Предплечья (4)
  'barbell-wrist-curl': CANONICAL_POSE_IMAGES.wrist_curl,
  'reverse-wrist-curl': lightGif('reverse-wrist-curl.gif'),
  'reverse-barbell-curl': lightGif('reverse-barbell-curl.gif'),
  'farmers-walk': lightGif('farmers-walk.gif'),

  // Пресс (5)
  'hanging-leg-raise': CANONICAL_POSE_IMAGES.hanging_leg_raise,
  'floor-crunch': CANONICAL_POSE_IMAGES.crunch,
  plank: CANONICAL_POSE_IMAGES.plank,
  'reverse-crunch': lightGif('reverse-crunch.gif'),
  'cable-crunch': lightGif('cable-crunch.gif'),

  // Квадрицепс (7)
  'barbell-back-squat': CANONICAL_POSE_IMAGES.squat_back,
  'barbell-front-squat': CANONICAL_POSE_IMAGES.squat_front,
  'hack-squat': CANONICAL_POSE_IMAGES.hack_squat,
  'leg-press': CANONICAL_POSE_IMAGES.leg_press,
  'leg-extension': CANONICAL_POSE_IMAGES.leg_extension,
  'bulgarian-split-squat': CANONICAL_POSE_IMAGES.bulgarian_split_squat,
  'dumbbell-walking-lunge': CANONICAL_POSE_IMAGES.lunge_dumbbell,

  // Бицепс бедра (5)
  'conventional-deadlift': CANONICAL_POSE_IMAGES.deadlift,
  'romanian-deadlift': CANONICAL_POSE_IMAGES.romanian_deadlift,
  'lying-leg-curl': CANONICAL_POSE_IMAGES.leg_curl_lying,
  'seated-leg-curl': CANONICAL_POSE_IMAGES.leg_curl_seated,
  hyperextension: CANONICAL_POSE_IMAGES.back_extension,

  // Ягодицы (5)
  'barbell-hip-thrust': CANONICAL_POSE_IMAGES.hip_thrust,
  'machine-hip-thrust': lightGif('machine-hip-thrust.gif'),
  'bodyweight-glute-bridge': lightGif('bodyweight-glute-bridge.gif'),
  'dumbbell-rdl': lightGif('dumbbell-rdl.gif'),
  'hip-abduction-machine': lightGif('hip-abduction-machine.gif'),

  // Икры (4)
  'standing-calf-raise': CANONICAL_POSE_IMAGES.calf_raise_standing,
  'seated-calf-raise': CANONICAL_POSE_IMAGES.calf_raise_seated,
  'leg-press-calf-raise': lightGif('leg-press-calf-raise.gif'),
  'smith-calf-raise': CANONICAL_POSE_IMAGES.calf_raise_standing,
};

export function resolveExerciseImageAsset(
  exerciseId?: string,
  customImageUrl?: string,
  pose?: ExercisePose,
): ExerciseImageAsset | null {
  const trimmedCustom = customImageUrl?.trim();
  if (trimmedCustom) {
    return {
      url: trimmedCustom,
      posterUrl: toExercisePosterUrl(trimmedCustom),
      surfaceTone: 'dark',
    };
  }
  if (exerciseId && exerciseId in BUILT_IN_EXERCISE_IMAGES) {
    return BUILT_IN_EXERCISE_IMAGES[exerciseId];
  }
  if (pose) {
    return CANONICAL_POSE_IMAGES[normalizeExercisePose(pose)];
  }
  return null;
}

export function resolveExerciseImageUrl(
  exerciseId?: string,
  customImageUrl?: string,
  pose?: ExercisePose,
): string | null {
  return resolveExerciseImageAsset(exerciseId, customImageUrl, pose)?.url ?? null;
}

export function resolveExercisePosterUrl(
  exerciseOrId?: string | Pick<ExerciseDefinition, 'id' | 'imageUrl' | 'pose'>,
  customImageUrl?: string,
  pose?: ExercisePose,
): string | null {
  if (exerciseOrId && typeof exerciseOrId === 'object') {
    return (
      resolveExerciseImageAsset(
        exerciseOrId.id,
        exerciseOrId.imageUrl,
        exerciseOrId.pose,
      )?.posterUrl ?? null
    );
  }
  return resolveExerciseImageAsset(exerciseOrId, customImageUrl, pose)?.posterUrl ?? null;
}
