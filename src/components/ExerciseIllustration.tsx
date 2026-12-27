import type { ReactNode } from 'react';
import {
  EXERCISE_POSE_LABELS_RU,
  type ExercisePose,
  type MuscleGroup,
} from '../../shared/types';

export interface ExerciseIllustrationProps {
  pose: ExercisePose;
  primaryMuscles?: MuscleGroup[];
  secondaryMuscles?: MuscleGroup[];
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ExerciseIllustrationProps['size']>, string> = {
  sm: 'w-12 h-12',
  md: 'w-16 h-16',
  lg: 'w-28 h-28',
};

const ATHLETE = '#E4E4E7';
const EQUIP = '#52525B';
const EQUIP_FILL = '#18181D';
const MAT = '#2E2E36';
const PRIMARY = '#EF4444';
const SECONDARY = '#7F1D1D';

interface PoseColors {
  color: (muscles: MuscleGroup[], isCanonicalPrimary?: boolean) => string;
  isActive: (muscles: MuscleGroup[], isCanonicalPrimary?: boolean) => boolean;
}

function createPoseColors(
  primaryMuscles?: MuscleGroup[],
  secondaryMuscles?: MuscleGroup[],
): PoseColors {
  const hasExplicitPrimary = Boolean(primaryMuscles && primaryMuscles.length > 0);

  const color = (muscles: MuscleGroup[], isCanonicalPrimary = false): string => {
    if (hasExplicitPrimary) {
      if (muscles.some((m) => primaryMuscles?.includes(m))) {
        return PRIMARY;
      }
      if (muscles.some((m) => secondaryMuscles?.includes(m))) {
        return SECONDARY;
      }
      return ATHLETE;
    }
    if (muscles.some((m) => secondaryMuscles?.includes(m))) {
      return SECONDARY;
    }
    return isCanonicalPrimary ? PRIMARY : ATHLETE;
  };

  const isActive = (muscles: MuscleGroup[], isCanonicalPrimary = false): boolean =>
    color(muscles, isCanonicalPrimary) !== ATHLETE;

  return { color, isActive };
}

function Plate({ cx, cy, r = 6.5 }: { cx: number; cy: number; r?: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="2.2" />
      <circle cx={cx} cy={cy} r={Math.max(1.8, r * 0.3)} fill="#0C0C0F" stroke={EQUIP} strokeWidth="1.2" />
    </g>
  );
}

function Head({ cx, cy, r = 4.1 }: { cx: number; cy: number; r?: number }) {
  return <circle cx={cx} cy={cy} r={r} fill="none" stroke={ATHLETE} strokeWidth="2.2" />;
}

const STROKE_PROPS = {
  fill: 'none',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function renderBenchFlat(p: PoseColors): ReactNode {
  const chestColor = p.color(['chest'], true);
  const chestOn = p.isActive(['chest'], true);
  const armColor = p.color(['triceps', 'shoulders'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Rack upright */}
      <path d="M18 65 V25 M15 28 H21" stroke={EQUIP} strokeWidth="2" {...STROKE_PROPS} />
      {/* Flat bench */}
      <path d="M22 50 V65 M55 50 V65" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      <rect x="16" y="47" width="46" height="4" rx="1.6" fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="1.8" />
      {/* Athlete */}
      <Head cx={23} cy={40} />
      <path d="M28 43 H47 L59 44 L60 63 H65" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Chest target */}
      <path
        d="M30 42.5 C32 37.5 39 37.5 41 42.5"
        stroke={chestColor}
        strokeWidth={chestOn ? 3.2 : 2.2}
        fill={chestOn ? chestColor : 'none'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Arm pressing barbell */}
      <path d="M32 42 L34 29 L35 19" stroke={armColor} strokeWidth="2.4" {...STROKE_PROPS} />
      <Plate cx={35} cy={18} r={6.5} />
    </g>
  );
}

function renderBenchIncline(p: PoseColors): ReactNode {
  const chestColor = p.color(['chest'], true);
  const chestOn = p.isActive(['chest'], true);
  const armColor = p.color(['triceps', 'shoulders'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Incline bench frame */}
      <path d="M27 39 V65 M51 54 V65" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      <path d="M20 30 L42 52 H55" stroke={EQUIP} strokeWidth="4" {...STROKE_PROPS} />
      <path d="M20 30 L42 52 H55" stroke={EQUIP_FILL} strokeWidth="1.6" {...STROKE_PROPS} />
      {/* Athlete */}
      <Head cx={24} cy={24} />
      <path d="M27 30 L44 48 L56 49 L58 63 H63" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Upper chest target */}
      <path
        d="M29.5 31.5 L37.5 39.5"
        stroke={chestColor}
        strokeWidth={chestOn ? 5 : 2.8}
        strokeLinecap="round"
      />
      {/* Pressing arm */}
      <path d="M31 32 L34 22 L37 16" stroke={armColor} strokeWidth="2.4" {...STROKE_PROPS} />
      <Plate cx={37} cy={16} r={6.2} />
    </g>
  );
}

