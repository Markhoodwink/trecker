import { useId } from 'react';
import type { MuscleGroup } from '../../shared/types';
import {
  BACK_MUSCLE_ZONES,
  BACK_SILHOUETTE_CLIP_PATH,
  BODY_MAP_IMAGE_HEIGHT,
  BODY_MAP_IMAGE_WIDTH,
  FRONT_MUSCLE_ZONES,
  FRONT_SILHOUETTE_CLIP_PATH,
} from './bodyMapPaths';

export interface TemplateMusclePreviewProps {
  primaryMuscles: MuscleGroup[];
  secondaryMuscles?: MuscleGroup[];
  className?: string;
}

type CropPreset = 'front-upper' | 'back-upper' | 'front-legs' | 'back-legs' | 'front-full';

const CROP_VIEWBOX: Record<CropPreset, string> = {
  'front-upper': '280 230 674 745',
  'back-upper': '1349 230 674 745',
  'front-legs': '345 785 544 601',
  'back-legs': '1414 760 544 601',
  'front-full': '217 150 800 884',
};

const UPPER_MUSCLES = new Set<MuscleGroup>([
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
]);

const LOWER_MUSCLES = new Set<MuscleGroup>([
  'quads',
  'hamstrings',
  'glutes',
]);

function resolveCropPreset(primaryMuscles: MuscleGroup[]): CropPreset {
  const hasUpper = primaryMuscles.some((m) => UPPER_MUSCLES.has(m));
  const hasLower = primaryMuscles.some((m) => LOWER_MUSCLES.has(m));

  if (hasUpper && hasLower) {
    return 'front-full';
  }

  if (hasLower && !hasUpper) {
    const backLegs = primaryMuscles.filter(
      (m) => m === 'hamstrings' || m === 'glutes',
    ).length;
    const frontLegs = primaryMuscles.filter((m) => m === 'quads').length;
    return backLegs > frontLegs ? 'back-legs' : 'front-legs';
  }

  const backUpper = primaryMuscles.filter(
    (m) => m === 'back' || m === 'triceps',
  ).length;
  const frontUpper = primaryMuscles.filter(
    (m) => m === 'chest' || m === 'biceps',
  ).length;

  return backUpper > frontUpper ? 'back-upper' : 'front-upper';
}

export function TemplateMusclePreview({
  primaryMuscles,
  secondaryMuscles = [],
  className = '',
}: TemplateMusclePreviewProps) {
  const preset = resolveCropPreset(primaryMuscles);
  const viewBox = CROP_VIEWBOX[preset];
  const isBack = preset.startsWith('back');
  const zones = isBack ? BACK_MUSCLE_ZONES : FRONT_MUSCLE_ZONES;
  const clipPathD = isBack
    ? BACK_SILHOUETTE_CLIP_PATH
    : FRONT_SILHOUETTE_CLIP_PATH;
  const clipId = `template-muscle-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const primarySet = new Set<MuscleGroup>(primaryMuscles);
  const secondarySet = new Set<MuscleGroup>(secondaryMuscles);
  const highlighted = zones.filter(
    (zone) => primarySet.has(zone.muscle) || secondarySet.has(zone.muscle),
  );

  return (
    <div
      className={`w-[76px] h-[84px] rounded-xl bg-[#15151A] border border-[#26262F] shrink-0 overflow-hidden ${className}`.trim()}
      style={{ contain: 'layout paint' }}
      aria-hidden="true"
    >
      <svg
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full select-none block"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={clipPathD} />
          </clipPath>
        </defs>

        <image
          href="/body-map-base.png"
          x="0"
          y="0"
          width={BODY_MAP_IMAGE_WIDTH}
          height={BODY_MAP_IMAGE_HEIGHT}
        />

        {/* Насыщенная двухслойная заливка целевых мышц без SVG-размытия */}
        <g
          clipPath={`url(#${clipId})`}
          data-blend-layer="multiply"
          style={{ mixBlendMode: 'multiply' }}
          pointerEvents="none"
        >
          {highlighted.map((zone) => {
            const isPrimary = primarySet.has(zone.muscle);
            return (
              <g
                key={`m-${zone.muscle}`}
                fill={isPrimary ? '#DC2626' : '#D97706'}
                fillOpacity={isPrimary ? 0.86 : 0.85}
              >
                {zone.paths.map((d, idx) => (
                  <path key={idx} d={d} />
                ))}
              </g>
            );
          })}
        </g>

        <g
          clipPath={`url(#${clipId})`}
          data-blend-layer="boost"
          style={{ mixBlendMode: 'normal' }}
          pointerEvents="none"
        >
          {highlighted.map((zone) => {
            const isPrimary = primarySet.has(zone.muscle);
            return (
              <g
                key={`b-${zone.muscle}`}
                fill={isPrimary ? '#EF4444' : '#F59E0B'}
                fillOpacity={isPrimary ? 0.32 : 0.28}
                stroke={isPrimary ? '#EF4444' : '#F59E0B'}
                strokeOpacity={isPrimary ? 0.5 : 0.45}
                strokeWidth={3.5}
                strokeLinejoin="round"
              >
                {zone.paths.map((d, idx) => (
                  <path key={idx} d={d} />
                ))}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
