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
  BODY_MAP_IMAGE_HEIGHT,
  BODY_MAP_IMAGE_WIDTH,
  BODY_MAP_VIEWBOX,
  FRONT_MUSCLE_ZONES,
  type MuscleZoneDefinition,
} from './bodyMapPaths';

export interface BodyMapProps {
  muscles: Record<MuscleGroup, MuscleAnalysis>;
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

const LEGEND_ORDER: MuscleReadinessStatus[] = [
  'overloaded',
  'recovering',
  'ready',
  'fresh',
];

const STATUS_TINT: Record<
  MuscleReadinessStatus,
  { color: string; colorOpacity: number; screenOpacity: number }
> = {
  overloaded: { color: '#EF4444', colorOpacity: 0.8, screenOpacity: 0.24 },
  recovering: { color: '#F59E0B', colorOpacity: 0.72, screenOpacity: 0.18 },
  ready: { color: '#4ADE80', colorOpacity: 0.48, screenOpacity: 0.12 },
  fresh: { color: 'transparent', colorOpacity: 0, screenOpacity: 0 },
};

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

interface AllZonesProps {
  zones: MuscleZoneDefinition[];
  muscles: Record<MuscleGroup, MuscleAnalysis>;
  selectedMuscle: MuscleGroup | null;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

function InteractiveHitboxes({
  zones,
  muscles,
  selectedMuscle,
  onSelectMuscle,
}: AllZonesProps) {
  return (
    <>
      {zones.map((zone, idx) => {
        const analysis = muscles[zone.muscle];
        const selected = selectedMuscle === zone.muscle;
        const handleKeyDown = (event: KeyboardEvent<SVGGElement>) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onSelectMuscle(zone.muscle);
          }
        };

        return (
          <g
            key={`hit-${zone.muscle}-${idx}`}
            role="button"
            tabIndex={0}
            aria-label={buildMuscleAriaLabel(analysis)}
            aria-pressed={selected}
            onClick={() => onSelectMuscle(zone.muscle)}
            onKeyDown={handleKeyDown}
            className="cursor-pointer focus:outline-none"
            style={{ touchAction: 'manipulation' }}
          >
            {zone.paths.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="rgba(0,0,0,0)"
                stroke={selected ? '#F4F4F5' : 'none'}
                strokeOpacity={selected ? 0.78 : 0}
                strokeWidth={selected ? 6 : 0}
                strokeLinejoin="round"
              />
            ))}
          </g>
        );
      })}
    </>
  );
}

export function BodyMap({
  muscles,
  selectedMuscle = null,
  onSelectMuscle,
}: BodyMapProps) {
  const reactId = sanitizeId(useId());
  const blurFilterId = `bm-soft-${reactId}`;

  const allZones = [...FRONT_MUSCLE_ZONES, ...BACK_MUSCLE_ZONES];
  const activeZones = allZones.filter(
    (zone) => muscles[zone.muscle].status !== 'fresh',
  );

  return (
    <div className="bg-[#15151A] border border-[#26262F] rounded-2xl p-3.5 w-full shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_4px_16px_rgba(0,0,0,0.32)]">
      <div className="grid grid-cols-2 text-center text-[11px] font-medium text-[#71717A] mb-1">
        <span>Спереди</span>
        <span>Сзади</span>
      </div>

      <div
        className="relative w-full overflow-hidden rounded-xl bg-[#15161A]"
        style={{ aspectRatio: `${BODY_MAP_IMAGE_WIDTH} / ${BODY_MAP_IMAGE_HEIGHT}` }}
      >
        <img
          src="/body-map-base.png"
          alt="Анатомическая карта тела спереди и сзади"
          className="block h-full w-full object-contain select-none pointer-events-none"
          draggable={false}
        />

        <svg
          viewBox={BODY_MAP_VIEWBOX}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full select-none"
          role="group"
          aria-label="Интерактивная карта мышц"
        >
          <defs>
            <filter
              id={blurFilterId}
              x="-12%"
              y="-12%"
              width="124%"
              height="124%"
            >
              <feGaussianBlur stdDeviation="16" />
            </filter>
          </defs>

          {/* Цветовое тонирование 3D-мышц с сохранением рельефа волокон */}
          <g
            style={{ mixBlendMode: 'color' }}
            filter={`url(#${blurFilterId})`}
            pointerEvents="none"
          >
            {activeZones.map((zone, idx) => {
              const tint = STATUS_TINT[muscles[zone.muscle].status];
              return (
                <g
                  key={`c-${zone.muscle}-${idx}`}
                  fill={tint.color}
                  fillOpacity={tint.colorOpacity}
                >
                  {zone.paths.map((d, pIdx) => (
                    <path key={pIdx} d={d} />
                  ))}
                </g>
              );
            })}
          </g>

          {/* Лёгкий световой акцент для выразительности на тёмном фоне */}
          <g
            style={{ mixBlendMode: 'screen' }}
            filter={`url(#${blurFilterId})`}
            pointerEvents="none"
          >
            {activeZones.map((zone, idx) => {
              const tint = STATUS_TINT[muscles[zone.muscle].status];
              return (
                <g
                  key={`s-${zone.muscle}-${idx}`}
                  fill={tint.color}
                  fillOpacity={tint.screenOpacity}
                >
                  {zone.paths.map((d, pIdx) => (
                    <path key={pIdx} d={d} />
                  ))}
                </g>
              );
            })}
          </g>

          {/* Кликабельные зоны спереди и сзади */}
          <InteractiveHitboxes
            zones={allZones}
            muscles={muscles}
            selectedMuscle={selectedMuscle}
            onSelectMuscle={onSelectMuscle}
          />
        </svg>
      </div>

      {/* Легенда из 4 состояний */}
      <div className="mt-2.5 pt-2.5 border-t border-[#26262F] flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
        {LEGEND_ORDER.map((status) => (
          <div key={status} className="flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full shrink-0"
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
