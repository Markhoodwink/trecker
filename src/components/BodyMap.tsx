import type { KeyboardEvent, ReactNode } from 'react';
import {
  MUSCLE_STATUS_COLORS,
  MUSCLE_STATUS_LABELS_RU,
  type MuscleAnalysis,
  type MuscleGroup,
  type MuscleReadinessStatus,
} from '../../shared/types';

export interface BodyMapProps {
  muscles: Record<MuscleGroup, MuscleAnalysis>;
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

const BASE_FILL = '#1D1D22';
const BASE_STROKE = '#2E2E36';
const UNSELECTED_SEAM = '#0C0C0F';
const SELECTED_STROKE = '#F4F4F5';

const LEGEND_ORDER: MuscleReadinessStatus[] = [
  'overloaded',
  'recovering',
  'ready',
  'fresh',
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

interface MuscleZoneProps {
  muscle: MuscleGroup;
  analysis: MuscleAnalysis;
  selected: boolean;
  onSelect: (muscle: MuscleGroup) => void;
  children: ReactNode;
}

function MuscleZone({
  muscle,
  analysis,
  selected,
  onSelect,
  children,
}: MuscleZoneProps) {
  const handleKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(muscle);
    }
  };

  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={buildMuscleAriaLabel(analysis)}
      aria-pressed={selected}
      onClick={() => onSelect(muscle)}
      onKeyDown={handleKeyDown}
      fill={analysis.color}
      stroke={selected ? SELECTED_STROKE : UNSELECTED_SEAM}
      strokeWidth={selected ? 1.8 : 1.1}
      strokeLinejoin="round"
      strokeLinecap="round"
      className="cursor-pointer transition-opacity hover:opacity-85 focus:outline-none focus-visible:opacity-90"
      style={{ touchAction: 'manipulation' }}
    >
      {children}
    </g>
  );
}

function BaseSilhouette() {
  return (
    <g fill={BASE_FILL} stroke={BASE_STROKE} strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round">
      {/* Head */}
      <ellipse cx="60" cy="23" rx="11.2" ry="13.5" />
      {/* Neck */}
      <path d="M54 34 L66 34 L69 47 L51 47 Z" />
      {/* Torso frame */}
      <path d="M33 48 C44 45 76 45 87 48 L80 96 L79 130 L60 135 L41 130 L40 96 Z" />
      {/* Arms backing */}
      <path d="M33 48 L24 55 L19 98 L14 130 L17 134 L25 129 L29 100 L35 66 Z" />
      <path d="M87 48 L96 55 L101 98 L106 130 L103 134 L95 129 L91 100 L85 66 Z" />
      {/* Hands */}
      <path d="M13 130 C11 134 11 142 15 144 C18 145 21 142 22 136 L22 130 Z" />
      <path d="M107 130 C109 134 109 142 105 144 C102 145 99 142 98 136 L98 130 Z" />
      {/* Left leg backing */}
      <path d="M41 130 L58 135 L56 189 L55 239 L44 239 L42 190 Z" />
      {/* Right leg backing */}
      <path d="M79 130 L62 135 L64 189 L65 239 L76 239 L78 190 Z" />
      {/* Feet */}
      <path d="M43 239 L55 239 L54 249 C50 252 40 252 38 249 C37 246 41 243 43 239 Z" />
      <path d="M77 239 L65 239 L66 249 C70 252 80 252 82 249 C83 246 79 243 77 239 Z" />
    </g>
  );
}

