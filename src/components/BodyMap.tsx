import { useId, type KeyboardEvent } from 'react';
import {
  MUSCLE_STATUS_COLORS,
  MUSCLE_STATUS_LABELS_RU,
  type MuscleAnalysis,
  type MuscleGroup,
  type MuscleReadinessStatus,
} from '../../shared/types';
import {
  BACK_MUSCLE_ZONES,
  BACK_SILHOUETTE_PATHS,
  BODY_MAP_VIEWBOX,
  FRONT_MUSCLE_ZONES,
  FRONT_SILHOUETTE_PATHS,
  type MuscleZoneDefinition,
  type SilhouettePaths,
} from './bodyMapPaths';

export interface BodyMapProps {
  muscles: Record<MuscleGroup, MuscleAnalysis>;
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

const SILHOUETTE_STROKE = '#2C2C36';
const UNSELECTED_SEAM = '#0C0C10';
const SELECTED_STROKE = '#F4F4F5';
const FIBER_DARK = 'rgba(0, 0, 0, 0.28)';
const FIBER_LIGHT = 'rgba(255, 255, 255, 0.12)';

const LEGEND_ORDER: MuscleReadinessStatus[] = [
  'overloaded',
  'recovering',
  'ready',
  'fresh',
];

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9-]/g, '');
}

function pluralSetsRu(count: number): string {
  const abs = Math.abs(Math.floor(count));
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return 'подход';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'подхода';
  return 'подходов';
}

function buildMuscleAriaLabel(analysis: MuscleAnalysis): string {
  const sets = analysis.stats7d.workingSets;
  return `${analysis.labelRu} — ${analysis.statusLabelRu}, ${sets} раб. ${pluralSetsRu(sets)}`;
}

interface BodyDefsProps {
  prefix: string;
}

function BodySvgDefs({ prefix }: BodyDefsProps) {
  return (
    <defs>
      <radialGradient id={`${prefix}-aura`} cx="50%" cy="46%" r="54%">
        <stop offset="0%" stopColor="rgba(255, 255, 255, 0.045)" />
        <stop offset="55%" stopColor="rgba(255, 255, 255, 0.015)" />
        <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
      </radialGradient>

      <linearGradient id={`${prefix}-base`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#262630" />
        <stop offset="52%" stopColor="#18181E" />
        <stop offset="100%" stopColor="#111116" />
      </linearGradient>

      <linearGradient id={`${prefix}-overloaded`} x1="20%" y1="0%" x2="80%" y2="100%">
        <stop offset="0%" stopColor="#F87171" />
        <stop offset="48%" stopColor="#EF4444" />
        <stop offset="100%" stopColor="#991B1B" />
      </linearGradient>

      <linearGradient id={`${prefix}-recovering`} x1="20%" y1="0%" x2="80%" y2="100%">
        <stop offset="0%" stopColor="#FCD34D" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>

      <linearGradient id={`${prefix}-ready`} x1="20%" y1="0%" x2="80%" y2="100%">
        <stop offset="0%" stopColor="#F4F4F5" />
        <stop offset="52%" stopColor="#D4D4D8" />
        <stop offset="100%" stopColor="#A1A1AA" />
      </linearGradient>

      <linearGradient id={`${prefix}-fresh`} x1="20%" y1="0%" x2="80%" y2="100%">
        <stop offset="0%" stopColor="#52525B" />
        <stop offset="52%" stopColor="#3F3F46" />
        <stop offset="100%" stopColor="#27272A" />
      </linearGradient>
    </defs>
  );
}

interface SilhouetteLayerProps {
  paths: SilhouettePaths;
  prefix: string;
}

function SilhouetteLayer({ paths, prefix }: SilhouetteLayerProps) {
  const baseFill = `url(#${prefix}-base)`;

  return (
    <g
      fill={baseFill}
      stroke={SILHOUETTE_STROKE}
      strokeWidth="0.85"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {/* Subtle ambient backlight sheen behind figure */}
      <ellipse
        cx="70"
        cy="142"
        rx="58"
        ry="126"
        fill={`url(#${prefix}-aura)`}
        stroke="none"
        pointerEvents="none"
      />

      {/* Limbs behind core torso transitions */}
      {paths.ears.map((d, i) => (
        <path key={`ear-${i}`} d={d} />
      ))}
      {paths.hands.map((d, i) => (
        <path key={`hand-${i}`} d={d} />
      ))}
      {paths.arms.map((d, i) => (
        <path key={`arm-${i}`} d={d} />
      ))}
      {paths.feet.map((d, i) => (
        <path key={`foot-${i}`} d={d} />
      ))}
      {paths.legs.map((d, i) => (
        <path key={`leg-${i}`} d={d} />
      ))}

      {/* Core silhouette */}
      <path d={paths.neck} />
      <path d={paths.head} />
      <path d={paths.torso} />

      {/* Subtle anatomical landmark lines */}
      <g
        fill="none"
        stroke="rgba(255, 255, 255, 0.08)"
        strokeWidth="0.65"
        strokeLinecap="round"
        pointerEvents="none"
      >
        {paths.details.map((d, i) => (
          <path key={`detail-${i}`} d={d} />
        ))}
      </g>
    </g>
  );
}

interface MuscleZoneProps {
  zone: MuscleZoneDefinition;
  analysis: MuscleAnalysis;
  selected: boolean;
  gradientId: string;
  onSelect: (muscle: MuscleGroup) => void;
}

function MuscleZone({
  zone,
  analysis,
  selected,
  gradientId,
  onSelect,
}: MuscleZoneProps) {
  const handleKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(zone.muscle);
    }
  };

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={buildMuscleAriaLabel(analysis)}
      aria-pressed={selected}
      onClick={() => onSelect(zone.muscle)}
      onKeyDown={handleKeyDown}
      className="cursor-pointer transition-opacity hover:opacity-90 focus:outline-none focus-visible:opacity-95"
      style={{ touchAction: 'manipulation' }}
    >
      {/* Sculpted muscle bellies with 3D matte shading */}
      <g
        fill={`url(#${gradientId})`}
        stroke={selected ? SELECTED_STROKE : UNSELECTED_SEAM}
        strokeWidth={selected ? 1.55 : 0.9}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {zone.paths.map((d, i) => (
          <path key={`m-${i}`} d={d} />
        ))}
      </g>

      {/* Dark anatomical fiber seam + subtle light ridge highlight */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
        {zone.fibers.map((d, i) => (
          <path key={`fd-${i}`} d={d} stroke={FIBER_DARK} strokeWidth="0.95" />
        ))}
        {zone.fibers.map((d, i) => (
          <path
            key={`fl-${i}`}
            d={d}
            stroke={FIBER_LIGHT}
            strokeWidth="0.45"
            transform="translate(0.35 -0.35)"
          />
        ))}
      </g>
    </g>
  );
}

