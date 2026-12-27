import { createElement, type ReactNode } from 'react';
import type { MuscleGroup } from '../../../shared/types';

export interface PosePalette {
  uid: string;
  bodyGrad: string;
  bodyDarkGrad: string;
  equipGrad: string;
  padGrad: string;
  primaryGrad: string;
  secondaryGrad: string;
  fillFor: (muscles: MuscleGroup[], isCanonicalPrimary?: boolean) => string;
  muscleStroke: (muscles: MuscleGroup[], isCanonicalPrimary?: boolean) => string;
  isActive: (muscles: MuscleGroup[], isCanonicalPrimary?: boolean) => boolean;
}

export type PoseRenderer = (p: PosePalette) => ReactNode;

export function createPosePalette(
  uid: string,
  primaryMuscles?: MuscleGroup[],
  secondaryMuscles?: MuscleGroup[],
): PosePalette {
  const bodyGrad = `url(#${uid}-body)`;
  const bodyDarkGrad = `url(#${uid}-body-dark)`;
  const equipGrad = `url(#${uid}-equip)`;
  const padGrad = `url(#${uid}-pad)`;
  const primaryGrad = `url(#${uid}-primary)`;
  const secondaryGrad = `url(#${uid}-secondary)`;

  const hasExplicitPrimary = Boolean(primaryMuscles && primaryMuscles.length > 0);

  const resolveRole = (
    muscles: MuscleGroup[],
    isCanonicalPrimary = false,
  ): 'primary' | 'secondary' | 'neutral' => {
    if (hasExplicitPrimary) {
      if (muscles.some((m) => primaryMuscles?.includes(m))) {
        return 'primary';
      }
      if (muscles.some((m) => secondaryMuscles?.includes(m))) {
        return 'secondary';
      }
      return 'neutral';
    }
    if (muscles.some((m) => secondaryMuscles?.includes(m))) {
      return 'secondary';
    }
    return isCanonicalPrimary ? 'primary' : 'neutral';
  };

  return {
    uid,
    bodyGrad,
    bodyDarkGrad,
    equipGrad,
    padGrad,
    primaryGrad,
    secondaryGrad,
    fillFor: (muscles, isCanonicalPrimary = false) => {
      const role = resolveRole(muscles, isCanonicalPrimary);
      if (role === 'primary') return primaryGrad;
      if (role === 'secondary') return secondaryGrad;
      return bodyGrad;
    },
    muscleStroke: (muscles, isCanonicalPrimary = false) => {
      const role = resolveRole(muscles, isCanonicalPrimary);
      if (role === 'primary') return '#FCA5A5';
      if (role === 'secondary') return '#FDE68A';
      return 'none';
    },
    isActive: (muscles, isCanonicalPrimary = false) =>
      resolveRole(muscles, isCanonicalPrimary) !== 'neutral',
  };
}