function renderFlyCable(p: PoseColors): ReactNode {
  const chestColor = p.color(['chest'], true);
  const chestOn = p.isActive(['chest'], true);
  const shoulderColor = p.color(['shoulders'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Cable towers */}
      <path d="M13 15 V65 M67 15 V65 M10 15 H16 M64 15 H70" stroke={EQUIP} strokeWidth="2" {...STROKE_PROPS} />
      <circle cx={15} cy={21} r={2} fill={EQUIP} />
      <circle cx={65} cy={21} r={2} fill={EQUIP} />
      {/* Cables */}
      <path d="M15 21 L32 39 M65 21 L48 39" stroke={EQUIP} strokeWidth="1.3" strokeLinecap="round" />
      {/* Athlete front view */}
      <Head cx={40} cy={20} r={4} />
      <path d="M36 44 L34 64 M44 44 L46 64" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      <path d="M32 29 H48 L44 45 H36 Z" stroke={ATHLETE} strokeWidth="2.2" fill="#0C0C0F" strokeLinejoin="round" />
      {/* Pectorals */}
      <ellipse cx={36.8} cy={33.5} rx={3} ry={2.4} fill={chestOn ? chestColor : 'none'} stroke={chestColor} strokeWidth={chestOn ? 1.5 : 1.2} />
      <ellipse cx={43.2} cy={33.5} rx={3} ry={2.4} fill={chestOn ? chestColor : 'none'} stroke={chestColor} strokeWidth={chestOn ? 1.5 : 1.2} />
      {/* Arms curving inward */}
      <path d="M31 29 Q24 36 33 39" stroke={shoulderColor} strokeWidth="2.4" {...STROKE_PROPS} />
      <path d="M49 29 Q56 36 47 39" stroke={shoulderColor} strokeWidth="2.4" {...STROKE_PROPS} />
      <line x1="33" y1="36.5" x2="33" y2="41.5" stroke={EQUIP} strokeWidth="2" strokeLinecap="round" />
      <line x1="47" y1="36.5" x2="47" y2="41.5" stroke={EQUIP} strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function renderDip(p: PoseColors): ReactNode {
  const chestColor = p.color(['chest'], true);
  const tricepColor = p.color(['triceps'], true);
  const chestOn = p.isActive(['chest'], true);
  const tricepOn = p.isActive(['triceps'], true);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Dip bars */}
      <path d="M22 36 V65 M58 36 V65 M16 36 H31 M49 36 H64" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      {/* Athlete */}
      <Head cx={40} cy={18} r={4} />
      <path d="M34 26 H46 L43.5 43 H36.5 Z" fill="#0C0C0F" stroke={ATHLETE} strokeWidth="2.2" strokeLinejoin="round" />
      {/* Chest accent */}
      <path d="M36 30 H44" stroke={chestColor} strokeWidth={chestOn ? 4 : 2.2} strokeLinecap="round" />
      {/* Bent arms pushing down on bars */}
      <path
        d="M33 27 L25 22 L28 35"
        stroke={tricepColor}
        strokeWidth={tricepOn ? 3 : 2.4}
        {...STROKE_PROPS}
      />
      <path
        d="M47 27 L55 22 L52 35"
        stroke={tricepColor}
        strokeWidth={tricepOn ? 3 : 2.4}
        {...STROKE_PROPS}
      />
      {/* Suspended legs */}
      <path d="M37 43 L36 54 L40 60 M43 43 L44 54 L40 60" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
    </g>
  );
}

