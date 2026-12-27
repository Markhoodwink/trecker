import { useMemo, useState } from 'react';
import { ChevronRight, Moon, Plus } from 'lucide-react';
import {
  MUSCLE_LABELS_RU,
  type MuscleGroup,
  type SleepEntry,
  type SmartOverviewSummary,
  type WorkoutTemplate,
} from '../../shared/types';
import { formatDurationMinRu, formatTonnageKg } from '../lib/format';
import { BodyMap } from './BodyMap';
import { MuscleDetailSheet } from './MuscleDetailSheet';
import { MuscleStatusList } from './MuscleStatusList';
import { SleepModal } from './SleepModal';

export interface OverviewViewProps {
  overview: SmartOverviewSummary;
  templates: WorkoutTemplate[];
  sleepEntries: SleepEntry[];
  hasActiveDraft: boolean;
  onStartFromTemplate: (template: WorkoutTemplate) => void;
  onStartEmptyWorkout: () => void;
  onResumeWorkout: () => void;
  onSaveSleepEntries: (entries: SleepEntry[]) => void;
  onDeleteSleepEntry: (id: string) => void;
}

export function OverviewView({
  overview,
  templates,
  sleepEntries,
  hasActiveDraft,
  onStartFromTemplate,
  onStartEmptyWorkout,
  onResumeWorkout,
  onSaveSleepEntries,
  onDeleteSleepEntry,
}: OverviewViewProps) {
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);
  const [isSleepOpen, setIsSleepOpen] = useState<boolean>(false);

  const activeTemplates = useMemo(
    () => templates.filter((template) => !template.deletedAt),
    [templates],
  );

  const selectedAnalysis = selectedMuscle ? overview.muscles[selectedMuscle] : null;
  const hasSleepData = overview.sleep.avgDurationMin !== null;

  return (
    <div className="space-y-4 w-full max-w-full">
      {/* Resume active workout banner */}
      {hasActiveDraft && (
        <div className="bg-[#16161A] border border-[#DC2626]/60 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-medium text-[#F4F4F5] truncate">
              Идёт тренировка
            </div>
            <div className="text-xs text-[#A1A1AA] truncate">
              Есть сохранённый черновик
            </div>
          </div>
          <button
            type="button"
            onClick={onResumeWorkout}
            className="min-h-[44px] px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] active:bg-[#991B1B] text-sm font-medium text-[#F4F4F5] shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5]"
          >
            Продолжить
          </button>
        </div>
      )}

      {/* Compact 7-day KPI strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-[#16161A] border border-[#24242A] rounded-2xl px-2.5 py-2.5 min-w-0">
          <div className="text-[11px] text-[#A1A1AA] truncate">Тренировки</div>
          <div className="text-lg font-semibold text-[#F4F4F5] tabular-nums mt-0.5 leading-tight">
            {overview.workouts7d}
          </div>
        </div>
        <div className="bg-[#16161A] border border-[#24242A] rounded-2xl px-2.5 py-2.5 min-w-0">
          <div className="text-[11px] text-[#A1A1AA] truncate">Подходы</div>
          <div className="text-lg font-semibold text-[#F4F4F5] tabular-nums mt-0.5 leading-tight">
            {overview.workingSets7d}
          </div>
        </div>
        <div className="bg-[#16161A] border border-[#24242A] rounded-2xl px-2.5 py-2.5 min-w-0">
          <div className="text-[11px] text-[#A1A1AA] truncate">Тоннаж</div>
          <div className="text-base sm:text-lg font-semibold text-[#F4F4F5] tabular-nums mt-0.5 leading-tight truncate">
            {formatTonnageKg(overview.tonnage7dKg)}
          </div>
        </div>
      </div>

      {/* Interactive anatomical body map */}
      <BodyMap
        muscles={overview.muscles}
        selectedMuscle={selectedMuscle}
        onSelectMuscle={setSelectedMuscle}
      />

      {/* Smart recommendation card */}
      <section className="bg-[#16161A] border border-[#24242A] rounded-2xl p-3.5 space-y-2.5">
        <div className="text-xs font-medium text-[#A1A1AA]">
          Что тренировать сегодня
        </div>
        <p className="text-sm font-medium text-[#F4F4F5] leading-relaxed">
          {overview.headlineRu}
        </p>

        {(overview.recommendedMuscles.length > 0 || overview.sparedMuscles.length > 0) && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {overview.recommendedMuscles.map((muscle) => (
              <span
                key={`rec-${muscle}`}
                className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#0C0C0F] border border-[#3F3F46] text-xs font-medium text-[#F4F4F5]"
              >
                {MUSCLE_LABELS_RU[muscle]}
              </span>
            ))}
            {overview.sparedMuscles.map((muscle) => (
              <span
                key={`spare-${muscle}`}
                className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#7F1D1D]/25 border border-[#991B1B]/70 text-xs font-medium text-[#F4F4F5]"
              >
                {MUSCLE_LABELS_RU[muscle]}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Compact sleep & recovery card */}
      <button
        type="button"
        onClick={() => setIsSleepOpen(true)}
        className="w-full min-h-[56px] bg-[#16161A] hover:bg-[#1C1C22] active:bg-[#1F1F26] border border-[#24242A] rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#0C0C0F] border border-[#24242A] flex items-center justify-center shrink-0">
            <Moon size={18} strokeWidth={1.75} className="text-[#A1A1AA]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-[#F4F4F5] truncate">
              Сон и восстановление
            </div>
            <div className="text-xs text-[#A1A1AA] tabular-nums truncate mt-0.5">
              {hasSleepData
                ? `${formatDurationMinRu(overview.sleep.avgDurationMin ?? 0)} в среднем за 3 дн.`
                : 'Нет данных'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasSleepData && (
            <span
              className={`text-xs font-medium tabular-nums ${
                overview.sleep.isSleepLow ? 'text-[#EF4444]' : 'text-[#A1A1AA]'
              }`}
            >
              {overview.sleep.isSleepLow ? 'Коэф. 0.85' : 'Норма'}
            </span>
          )}
          <ChevronRight size={16} strokeWidth={1.75} className="text-[#71717A]" aria-hidden="true" />
        </div>
      </button>

      {/* Quick workout start strip */}
      <section className="space-y-2">
        <button
          type="button"
          onClick={onStartEmptyWorkout}
          className="w-full min-h-[48px] px-4 rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] active:bg-[#991B1B] text-sm font-semibold text-[#F4F4F5] flex items-center justify-center gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5]"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Пустая тренировка</span>
        </button>

        {activeTemplates.length > 0 && (
          <div
            className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1"
            aria-label="Быстрый старт по шаблону"
          >
            {activeTemplates.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => onStartFromTemplate(template)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#16161A] hover:bg-[#1C1C22] active:bg-[#1F1F26] border border-[#24242A] text-sm font-medium text-[#F4F4F5] whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
              >
                {template.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Muscle status list */}
      <section className="space-y-2">
        <h2 className="text-sm font-medium text-[#F4F4F5] px-0.5">
          Состояние мышц
        </h2>
        <MuscleStatusList
          items={overview.sortedMuscles}
          selectedMuscle={selectedMuscle}
          onSelectMuscle={setSelectedMuscle}
        />
      </section>

      {/* Overlays */}
      <MuscleDetailSheet
        analysis={selectedAnalysis}
        onClose={() => setSelectedMuscle(null)}
      />
      <SleepModal
        isOpen={isSleepOpen}
        sleepEntries={sleepEntries}
        onClose={() => setIsSleepOpen(false)}
        onSaveEntries={onSaveSleepEntries}
        onDeleteEntry={onDeleteSleepEntry}
      />
    </div>
  );
}
