import { useId } from 'react';
import type { MuscleGroup } from '../../shared/types';
import {
  BACK_MUSCLE_ZONES,
  BACK_SILHOUETTE_PATHS,
  BODY_MAP_VIEWBOX,
  FRONT_MUSCLE_ZONES,
  FRONT_SILHOUETTE_PATHS,
} from './bodyMapPaths';

export interface TemplateMusclePreviewProps {
  primaryMuscles: MuscleGroup[];
  secondaryMuscles?: MuscleGroup[];
  className?: string;
}

const BACK_DOMINANT_MUSCLES = new Set<MuscleGroup>([
  'back',
  'hamstrings',
  'glutes',
  'triceps',
]);

const FRONT_DOMINANT_MUSCLES = new Set<MuscleGroup>([
  'chest',
  'abs',
  'quads',
  'biceps',
]);

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9-]/g, '');
}

function resolveView(primaryMuscles: MuscleGroup[]): 'front' | 'back' {
  let backCount = 0;
  let frontCount = 0;

  for (const muscle of primaryMuscles) {
    if (BACK_DOMINANT_MUSCLES.has(muscle)) {
      backCount += 1;
    } else if (FRONT_DOMINANT_MUSCLES.has(muscle)) {
      frontCount += 1;
    }
  }

  return backCount > frontCount ? 'back' : 'front';
}

export function TemplateMusclePreview({
  primaryMuscles,
  secondaryMuscles = [],
  className = '',
}: TemplateMusclePreviewProps) {
  const reactId = sanitizeId(useId());
  const prefix = `tmp-${reactId}`;

  const view = resolveView(primaryMuscles);
  const silhouette = view === 'back' ? BACK_SILHOUETTE_PATHS : FRONT_SILHOUETTE_PATHS;
  const zones = view === 'back' ? BACK_MUSCLE_ZONES : FRONT_MUSCLE_ZONES;

  const primarySet = new Set<MuscleGroup>(primaryMuscles);
  const secondarySet = new Set<MuscleGroup>(secondaryMuscles);

  return (
    <div
      className={`w-[72px] h-[84px] rounded-xl bg-[#0C0C10] border border-[#26262E] shrink-0 overflow-hidden flex items-center justify-center p-1 ${className}`.trim()}
      aria-hidden="true"
    >
      <svg
        viewBox={BODY_MAP_VIEWBOX}
        className="w-full h-full select-none"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id={`${prefix}-base`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#262630" />
            <stop offset="55%" stopColor="#18181E" />
            <stop offset="100%" stopColor="#111116" />
          </linearGradient>

          <linearGradient id={`${prefix}-primary`} x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#F87171" />
            <stop offset="50%" stopColor="#EF4444" />
            <stop offset="100%" stopColor="#991B1B" />
          </linearGradient>

          <linearGradient id={`${prefix}-secondary`} x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#FCD34D" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>

        {/* Base silhouette */}
        <g
          fill={`url(#${prefix}-base)`}
          stroke="#2A2A34"
          strokeWidth="0.9"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {silhouette.ears.map((d, i) => (
            <path key={`ear-${i}`} d={d} />
          ))}
          {silhouette.hands.map((d, i) => (
            <path key={`hand-${i}`} d={d} />
          ))}
          {silhouette.arms.map((d, i) => (
            <path key={`arm-${i}`} d={d} />
          ))}
          {silhouette.feet.map((d, i) => (
            <path key={`foot-${i}`} d={d} />
          ))}
          {silhouette.legs.map((d, i) => (
            <path key={`leg-${i}`} d={d} />
          ))}
          <path d={silhouette.neck} />
          <path d={silhouette.head} />
          <path d={silhouette.torso} />
        </g>

        {/* Highlighted muscle zones */}
        {zones.map((zone) => {
          const isPrimary = primarySet.has(zone.muscle);
          const isSecondary = !isPrimary && secondarySet.has(zone.muscle);
          const fill = isPrimary
            ? `url(#${prefix}-primary)`
            : isSecondary
              ? `url(#${prefix}-secondary)`
              : '#2A2A34';

          return (
            <g
              key={zone.muscle}
              fill={fill}
              stroke="#0C0C10"
              strokeWidth="0.9"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              {zone.paths.map((d, i) => (
                <path key={`z-${i}`} d={d} />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