function renderPullup(p: PoseColors): ReactNode {
  const backColor = p.color(['back'], true);
  const backOn = p.isActive(['back'], true);
  const bicepColor = p.color(['biceps'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Pull-up rig */}
      <path d="M13 15 H67 M15 15 V65 M65 15 V65" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      {/* Athlete */}
      <Head cx={40} cy={22} r={4} />
      {/* Arms wide */}
      <path d="M24 15 L23 26 L32 30 M56 15 L57 26 L48 30" stroke={bicepColor} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Wide V-taper back */}
      <path
        d="M31 29.5 H49 L44 46 H36 Z"
        fill={backOn ? backColor : '#0C0C0F'}
        stroke={backOn ? backColor : ATHLETE}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Hanging legs */}
      <path d="M37 46 L36 58 L39 62 M43 46 L44 58 L41 62" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
    </g>
  );
}

function renderPulldown(p: PoseColors): ReactNode {
  const backColor = p.color(['back'], true);
  const backOn = p.isActive(['back'], true);
  const bicepColor = p.color(['biceps'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Overhead beam & cable */}
      <path d="M14 12 H66" stroke={EQUIP} strokeWidth="2.4" strokeLinecap="round" />
      <line x1="40" y1="12" x2="40" y2="19" stroke={EQUIP} strokeWidth="1.5" />
      {/* Wide angled pulldown bar */}
      <path d="M20 22 L31 19 H49 L60 22" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      {/* Seat & thigh pad */}
      <path d="M40 53 V65 M30 53 H50 M31 47 H49" stroke={EQUIP} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Athlete */}
      <Head cx={40} cy={28} r={3.9} />
      <path d="M22 22 L25 31 L32 34 M58 22 L55 31 L48 34" stroke={bicepColor} strokeWidth="2.4" {...STROKE_PROPS} />
      <path
        d="M32 34 H48 L44 49 H36 Z"
        fill={backOn ? backColor : '#0C0C0F'}
        stroke={backOn ? backColor : ATHLETE}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M35 49 L33 64 M45 49 L47 64" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
    </g>
  );
}

function renderRowBent(p: PoseColors): ReactNode {
  const backColor = p.color(['back'], true);
  const backOn = p.isActive(['back'], true);
  const gluteColor = p.color(['hamstrings', 'glutes'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Athlete lower body */}
      <path d="M25 64 H32 M29 64 L34 50 L25 39" stroke={gluteColor} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Hinged torso */}
      <path d="M25 39 L47 26" stroke={ATHLETE} strokeWidth="2.6" strokeLinecap="round" />
      {/* Highlighted back ridge */}
      <path
        d="M27.5 34.5 L44.5 24.5"
        stroke={backColor}
        strokeWidth={backOn ? 4.4 : 2}
        strokeLinecap="round"
      />
      <Head cx={53} cy={21} r={4} />
      {/* Pulling arm */}
      <path d="M44 29 L36 37 L46 49" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      <Plate cx={47} cy={50} r={6.5} />
    </g>
  );
}

function renderRowCable(p: PoseColors): ReactNode {
  const backColor = p.color(['back'], true);
  const backOn = p.isActive(['back'], true);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Cable machine tower + seat rail */}
      <path d="M64 20 V65 M16 55 H64 M54 55 L58 41" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      <rect x="19" y="50" width="15" height="3.5" rx="1.4" fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="1.6" />
      <circle cx={62} cy={41} r={2.2} fill={EQUIP} />
      <line x1="62" y1="41" x2="40" y2="40" stroke={EQUIP} strokeWidth="1.4" strokeLinecap="round" />
      {/* Athlete */}
      <Head cx={26} cy={22} r={4} />
      <path d="M27 28 L27 48 L43 47 L54 49" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Back highlight */}
      <path
        d="M23.5 30 V44.5"
        stroke={backColor}
        strokeWidth={backOn ? 4.4 : 2.2}
        strokeLinecap="round"
      />
      {/* Arm pulling handle back */}
      <path d="M28 31 L18 39 L39 40" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      <line x1="39.5" y1="37" x2="39.5" y2="43" stroke={EQUIP} strokeWidth="2.2" strokeLinecap="round" />
    </g>
  );
}

