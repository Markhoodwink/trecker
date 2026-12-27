import { ChevronRight } from 'lucide-react';
import type { MuscleAnalysis, MuscleGroup } from '../../shared/types';

export interface MuscleStatusListProps {
  items: MuscleAnalysis[];
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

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
    <div className="bg-[#16161A] border border-[#24242A] rounded-2xl divide-y divide-[#24242A] overflow-hidden">
      {items.map((item) => {
        const isSelected = selectedMuscle === item.muscle;

        return (
          <button
            key={item.muscle}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelectMuscle(item.muscle)}
            className={`min-h-[52px] w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#F4F4F5] ${
              isSelected ? 'bg-[#1F1F26]' : 'hover:bg-[#1C1C22] active:bg-[#1F1F26]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#F4F4F5] truncate">
                  {item.labelRu}
                </div>
                <div className="text-xs text-[#A1A1AA] tabular-nums truncate">
                  {formatDaysLabel(item.daysSinceLastTrained)} · {item.stats7d.workingSets} подх. за 7 дн.
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`text-xs font-medium ${
                  item.status === 'overloaded'
                    ? 'text-[#EF4444]'
                    : item.status === 'ready'
                      ? 'text-[#D4D4D8]'
                      : 'text-[#A1A1AA]'
                }`}
              >
                {item.statusLabelRu}
              </span>
              <ChevronRight size={16} className="text-[#71717A] shrink-0" aria-hidden="true" />
            </div>
          </button>
        );
      })}
    </div>
  );
}
