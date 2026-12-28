import { useId, useState, type KeyboardEvent } from 'react';
import { MousePointerClick } from 'lucide-react';
import {
  MUSCLE_STATUS_COLORS,
  MUSCLE_STATUS_LABELS_RU,
  type MuscleAnalysis,
  type MuscleGroup,
  type MuscleReadinessStatus,
} from '../../shared/types';
import {
  BACK_MUSCLE_ZONES,
  BACK_SILHOUETTE_CLIP_PATH,
  BODY_MAP_IMAGE_HEIGHT,
  BODY_MAP_IMAGE_WIDTH,
  BODY_MAP_VIEWBOX,
  FRONT_MUSCLE_ZONES,
  FRONT_SILHOUETTE_CLIP_PATH,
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
  overloaded: { color: '#EF4444', colorOpacity: 0.72, screenOpacity: 0.18 },
  recovering: { color: '#F59E0B', colorOpacity: 0.64, screenOpacity: 0.14 },
  ready: { color: '#4ADE80', colorOpacity: 0.44, screenOpacity: 0.1 },
  fresh: { color: 'transparent', colorOpacity: 0, screenOpacity: 0 },
};

const HOTSPOT_MARKERS: Array<{ muscle: MuscleGroup; x: number; y: number }> = [
  // Спереди
  { muscle: 'shoulders', x: 426, y: 444 },
  { muscle: 'chest', x: 542, y: 466 },
  { muscle: 'biceps', x: 398, y: 580 },
  { muscle: 'forearms', x: 344, y: 760 },
  { muscle: 'abs', x: 617, y: 680 },
  { muscle: 'quads', x: 524, y: 996 },
  { muscle: 'calves', x: 516, y: 1380 },
  // Сзади
  { muscle: 'shoulders', x: 1492, y: 444 },
  { muscle: 'back', x: 1687, y: 540 },
  { muscle: 'triceps', x: 1466, y: 580 },
  { muscle: 'forearms', x: 1412, y: 760 },
  { muscle: 'glutes', x: 1608, y: 870 },
  { muscle: 'hamstrings', x: 1592, y: 1080 },
  { muscle: 'calves', x: 1580, y: 1380 },
];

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