export function BodyMap({
  muscles,
  selectedMuscle = null,
  onSelectMuscle,
}: BodyMapProps) {
  const isSelected = (muscle: MuscleGroup) => selectedMuscle === muscle;

  return (
    <div className="bg-[#16161A] border border-[#24242A] rounded-2xl p-3 w-full">
      <div className="grid grid-cols-2 gap-2">
        {/* Front projection */}
        <div className="flex flex-col items-center">
          <span className="text-xs font-medium text-[#A1A1AA] mb-1.5">Спереди</span>
          <svg
            viewBox="0 0 120 260"
            role="group"
            aria-label="Анатомическая карта тела спереди"
            className="w-full max-w-[152px] h-auto select-none"
          >
            <BaseSilhouette />

            {/* Shoulders (front delts) */}
            <MuscleZone
              muscle="shoulders"
              analysis={muscles.shoulders}
              selected={isSelected('shoulders')}
              onSelect={onSelectMuscle}
            >
              <path d="M39 48 C30 48 24 54 24 64 L32 67 C34 60 36 53 39 48 Z" />
              <path d="M81 48 C90 48 96 54 96 64 L88 67 C86 60 84 53 81 48 Z" />
            </MuscleZone>

            {/* Chest */}
            <MuscleZone
              muscle="chest"
              analysis={muscles.chest}
              selected={isSelected('chest')}
              onSelect={onSelectMuscle}
            >
              <path d="M40 52 C47 50 55 51 58.8 54 L58.8 75 C50 77 41 74 37 68 C37 61 38 56 40 52 Z" />
              <path d="M80 52 C73 50 65 51 61.2 54 L61.2 75 C70 77 79 74 83 68 C83 61 82 56 80 52 Z" />
            </MuscleZone>

            {/* Biceps */}
            <MuscleZone
              muscle="biceps"
              analysis={muscles.biceps}
              selected={isSelected('biceps')}
              onSelect={onSelectMuscle}
            >
              <path d="M24 68 L32 69 C33 78 31 90 27 97 L21 95 C20 86 21 76 24 68 Z" />
              <path d="M96 68 L88 69 C87 78 89 90 93 97 L99 95 C100 86 99 76 96 68 Z" />
            </MuscleZone>

            {/* Forearms */}
            <MuscleZone
              muscle="forearms"
              analysis={muscles.forearms}
              selected={isSelected('forearms')}
              onSelect={onSelectMuscle}
            >
              <path d="M20 99 L27 100 C27 110 24 121 21 128 L15 127 C15 117 17 107 20 99 Z" />
              <path d="M100 99 L93 100 C93 110 96 121 99 128 L105 127 C105 117 103 107 100 99 Z" />
            </MuscleZone>

            {/* Abs */}
            <MuscleZone
              muscle="abs"
              analysis={muscles.abs}
              selected={isSelected('abs')}
              onSelect={onSelectMuscle}
            >
              <rect x="49" y="79" width="10" height="12" rx="3" />
              <rect x="61" y="79" width="10" height="12" rx="3" />
              <rect x="49.5" y="93" width="9.5" height="12" rx="3" />
              <rect x="61" y="93" width="9.5" height="12" rx="3" />
              <path d="M50 107 H59 V120 C56 125 52 124 50 118 Z" />
              <path d="M61 107 H70 V118 C68 124 64 125 61 120 Z" />
            </MuscleZone>

            {/* Quads */}
            <MuscleZone
              muscle="quads"
              analysis={muscles.quads}
              selected={isSelected('quads')}
              onSelect={onSelectMuscle}
            >
              <path d="M41 132 L57 137 C58 156 56 175 53 185 L44 185 C40 172 38 151 41 132 Z" />
              <path d="M79 132 L63 137 C62 156 64 175 67 185 L76 185 C80 172 82 151 79 132 Z" />
            </MuscleZone>

            {/* Calves (front view) */}
            <MuscleZone
              muscle="calves"
              analysis={muscles.calves}
              selected={isSelected('calves')}
              onSelect={onSelectMuscle}
            >
              <path d="M43 196 C47 194 52 195 55 198 C56 209 55 224 52 234 H46 C42 223 41 208 43 196 Z" />
              <path d="M77 196 C73 194 68 195 65 198 C64 209 65 224 68 234 H74 C78 223 79 208 77 196 Z" />
            </MuscleZone>
          </svg>
        </div>

        {/* Back projection */}
        <div className="flex flex-col items-center">
          <span className="text-xs font-medium text-[#A1A1AA] mb-1.5">Сзади</span>
          <svg
            viewBox="0 0 120 260"
            role="group"
            aria-label="Анатомическая карта тела сзади"
            className="w-full max-w-[152px] h-auto select-none"
          >
            <BaseSilhouette />

            {/* Shoulders (rear delts) */}
            <MuscleZone
              muscle="shoulders"
              analysis={muscles.shoulders}
              selected={isSelected('shoulders')}
              onSelect={onSelectMuscle}
            >
              <path d="M40 48 C31 48 24 54 24 64 L32 67 C34 60 36 53 40 48 Z" />
              <path d="M80 48 C89 48 96 54 96 64 L88 67 C86 60 84 53 80 48 Z" />
            </MuscleZone>

            {/* Back (traps + lats) */}
            <MuscleZone
              muscle="back"
              analysis={muscles.back}
              selected={isSelected('back')}
              onSelect={onSelectMuscle}
            >
              <path d="M51 44 L59 44 L59 109 L47 109 L40 78 L36 62 C38 54 44 48 51 44 Z" />
              <path d="M69 44 L61 44 L61 109 L73 109 L80 78 L84 62 C82 54 76 48 69 44 Z" />
            </MuscleZone>

            {/* Triceps */}
            <MuscleZone
              muscle="triceps"
              analysis={muscles.triceps}
              selected={isSelected('triceps')}
              onSelect={onSelectMuscle}
            >
              <path d="M24 68 L32 69 C33 79 31 90 27 97 L21 95 C20 85 21 75 24 68 Z" />
              <path d="M96 68 L88 69 C87 79 89 90 93 97 L99 95 C100 85 99 75 96 68 Z" />
            </MuscleZone>

            {/* Forearms */}
            <MuscleZone
              muscle="forearms"
              analysis={muscles.forearms}
              selected={isSelected('forearms')}
              onSelect={onSelectMuscle}
            >
              <path d="M20 99 L27 100 C27 110 24 121 21 128 L15 127 C15 117 17 107 20 99 Z" />
              <path d="M100 99 L93 100 C93 110 96 121 99 128 L105 127 C105 117 103 107 100 99 Z" />
            </MuscleZone>

            {/* Glutes */}
            <MuscleZone
              muscle="glutes"
              analysis={muscles.glutes}
              selected={isSelected('glutes')}
              onSelect={onSelectMuscle}
            >
              <path d="M43 113 H58.8 V136 C51 139 42 135 40 128 C39 121 40 116 43 113 Z" />
              <path d="M77 113 H61.2 V136 C69 139 78 135 80 128 C81 121 80 116 77 113 Z" />
            </MuscleZone>

            {/* Hamstrings */}
            <MuscleZone
              muscle="hamstrings"
              analysis={muscles.hamstrings}
              selected={isSelected('hamstrings')}
              onSelect={onSelectMuscle}
            >
              <path d="M41 138 L57 140 C58 158 56 174 53 185 L44 185 C40 173 39 155 41 138 Z" />
              <path d="M79 138 L63 140 C62 158 64 174 67 185 L76 185 C80 173 81 155 79 138 Z" />
            </MuscleZone>

            {/* Calves (back view) */}
            <MuscleZone
              muscle="calves"
              analysis={muscles.calves}
              selected={isSelected('calves')}
              onSelect={onSelectMuscle}
            >
              <path d="M43 195 C47 192 52 193 55 196 C57 207 55 223 52 234 H46 C42 222 40 207 43 195 Z" />
              <path d="M77 195 C73 192 68 193 65 196 C63 207 65 223 68 234 H74 C78 222 80 207 77 195 Z" />
            </MuscleZone>
          </svg>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 pt-2.5 border-t border-[#24242A] flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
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
