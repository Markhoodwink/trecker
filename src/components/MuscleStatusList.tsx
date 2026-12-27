import { ChevronRight } from 'lucide-react';
import type {
  MuscleAnalysis,
  MuscleGroup,
  MuscleReadinessStatus,
} from '../../shared/types';

export interface MuscleStatusListProps {
  items: MuscleAnalysis[];
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

const STATUS_TEXT_COLORS: Record<MuscleReadinessStatus, string> = {
  overloaded: '#EF4444',
  recovering: '#F59E0B',
  ready: '#4ADE80',
  fresh: '#71717A',
};

function formatDaysLabel(days: number | null): string {
  if (days === null) return 'Ещё не тренировалась';
  const rounded = Math.max(0, Math.floor(days));
  if (rounded === 0) return 'Сегодня';
  if (rounded === 1) return 'Вчера';
  const mod10 = rounded % 10;
  const mod100 = rounded % 100;
  if (mod10 === 1 && mod100 !== 11) return `${rounded} день назад`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${rounded} дня назад`;
  }
  return `${rounded} дней назад`;
}

export function MuscleStatusList({
  items,
  selectedMuscle = null,
  onSelectMuscle,
}: MuscleStatusListProps) {
  return (
    <div className="bg-[#15151A] border border-[#26262F] rounded-2xl divide-y divide-[#24242D] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_4px_16px_rgba(0,0,0,0.32)]">
      {items.map((item) => {
        const isSelected = selectedMuscle === item.muscle;
        const fatigueWidth = Math.max(0, Math.min(100, Math.round(item.fatigueScore)));

        return (
          <button
            key={item.muscle}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelectMuscle(item.muscle)}
            className={`min-h-[58px] w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#F4F4F5] ${
              isSelected ? 'bg-[#1B1B21]' : 'hover:bg-[#191920] active:bg-[#1B1B21]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#F4F4F5] truncate">
                  {item.labelRu}
                </div>
                <div className="text-xs text-[#A1A1AA] tabular-nums truncate">
                  {formatDaysLabel(item.daysSinceLastTrained)} · {item.stats7d.workingSets} подх. за 7 дн.
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex flex-col items-end gap-1">
                <span
                  className="text-xs font-medium leading-none"
                  style={{ color: STATUS_TEXT_COLORS[item.status] }}
                >
                  {item.statusLabelRu}
                </span>
                <div
                  className="w-14 h-1.5 rounded-full bg-[#24242C] overflow-hidden"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${fatigueWidth}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
              </div>
              <ChevronRight size={16} className="text-[#71717A] shrink-0" aria-hidden="true" />
            </div>
          </button>
        );
      })}
    </div>
  );
}