function renderDeadlift(p: PoseColors): ReactNode {
  const posteriorColor = p.color(['hamstrings', 'glutes'], true);
  const posteriorOn = p.isActive(['hamstrings', 'glutes'], true);
  const backColor = p.color(['back'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Feet & legs */}
      <path d="M29 64 H37 M32 64 L36 51 L23 39" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Posterior chain highlight (glutes/hamstrings) */}
      <path
        d="M23 41 L34 52"
        stroke={posteriorColor}
        strokeWidth={posteriorOn ? 4.8 : 2.4}
        strokeLinecap="round"
      />
      {/* Straight hinged torso */}
      <path
        d="M23 39 L45 25"
        stroke={backColor === SECONDARY ? SECONDARY : backColor === PRIMARY ? PRIMARY : ATHLETE}
        strokeWidth={backColor !== ATHLETE ? 3.8 : 2.8}
        strokeLinecap="round"
      />
      <Head cx={51} cy={21} r={4} />
      {/* Hanging arm holding barbell */}
      <path d="M44 28 L47 55" stroke={ATHLETE} strokeWidth="2.4" strokeLinecap="round" />
      <Plate cx={47} cy={56} r={8} />
    </g>
  );
}

function renderSquat(p: PoseColors): ReactNode {
  const quadColor = p.color(['quads'], true);
  const quadOn = p.isActive(['quads'], true);
  const gluteColor = p.color(['glutes'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Feet & lower body */}
      <path d="M34 64 H42 M37 64 L49 50 L26 45" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Quads accent along top of thigh */}
      <path
        d="M30 43.5 L47 47.5"
        stroke={quadColor}
        strokeWidth={quadOn ? 4.8 : 2.2}
        strokeLinecap="round"
      />
      {/* Glute accent */}
      <circle cx={25.5} cy={46} r={gluteColor !== ATHLETE ? 3.6 : 0} fill={gluteColor} />
      {/* Torso */}
      <path d="M26 45 L39 24" stroke={ATHLETE} strokeWidth="2.8" strokeLinecap="round" />
      <Head cx={42} cy={18} r={4} />
      {/* Arm holding bar across upper back */}
      <path d="M38 26 L34 34 L36 25" stroke={ATHLETE} strokeWidth="2.2" {...STROKE_PROPS} />
      <Plate cx={35} cy={24} r={6.2} />
    </g>
  );
}

function renderLegPress(p: PoseColors): ReactNode {
  const quadColor = p.color(['quads'], true);
  const quadOn = p.isActive(['quads'], true);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Machine base & angled rail */}
      <path d="M14 37 L27 54 H38" stroke={EQUIP} strokeWidth="3.8" {...STROKE_PROPS} />
      <path d="M38 56 L66 24" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      {/* Sled footplate */}
      <path d="M48 27 L59 38" stroke={EQUIP} strokeWidth="3.2" strokeLinecap="round" />
      <Plate cx={59} cy={25} r={5.4} />
      {/* Athlete */}
      <Head cx={18} cy={32} r={3.9} />
      <path d="M20 38 L29 51 L38 38 L52 32" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Quads accent */}
      <path
        d="M30 48.5 L38 37"
        stroke={quadColor}
        strokeWidth={quadOn ? 4.8 : 2.2}
        strokeLinecap="round"
      />
      {/* Hand gripping side handle */}
      <path d="M26 45 L35 50" stroke={ATHLETE} strokeWidth="2.2" strokeLinecap="round" />
    </g>
  );
}

function renderLegExtension(p: PoseColors): ReactNode {
  const quadColor = p.color(['quads'], true);
  const quadOn = p.isActive(['quads'], true);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Seat & frame */}
      <path d="M21 30 L24 49 H42 M21 49 V65 M38 49 V65" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      <circle cx={44} cy={50} r={2.8} fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="1.8" />
      <line x1="44" y1="50" x2="58" y2="43" stroke={EQUIP} strokeWidth="2" strokeLinecap="round" />
      <circle cx={59} cy={43} r={2.8} fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="1.6" />
      {/* Athlete */}
      <Head cx={26} cy={22} r={3.9} />
      <path d="M26 28 L29 46 H44 L61 39" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Quads accent */}
      <path
        d="M30 43.5 H42.5"
        stroke={quadColor}
        strokeWidth={quadOn ? 4.8 : 2.2}
        strokeLinecap="round"
      />
      <path d="M28 35 L35 46" stroke={ATHLETE} strokeWidth="2.1" strokeLinecap="round" />
    </g>
  );
}