interface InteractiveHitboxesProps {
  zones: MuscleZoneDefinition[];
  muscles: Record<MuscleGroup, MuscleAnalysis>;
  selectedMuscle: MuscleGroup | null;
  hoveredMuscle: MuscleGroup | null;
  pressedMuscle: MuscleGroup | null;
  onHoverMuscle: (muscle: MuscleGroup | null) => void;
  onPressMuscle: (muscle: MuscleGroup | null) => void;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

function InteractiveHitboxes({
  zones,
  muscles,
  selectedMuscle,
  hoveredMuscle,
  pressedMuscle,
  onHoverMuscle,
  onPressMuscle,
  onSelectMuscle,
}: InteractiveHitboxesProps) {
  return (
    <>
      {zones.map((zone, idx) => {
        const analysis = muscles[zone.muscle];
        const selected = selectedMuscle === zone.muscle;
        const hovered = hoveredMuscle === zone.muscle;
        const pressed = pressedMuscle === zone.muscle;

        const handleKeyDown = (event: KeyboardEvent<SVGGElement>) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onSelectMuscle(zone.muscle);
          }
        };

        const strokeColor = selected
          ? 'rgba(244,244,245,0.82)'
          : hovered || pressed
            ? 'rgba(255,255,255,0.65)'
            : 'none';
        const strokeWidth = selected || hovered || pressed ? 6 : 0;
        const fillOpacity = pressed ? 0.18 : hovered ? 0.09 : 0;

        return (
          <g
            key={`hit-${zone.muscle}-${idx}`}
            role="button"
            tabIndex={0}
            aria-label={buildMuscleAriaLabel(analysis)}
            aria-pressed={selected}
            onClick={() => onSelectMuscle(zone.muscle)}
            onKeyDown={handleKeyDown}
            onMouseEnter={() => onHoverMuscle(zone.muscle)}
            onMouseLeave={() => onHoverMuscle(null)}
            onPointerDown={() => onPressMuscle(zone.muscle)}
            onPointerUp={() => onPressMuscle(null)}
            onPointerCancel={() => onPressMuscle(null)}
            onPointerLeave={() => onPressMuscle(null)}
            onFocus={() => onHoverMuscle(zone.muscle)}
            onBlur={() => onHoverMuscle(null)}
            className="cursor-pointer focus:outline-none"
            style={{ touchAction: 'pan-y' }}
          >
            {zone.paths.map((d, pIdx) => (
              <path
                key={pIdx}
                d={d}
                fill={fillOpacity > 0 ? '#FFFFFF' : 'rgba(0,0,0,0)'}
                fillOpacity={fillOpacity}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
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
  const [hoveredMuscle, setHoveredMuscle] = useState<MuscleGroup | null>(null);
  const [pressedMuscle, setPressedMuscle] = useState<MuscleGroup | null>(null);
  const clipId = `body-map-silhouette-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const allZones = [...FRONT_MUSCLE_ZONES, ...BACK_MUSCLE_ZONES];
  const activeZones = allZones.filter(
    (zone) => muscles[zone.muscle].status !== 'fresh',
  );
  const spotlightMuscle = hoveredMuscle ?? selectedMuscle;
  const spotlightAnalysis = spotlightMuscle ? muscles[spotlightMuscle] : null;

  return (
    <div className="bg-[#15151A] border border-[#26262F] rounded-2xl p-3.5 w-full shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_4px_16px_rgba(0,0,0,0.32)]">
      <div className="flex items-center justify-center mb-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2A34] bg-[#1B1B22] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA]">
          <MousePointerClick size={12} strokeWidth={1.85} className="text-[#EF4444] shrink-0" aria-hidden="true" />
          Нажми на мышцу для разбора
        </span>
      </div>

      <div className="grid grid-cols-2 text-center text-[11px] font-medium text-[#71717A] mb-1">
        <span>Спереди</span>
        <span>Сзади</span>
      </div>

      <div
        className="relative w-full overflow-hidden rounded-xl bg-[#15161A]"
        style={{
          aspectRatio: `${BODY_MAP_IMAGE_WIDTH} / ${BODY_MAP_IMAGE_HEIGHT}`,
          contain: 'layout paint',
        }}
      >
        <img
          src="/body-map-base.png"
          alt="Анатомическая карта тела спереди и сзади"
          className="block h-full w-full object-contain select-none pointer-events-none"
          draggable={false}
        />

        <svg
          viewBox={BODY_MAP_VIEWBOX}
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-0 h-full w-full select-none"
          style={{ touchAction: 'pan-y' }}
          role="group"
          aria-label="Интерактивная карта мышц"
        >
          <defs>
            <clipPath id={clipId}>
              <path d={FRONT_SILHOUETTE_CLIP_PATH} />
              <path d={BACK_SILHOUETTE_CLIP_PATH} />
            </clipPath>
          </defs>

          {/* Цветовое тонирование 3D-мышц без SVG-размытия для 60–120 FPS на телефоне */}
          <g
            clipPath={`url(#${clipId})`}
            style={{ mixBlendMode: 'color' }}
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

          <g
            clipPath={`url(#${clipId})`}
            style={{ mixBlendMode: 'screen' }}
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
          <g clipPath={`url(#${clipId})`}>
            <InteractiveHitboxes
              zones={allZones}
              muscles={muscles}
              selectedMuscle={selectedMuscle}
              hoveredMuscle={hoveredMuscle}
              pressedMuscle={pressedMuscle}
              onHoverMuscle={setHoveredMuscle}
              onPressMuscle={setPressedMuscle}
              onSelectMuscle={onSelectMuscle}
            />
          </g>

          {/* Аккуратные маркеры интерактивных зон */}
          <g pointerEvents="none" aria-hidden="true">
            {HOTSPOT_MARKERS.map((marker, idx) => {
              const status = muscles[marker.muscle].status;
              const isHighlighted =
                spotlightMuscle === marker.muscle || pressedMuscle === marker.muscle;
              const dotColor =
                status === 'fresh' ? '#D4D4D8' : MUSCLE_STATUS_COLORS[status];

              return (
                <g key={`dot-${marker.muscle}-${idx}`}>
                  <circle
                    cx={marker.x}
                    cy={marker.y}
                    r={isHighlighted ? 34 : 26}
                    fill="#09090B"
                    fillOpacity={isHighlighted ? 0.85 : 0.62}
                    stroke={isHighlighted ? '#F4F4F5' : dotColor}
                    strokeOpacity={isHighlighted ? 0.95 : 0.72}
                    strokeWidth={isHighlighted ? 5 : 4}
                  />
                  <circle
                    cx={marker.x}
                    cy={marker.y}
                    r={isHighlighted ? 14 : 11}
                    fill={dotColor}
                    fillOpacity={status === 'fresh' ? 0.85 : 1}
                  />
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Статусная строка интерактивного выбора */}
      <div className="mt-2.5 flex justify-center">
        <div className="inline-flex min-h-[28px] max-w-full items-center gap-1.5 rounded-full border border-[#26262F] bg-[#1B1B22] px-3 py-1 text-[11px] leading-tight text-[#D4D4D8]">
          {spotlightAnalysis ? (
            <>
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: spotlightAnalysis.color }}
                aria-hidden="true"
              />
              <span className="truncate">
                {spotlightAnalysis.labelRu} · {spotlightAnalysis.statusLabelRu} — нажми для деталей
              </span>
            </>
          ) : (
            <span className="truncate text-[#A1A1AA]">
              Выбери зону на фигуре, чтобы посмотреть объём и восстановление
            </span>
          )}
        </div>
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
