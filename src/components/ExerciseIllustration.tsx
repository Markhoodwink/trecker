import { useId, useState } from 'react';
import {
  EXERCISE_POSE_LABELS_RU,
  normalizeExercisePose,
  type CanonicalExercisePose,
  type ExercisePose,
  type MuscleGroup,
} from '../../shared/types';
import { resolveExerciseImageAsset } from '../data/exerciseImages';
import { ARMS_CORE_POSE_RENDERERS } from './illustrations/armsCorePoses';
import { LEG_POSE_RENDERERS } from './illustrations/legPoses';
import { PULL_POSE_RENDERERS } from './illustrations/pullPoses';
import { PUSH_POSE_RENDERERS } from './illustrations/pushPoses';
import {
  IllustrationDefs,
  createPosePalette,
  type PoseRenderer,
} from './illustrations/types';

export interface ExerciseIllustrationProps {
  pose: ExercisePose;
  primaryMuscles?: MuscleGroup[];
  secondaryMuscles?: MuscleGroup[];
  exerciseId?: string;
  imageUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ExerciseIllustrationProps['size']>, string> = {
  sm: 'w-12 h-12',
  md: 'w-16 h-16',
  lg: 'w-[76px] h-[76px]',
  xl: 'w-28 h-28',
};

const ALL_POSE_RENDERERS: Record<CanonicalExercisePose, PoseRenderer> = {
  ...LEG_POSE_RENDERERS,
  ...PUSH_POSE_RENDERERS,
  ...PULL_POSE_RENDERERS,
  ...ARMS_CORE_POSE_RENDERERS,
};

export function ExerciseIllustration({
  pose,
  primaryMuscles,
  secondaryMuscles,
  exerciseId,
  imageUrl,
  size = 'md',
  className = '',
}: ExerciseIllustrationProps) {
  const rawId = useId();
  const uid = `tr-ill-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const canonicalPose = normalizeExercisePose(pose);
  const label = EXERCISE_POSE_LABELS_RU[pose] ?? EXERCISE_POSE_LABELS_RU[canonicalPose];
  const asset = resolveExerciseImageAsset(exerciseId, imageUrl, pose);
  const sizeClass = SIZE_CLASSES[size];

  if (asset && asset.url !== failedUrl) {
    if (asset.surfaceTone === 'light') {
      return (
        <div
          className={`${sizeClass} shrink-0 select-none overflow-hidden rounded-xl bg-[#E4E6EB] p-1 ring-1 ring-white/15 shadow-inner ${className}`}
        >
          <img
            src={asset.url}
            alt={label}
            loading="lazy"
            decoding="async"
            onError={() => setFailedUrl(asset.url)}
            className="h-full w-full object-contain brightness-[0.93] contrast-[1.05]"
          />
        </div>
      );
    }

    return (
      <div
        className={`${sizeClass} shrink-0 select-none overflow-hidden rounded-xl bg-[#18181D] ring-1 ring-white/[0.06] ${className}`}
      >
        <img
          src={asset.url}
          alt={label}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(asset.url)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const palette = createPosePalette(uid, primaryMuscles, secondaryMuscles);

  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={label}
      className={`${sizeClass} shrink-0 select-none ${className}`}
    >
      <IllustrationDefs uid={uid} />
      <rect
        x="1"
        y="1"
        width="118"
        height="118"
        rx="18"
        fill={`url(#${uid}-tile-bg)`}
        stroke="#26262E"
        strokeWidth="2"
      />
      {ALL_POSE_RENDERERS[canonicalPose](palette)}
    </svg>
  );
}