function renderLegCurl(p: PoseColors): ReactNode {
  const hamColor = p.color(['hamstrings'], true);
  const hamOn = p.isActive(['hamstrings'], true);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Lying bench & lever */}
      <path d="M16 45 L49 48 M23 46 V65 M45 48 V65" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      <circle cx={53} cy={46} r={2.6} fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="1.8" />
      <line x1="53" y1="46" x2="46" y2="29" stroke={EQUIP} strokeWidth="2" strokeLinecap="round" />
      <circle cx={45} cy={29} r={2.8} fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="1.6" />
      {/* Athlete prone */}
      <Head cx={19} cy={38} r={3.9} />
      <path d="M23 41 L18 50" stroke={ATHLETE} strokeWidth="2.1" strokeLinecap="round" />
      <path d="M23 41 L38 43 L52 44 L47 28" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Hamstrings accent along back of thigh */}
      <path
        d="M39.5 40.5 L50.5 41.5"
        stroke={hamColor}
        strokeWidth={hamOn ? 4.8 : 2.2}
        strokeLinecap="round"
      />
    </g>
  );
}

function renderCalfRaise(p: PoseColors): ReactNode {
  const calfColor = p.color(['calves'], true);
  const calfOn = p.isActive(['calves'], true);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Step block */}
      <rect x="29" y="57" width="21" height="8" rx="1.6" fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="1.8" />
      {/* Athlete balanced on balls of feet */}
      <Head cx={39} cy={15} r={4} />
      <path d="M39 21 V39 L41 49 L44 56.5 H39" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Elevated heel */}
      <path d="M44 56.5 L35 53.5" stroke={ATHLETE} strokeWidth="2.2" strokeLinecap="round" />
      {/* Distinct calf muscle highlight */}
      <path
        d="M37.5 47 Q34.5 50.5 38.5 53.5"
        stroke={calfColor}
        strokeWidth={calfOn ? 4.2 : 2}
        strokeLinecap="round"
        fill="none"
      />
      {/* Arm holding dumbbell at side */}
      <path d="M39 24 L43 38" stroke={ATHLETE} strokeWidth="2.2" strokeLinecap="round" />
      <line x1="40.5" y1="40" x2="46.5" y2="40" stroke={EQUIP} strokeWidth="2.8" strokeLinecap="round" />
    </g>
  );
}

function renderOhp(p: PoseColors): ReactNode {
  const shoulderColor = p.color(['shoulders'], true);
  const shoulderOn = p.isActive(['shoulders'], true);
  const tricepColor = p.color(['triceps'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Overhead barbell */}
      <line x1="14" y1="15" x2="66" y2="15" stroke={EQUIP} strokeWidth="2.2" strokeLinecap="round" />
      <rect x="16" y="10" width="3.5" height="10" rx="1" fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="1.5" />
      <rect x="60.5" y="10" width="3.5" height="10" rx="1" fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="1.5" />
      {/* Arms pressing straight up */}
      <path d="M32 35 L27 25 L27 16 M48 35 L53 25 L53 16" stroke={tricepColor} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Athlete */}
      <Head cx={40} cy={29} r={3.9} />
      <path d="M33 35 H47 L43.5 50 H36.5 Z" fill="#0C0C0F" stroke={ATHLETE} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M37 50 L35 64 M43 50 L45 64" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Deltoid caps */}
      <circle cx={32.5} cy={35.5} r={shoulderOn ? 3.5 : 2} fill={shoulderOn ? shoulderColor : 'none'} stroke={shoulderColor} strokeWidth="1.2" />
      <circle cx={47.5} cy={35.5} r={shoulderOn ? 3.5 : 2} fill={shoulderOn ? shoulderColor : 'none'} stroke={shoulderColor} strokeWidth="1.2" />
    </g>
  );
}