interface FigurePanelProps {
  label: string;
  ariaLabel: string;
  silhouette: SilhouettePaths;
  zones: MuscleZoneDefinition[];
  muscles: Record<MuscleGroup, MuscleAnalysis>;
  selectedMuscle: MuscleGroup | null;
  prefix: string;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

function FigurePanel({
  label,
  ariaLabel,
  silhouette,
  zones,
  muscles,
  selectedMuscle,
  prefix,
  onSelectMuscle,
}: FigurePanelProps) {
  const orderedZones = selectedMuscle
    ? [
        ...zones.filter((zone) => zone.muscle !== selectedMuscle),
        ...zones.filter((zone) => zone.muscle === selectedMuscle),
      ]
    : zones;

  return (
    <div className="flex flex-col items-center">
      <span className="text-xs font-medium text-[#A1A1AA] mb-1.5">{label}</span>
      <svg
        viewBox={BODY_MAP_VIEWBOX}
        role="group"
        aria-label={ariaLabel}
        className="w-full max-w-[162px] h-auto select-none"
      >
        <BodySvgDefs prefix={prefix} />
        <SilhouetteLayer paths={silhouette} prefix={prefix} />

        {orderedZones.map((zone) => {
          const analysis = muscles[zone.muscle];
          return (
            <MuscleZone
              key={zone.muscle}
              zone={zone}
              analysis={analysis}
              selected={selectedMuscle === zone.muscle}
              gradientId={`${prefix}-${analysis.status}`}
              onSelect={onSelectMuscle}
            />
          );
        })}
      </svg>
    </div>
  );
}

export function BodyMap({
  muscles,
  selectedMuscle = null,
  onSelectMuscle,
}: BodyMapProps) {
  const reactId = sanitizeId(useId());
  const frontPrefix = `bm-${reactId}-f`;
  const backPrefix = `bm-${reactId}-b`;

  return (
    <div className="card-elevated rounded-2xl p-3.5 w-full">
      <div className="grid grid-cols-2 gap-2.5">
        <FigurePanel
          label="Спереди"
          ariaLabel="Анатомическая карта тела спереди"
          silhouette={FRONT_SILHOUETTE_PATHS}
          zones={FRONT_MUSCLE_ZONES}
          muscles={muscles}
          selectedMuscle={selectedMuscle}
          prefix={frontPrefix}
          onSelectMuscle={onSelectMuscle}
        />

        <FigurePanel
          label="Сзади"
          ariaLabel="Анатомическая карта тела сзади"
          silhouette={BACK_SILHOUETTE_PATHS}
          zones={BACK_MUSCLE_ZONES}
          muscles={muscles}
          selectedMuscle={selectedMuscle}
          prefix={backPrefix}
          onSelectMuscle={onSelectMuscle}
        />
      </div>

      {/* Legend */}
      <div className="mt-3 pt-2.5 border-t border-[#26262E] flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
        {LEGEND_ORDER.map((status) => (
          <div key={status} className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: MUSCLE_STATUS_COLORS[status] }}
              aria-hidden="true"
            />
            <span className="text-[11px] leading-tight text-[#A1A1AA]">
              {MUSCLE_STATUS_LABELS_RU[status]}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