export function IllustrationDefs({ uid }: { uid: string }) {
  return createElement(
    'defs',
    null,
    createElement(
      'linearGradient',
      { id: `${uid}-tile-bg`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' },
      createElement('stop', { offset: '0%', stopColor: '#15151B' }),
      createElement('stop', { offset: '55%', stopColor: '#101014' }),
      createElement('stop', { offset: '100%', stopColor: '#0B0B0F' }),
    ),
    createElement(
      'linearGradient',
      { id: `${uid}-body`, x1: '15%', y1: '0%', x2: '85%', y2: '100%' },
      createElement('stop', { offset: '0%', stopColor: '#E4E4E7' }),
      createElement('stop', { offset: '55%', stopColor: '#A1A1AA' }),
      createElement('stop', { offset: '100%', stopColor: '#52525B' }),
    ),
    createElement(
      'linearGradient',
      { id: `${uid}-body-dark`, x1: '15%', y1: '0%', x2: '85%', y2: '100%' },
      createElement('stop', { offset: '0%', stopColor: '#8B8B96' }),
      createElement('stop', { offset: '55%', stopColor: '#52525B' }),
      createElement('stop', { offset: '100%', stopColor: '#2E2E36' }),
    ),
    createElement(
      'linearGradient',
      { id: `${uid}-equip`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' },
      createElement('stop', { offset: '0%', stopColor: '#71717A' }),
      createElement('stop', { offset: '50%', stopColor: '#3F3F46' }),
      createElement('stop', { offset: '100%', stopColor: '#1F1F26' }),
    ),
    createElement(
      'linearGradient',
      { id: `${uid}-pad`, x1: '0%', y1: '0%', x2: '0%', y2: '100%' },
      createElement('stop', { offset: '0%', stopColor: '#3B3B46' }),
      createElement('stop', { offset: '100%', stopColor: '#18181D' }),
    ),
    createElement(
      'linearGradient',
      { id: `${uid}-primary`, x1: '15%', y1: '0%', x2: '85%', y2: '100%' },
      createElement('stop', { offset: '0%', stopColor: '#F87171' }),
      createElement('stop', { offset: '50%', stopColor: '#EF4444' }),
      createElement('stop', { offset: '100%', stopColor: '#B91C1C' }),
    ),
    createElement(
      'linearGradient',
      { id: `${uid}-secondary`, x1: '15%', y1: '0%', x2: '85%', y2: '100%' },
      createElement('stop', { offset: '0%', stopColor: '#FCD34D' }),
      createElement('stop', { offset: '50%', stopColor: '#F59E0B' }),
      createElement('stop', { offset: '100%', stopColor: '#B45309' }),
    ),
    createElement(
      'radialGradient',
      { id: `${uid}-head`, cx: '35%', cy: '30%', r: '70%' },
      createElement('stop', { offset: '0%', stopColor: '#F4F4F5' }),
      createElement('stop', { offset: '55%', stopColor: '#A1A1AA' }),
      createElement('stop', { offset: '100%', stopColor: '#52525B' }),
    ),
  );
}

export const SEAM = '#0C0C10';
export const STEEL_LIGHT = '#71717A';
export const STEEL_DARK = '#27272E';
export const FLOOR_Y = 102;

export function FloorLine({ y = FLOOR_Y, x1 = 10, x2 = 110 }: { y?: number; x1?: number; x2?: number }) {
  return createElement('line', {
    x1,
    y1: y,
    x2,
    y2: y,
    stroke: '#2E2E38',
    strokeWidth: 2,
    strokeLinecap: 'round',
  });
}

export interface LimbProps {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  fill: string;
  seamWidth?: number;
}

export function Limb({ x1, y1, x2, y2, width, fill, seamWidth = 2.4 }: LimbProps) {
  return createElement(
    'g',
    null,
    createElement('line', {
      x1,
      y1,
      x2,
      y2,
      stroke: SEAM,
      strokeWidth: width + seamWidth,
      strokeLinecap: 'round',
    }),
    createElement('line', {
      x1,
      y1,
      x2,
      y2,
      stroke: fill,
      strokeWidth: width,
      strokeLinecap: 'round',
    }),
  );
}

export interface LimbPathProps {
  d: string;
  width: number;
  fill: string;
  seamWidth?: number;
}

export function LimbPath({ d, width, fill, seamWidth = 2.4 }: LimbPathProps) {
  return createElement(
    'g',
    null,
    createElement('path', {
      d,
      fill: 'none',
      stroke: SEAM,
      strokeWidth: width + seamWidth,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    }),
    createElement('path', {
      d,
      fill: 'none',
      stroke: fill,
      strokeWidth: width,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    }),
  );
}

export interface AthleteHeadProps {
  cx: number;
  cy: number;
  r?: number;
  uid: string;
  facing?: 'left' | 'right' | 'front';
  dark?: boolean;
}

export function AthleteHead({
  cx,
  cy,
  r = 7.4,
  uid,
  facing = 'right',
  dark = false,
}: AthleteHeadProps) {
  const dir = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
  return createElement(
    'g',
    null,
    dir !== 0
      ? createElement('path', {
          d: `M${cx + dir * r * 0.45} ${cy - r * 0.4} L${cx + dir * r * 1.12} ${cy + r * 0.12} L${cx + dir * r * 0.4} ${cy + r * 0.58} Z`,
          fill: dark ? '#52525B' : '#A1A1AA',
          stroke: SEAM,
          strokeWidth: 1.1,
          strokeLinejoin: 'round',
        })
      : null,
    createElement('circle', {
      cx,
      cy,
      r,
      fill: dark ? `url(#${uid}-body-dark)` : `url(#${uid}-head)`,
      stroke: SEAM,
      strokeWidth: 1.4,
    }),
    createElement('path', {
      d: `M${cx - r * 0.45} ${cy - r * 0.45} Q${cx} ${cy - r * 0.72} ${cx + r * 0.35} ${cy - r * 0.45}`,
      fill: 'none',
      stroke: '#F4F4F5',
      strokeOpacity: 0.35,
      strokeWidth: 1.1,
      strokeLinecap: 'round',
    }),
  );
}

export function Plate({
  cx,
  cy,
  r = 11,
  equipGrad,
}: {
  cx: number;
  cy: number;
  r?: number;
  equipGrad: string;
}) {
  return createElement(
    'g',
    null,
    createElement('circle', {
      cx,
      cy,
      r,
      fill: equipGrad,
      stroke: SEAM,
      strokeWidth: 1.5,
    }),
    createElement('circle', {
      cx,
      cy,
      r: r * 0.76,
      fill: '#18181D',
      stroke: STEEL_LIGHT,
      strokeWidth: 0.9,
      strokeOpacity: 0.55,
    }),
    createElement('circle', {
      cx,
      cy,
      r: Math.max(2.2, r * 0.25),
      fill: '#0C0C10',
      stroke: STEEL_LIGHT,
      strokeWidth: 1.1,
    }),
  );
}

export function PlateSide({
  x,
  cy,
  w = 4.6,
  h = 18,
  equipGrad,
}: {
  x: number;
  cy: number;
  w?: number;
  h?: number;
  equipGrad: string;
}) {
  return createElement('rect', {
    x: x - w / 2,
    y: cy - h / 2,
    width: w,
    height: h,
    rx: 1.6,
    fill: equipGrad,
    stroke: SEAM,
    strokeWidth: 1.1,
  });
}

export function Dumbbell({
  cx,
  cy,
  angle = 0,
  scale = 1,
  equipGrad,
}: {
  cx: number;
  cy: number;
  angle?: number;
  scale?: number;
  equipGrad: string;
}) {
  return createElement(
    'g',
    { transform: `translate(${cx} ${cy}) rotate(${angle}) scale(${scale})` },
    createElement('line', {
      x1: -6,
      y1: 0,
      x2: 6,
      y2: 0,
      stroke: STEEL_LIGHT,
      strokeWidth: 2.8,
      strokeLinecap: 'round',
    }),
    createElement('rect', {
      x: -9.5,
      y: -5.4,
      width: 4.8,
      height: 10.8,
      rx: 1.8,
      fill: equipGrad,
      stroke: SEAM,
      strokeWidth: 1.1,
    }),
    createElement('rect', {
      x: 4.7,
      y: -5.4,
      width: 4.8,
      height: 10.8,
      rx: 1.8,
      fill: equipGrad,
      stroke: SEAM,
      strokeWidth: 1.1,
    }),
  );
}

export function BenchFlat({
  x,
  y,
  width,
  padGrad,
  equipGrad,
  floorY = FLOOR_Y,
}: {
  x: number;
  y: number;
  width: number;
  padGrad: string;
  equipGrad: string;
  floorY?: number;
}) {
  const lx1 = x + Math.min(8, width * 0.18);
  const lx2 = x + width - Math.min(8, width * 0.18);
  return createElement(
    'g',
    null,
    createElement('rect', {
      x: lx1 - 2.2,
      y: y + 4,
      width: 4.4,
      height: floorY - y - 4,
      rx: 1,
      fill: equipGrad,
      stroke: SEAM,
      strokeWidth: 1.1,
    }),
    createElement('rect', {
      x: lx2 - 2.2,
      y: y + 4,
      width: 4.4,
      height: floorY - y - 4,
      rx: 1,
      fill: equipGrad,
      stroke: SEAM,
      strokeWidth: 1.1,
    }),
    createElement('rect', {
      x: lx1 - 6,
      y: floorY - 3.5,
      width: 12,
      height: 3.5,
      rx: 1.2,
      fill: STEEL_DARK,
    }),
    createElement('rect', {
      x: lx2 - 6,
      y: floorY - 3.5,
      width: 12,
      height: 3.5,
      rx: 1.2,
      fill: STEEL_DARK,
    }),
    createElement('rect', {
      x,
      y,
      width,
      height: 6.5,
      rx: 2.8,
      fill: padGrad,
      stroke: STEEL_LIGHT,
      strokeWidth: 1.1,
    }),
  );
}

export function Pulley({
  cx,
  cy,
  r = 4.2,
  equipGrad,
}: {
  cx: number;
  cy: number;
  r?: number;
  equipGrad: string;
}) {
  return createElement(
    'g',
    null,
    createElement('circle', {
      cx,
      cy,
      r,
      fill: equipGrad,
      stroke: SEAM,
      strokeWidth: 1.2,
    }),
    createElement('circle', {
      cx,
      cy,
      r: r * 0.36,
      fill: '#0C0C10',
    }),
  );
}

export function RollerPad({
  cx,
  cy,
  r = 5.2,
  padGrad,
}: {
  cx: number;
  cy: number;
  r?: number;
  padGrad: string;
}) {
  return createElement(
    'g',
    null,
    createElement('circle', {
      cx,
      cy,
      r,
      fill: padGrad,
      stroke: STEEL_LIGHT,
      strokeWidth: 1.2,
    }),
    createElement('circle', {
      cx,
      cy,
      r: r * 0.3,
      fill: '#0C0C10',
    }),
  );
}