function renderLateralRaise(p: PoseColors): ReactNode {
  const shoulderColor = p.color(['shoulders'], true);
  const shoulderOn = p.isActive(['shoulders'], true);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Motion arcs */}
      <path d="M26 48 A17 17 0 0 1 17 37" stroke={EQUIP} strokeWidth="1.2" strokeDasharray="2.5 2.5" {...STROKE_PROPS} />
      <path d="M54 48 A17 17 0 0 0 63 37" stroke={EQUIP} strokeWidth="1.2" strokeDasharray="2.5 2.5" {...STROKE_PROPS} />
      {/* Athlete */}
      <Head cx={40} cy={21} r={4} />
      <path d="M33 29 H47 L43.5 46 H36.5 Z" fill="#0C0C0F" stroke={ATHLETE} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M37 46 L35 64 M43 46 L45 64" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Wide raised arms */}
      <path d="M32 30 L16 33.5 M48 30 L64 33.5" stroke={ATHLETE} strokeWidth="2.4" strokeLinecap="round" />
      {/* Dumbbells */}
      <line x1="14.5" y1="30.5" x2="14.5" y2="36.5" stroke={EQUIP} strokeWidth="3.2" strokeLinecap="round" />
      <line x1="65.5" y1="30.5" x2="65.5" y2="36.5" stroke={EQUIP} strokeWidth="3.2" strokeLinecap="round" />
      {/* Deltoid caps */}
      <circle cx={32.2} cy={29.5} r={shoulderOn ? 3.8 : 2} fill={shoulderOn ? shoulderColor : 'none'} stroke={shoulderColor} strokeWidth="1.2" />
      <circle cx={47.8} cy={29.5} r={shoulderOn ? 3.8 : 2} fill={shoulderOn ? shoulderColor : 'none'} stroke={shoulderColor} strokeWidth="1.2" />
    </g>
  );
}

function renderCurl(p: PoseColors): ReactNode {
  const bicepColor = p.color(['biceps'], true);
  const bicepOn = p.isActive(['biceps'], true);
  const forearmColor = p.color(['forearms'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Motion arc */}
      <path d="M47 47 A12 12 0 0 0 51 34" stroke={EQUIP} strokeWidth="1.2" strokeDasharray="2.5 2.5" {...STROKE_PROPS} />
      {/* Athlete side view */}
      <Head cx={36} cy={17} r={4} />
      <path d="M35 23 V42 L36 53 L36 64 H42" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Upper arm pinned */}
      <path d="M36 26 L38 40" stroke={ATHLETE} strokeWidth="2.4" strokeLinecap="round" />
      {/* Bicep peak highlight */}
      <path
        d="M39.5 29.5 Q43 32.5 40.5 36"
        stroke={bicepColor}
        strokeWidth={bicepOn ? 4.2 : 2}
        strokeLinecap="round"
        fill="none"
      />
      {/* Curled forearm */}
      <path d="M38 40 L49 30.5" stroke={forearmColor} strokeWidth="2.4" strokeLinecap="round" />
      {/* Dumbbell */}
      <line x1="47.5" y1="27.5" x2="52.5" y2="31.5" stroke={EQUIP} strokeWidth="3.6" strokeLinecap="round" />
    </g>
  );
}

function renderTricepPush(p: PoseColors): ReactNode {
  const tricepColor = p.color(['triceps'], true);
  const tricepOn = p.isActive(['triceps'], true);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Tall cable tower */}
      <path d="M62 14 V65 M50 14 H62" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      <circle cx={52} cy={16} r={2} fill={EQUIP} />
      <line x1="52" y1="16" x2="52" y2="41" stroke={EQUIP} strokeWidth="1.4" strokeLinecap="round" />
      {/* Rope / handle */}
      <line x1="48" y1="42" x2="54" y2="42" stroke={EQUIP} strokeWidth="2.4" strokeLinecap="round" />
      {/* Athlete */}
      <Head cx={32} cy={20} r={4} />
      <path d="M32 26 L36 44 L33 64 M36 44 L41 64" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Upper arm pinned */}
      <path d="M34 28 L39 39" stroke={ATHLETE} strokeWidth="2.4" strokeLinecap="round" />
      {/* Tricep highlight on back of upper arm */}
      <path
        d="M32 30.5 Q31 35 35.5 37.5"
        stroke={tricepColor}
        strokeWidth={tricepOn ? 4.2 : 2}
        strokeLinecap="round"
        fill="none"
      />
      {/* Forearm pressing down */}
      <path d="M39 39 L51 42" stroke={ATHLETE} strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

function renderCore(p: PoseColors): ReactNode {
  const absColor = p.color(['abs'], true);
  const absOn = p.isActive(['abs'], true);

  return (
    <g>
      {/* Exercise mat */}
      <line x1="12" y1="62" x2="68" y2="62" stroke={EQUIP} strokeWidth="3.2" strokeLinecap="round" />
      {/* Crunch silhouette */}
      <Head cx={19} cy={38} r={4} />
      <path d="M23 45 C26 54 31 57 36 57 L48 43 L56 59 H62" stroke={ATHLETE} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Arms reaching forward */}
      <path d="M24 44 L40 41" stroke={ATHLETE} strokeWidth="2.2" strokeLinecap="round" />
      {/* Abs highlight along curved front torso */}
      <path
        d="M27 46 C29.5 51 32.5 53.5 36.5 53.5"
        stroke={absColor}
        strokeWidth={absOn ? 4.8 : 2.2}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

function renderHipThrust(p: PoseColors): ReactNode {
  const gluteColor = p.color(['glutes'], true);
  const gluteOn = p.isActive(['glutes'], true);
  const hamColor = p.color(['hamstrings'], false);

  return (
    <g>
      <line x1="10" y1="65" x2="70" y2="65" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
      {/* Flat bench */}
      <path d="M14 48 V65 M25 48 V65" stroke={EQUIP} strokeWidth="2.2" {...STROKE_PROPS} />
      <rect x="10" y="45" width="19" height="4" rx="1.4" fill={EQUIP_FILL} stroke={EQUIP} strokeWidth="1.8" />
      {/* Athlete bridged horizontally */}
      <Head cx={16} cy={35} r={3.9} />
      <path d="M21 41 H42" stroke={ATHLETE} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M42 41 H57 L58 63 H63" stroke={hamColor} strokeWidth="2.4" {...STROKE_PROPS} />
      {/* Glute highlight at hip apex */}
      <ellipse
        cx={41.5}
        cy={43.5}
        rx={4.8}
        ry={3.1}
        fill={gluteOn ? gluteColor : 'none'}
        stroke={gluteColor}
        strokeWidth={gluteOn ? 1.5 : 1.2}
      />
      {/* Arms securing barbell */}
      <path d="M25 41 L42 36" stroke={ATHLETE} strokeWidth="2.1" strokeLinecap="round" />
      <Plate cx={42} cy={35} r={6.4} />
    </g>
  );
}

const POSE_RENDERERS: Record<ExercisePose, (p: PoseColors) => ReactNode> = {
  bench_flat: renderBenchFlat,
  bench_incline: renderBenchIncline,
  fly_cable: renderFlyCable,
  dip: renderDip,
  pullup: renderPullup,
  pulldown: renderPulldown,
  row_bent: renderRowBent,
  row_cable: renderRowCable,
  deadlift: renderDeadlift,
  squat: renderSquat,
  leg_press: renderLegPress,
  leg_extension: renderLegExtension,
  leg_curl: renderLegCurl,
  calf_raise: renderCalfRaise,
  ohp: renderOhp,
  lateral_raise: renderLateralRaise,
  curl: renderCurl,
  tricep_push: renderTricepPush,
  core: renderCore,
  hip_thrust: renderHipThrust,
};

export function ExerciseIllustration({
  pose,
  primaryMuscles,
  secondaryMuscles,
  size = 'md',
  className = '',
}: ExerciseIllustrationProps) {
  const palette = createPoseColors(primaryMuscles, secondaryMuscles);
  const label = EXERCISE_POSE_LABELS_RU[pose];

  return (
    <svg
      viewBox="0 0 80 80"
      role="img"
      aria-label={label}
      className={`${SIZE_CLASSES[size]} shrink-0 select-none ${className}`}
    >
      <rect
        x="0.75"
        y="0.75"
        width="78.5"
        height="78.5"
        rx="14"
        fill="#0C0C0F"
        stroke="#24242A"
        strokeWidth="1.5"
      />
      {POSE_RENDERERS[pose](palette)}
    </svg>
  );
}
