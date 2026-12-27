import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Plus, Search, X } from 'lucide-react';
import {
  ALL_MUSCLE_GROUPS,
  EXERCISE_INPUT_MODE_LABELS_RU,
  MUSCLE_LABELS_RU,
  type ExerciseDefinition,
  type MuscleGroup,
} from '../../shared/types';
import { ExerciseIllustration } from './ExerciseIllustration';

export interface ExercisePickerModalProps {
  isOpen: boolean;
  exercises: ExerciseDefinition[];
  onClose: () => void;
  onSelect: (exercise: ExerciseDefinition) => void;
  onCreateCustomExercise?: () => void;
}

type MuscleFilter = 'all' | MuscleGroup;

export function ExercisePickerModal({
  isOpen,
  exercises,
  onClose,
  onSelect,
  onCreateCustomExercise,
}: ExercisePickerModalProps) {
  const [query, setQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleFilter>('all');

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const filteredExercises = useMemo(() => {
    const trimmed = query.trim().toLowerCase();

    const list = exercises.filter((ex) => {
      if (ex.deletedAt) return false;

      if (selectedMuscle !== 'all') {
        const matchesPrimary = ex.primaryMuscles.includes(selectedMuscle);
        const matchesSecondary = ex.secondaryMuscles.includes(selectedMuscle);
        if (!matchesPrimary && !matchesSecondary) return false;
      }

      if (!trimmed) return true;

      const muscleText = [...ex.primaryMuscles, ...ex.secondaryMuscles]
        .map((m) => MUSCLE_LABELS_RU[m].toLowerCase())
        .join(' ');
      const modeText = EXERCISE_INPUT_MODE_LABELS_RU[ex.inputMode].toLowerCase();

      return (
        ex.name.toLowerCase().includes(trimmed) ||
        ex.equipmentLabel.toLowerCase().includes(trimmed) ||
        muscleText.includes(trimmed) ||
        modeText.includes(trimmed)
      );
    });

    if (selectedMuscle !== 'all') {
      return [...list].sort((a, b) => {
        const aPrimary = a.primaryMuscles.includes(selectedMuscle) ? 0 : 1;
        const bPrimary = b.primaryMuscles.includes(selectedMuscle) ? 0 : 1;
        if (aPrimary !== bPrimary) return aPrimary - bPrimary;
        return a.name.localeCompare(b.name, 'ru');
      });
    }

    return list;
  }, [exercises, query, selectedMuscle]);

  if (!isOpen) return null;

  const handleSelect = (exercise: ExerciseDefinition) => {
    onSelect(exercise);
    onClose();
  };

  const handleResetFilters = () => {
    setQuery('');
    setSelectedMuscle('all');
  };

  const handleCreateCustom = () => {
    if (!onCreateCustomExercise) return;
    onClose();
    onCreateCustomExercise();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Выбор упражнения"
      onClick={onClose}
    >
      <div
        className="flex h-[90dvh] max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-[#24242A] bg-[#111114] sm:h-[82dvh] sm:max-w-lg sm:rounded-2xl sm:border"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Шапка */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#24242A] px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Выбор упражнения
            </h2>
            <p className="text-xs tabular-nums text-[#71717A]">
              Найдено: {filteredExercises.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#24242A] bg-[#16161A] text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#F4F4F5]"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Поиск */}
        <div className="shrink-0 px-4 pt-3 pb-2.5">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-[#71717A]"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск упражнения"
              aria-label="Поиск упражнения"
              className="min-h-[44px] w-full rounded-xl border border-[#24242A] bg-[#0C0C0F] py-2 pl-9 pr-12 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#DC2626] focus:outline-none"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Очистить поиск"
                className="absolute right-0 flex min-h-[44px] min-w-[44px] items-center justify-center text-[#71717A] hover:text-[#F4F4F5]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {/* Фильтр по группам мышц */}
        <div
          className="flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-3"
          role="tablist"
          aria-label="Фильтр по группам мышц"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedMuscle === 'all'}
            onClick={() => setSelectedMuscle('all')}
            className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium transition-colors ${
              selectedMuscle === 'all'
                ? 'border-[#F4F4F5] bg-[#F4F4F5] text-[#09090B]'
                : 'border-[#24242A] bg-[#0C0C0F] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#F4F4F5]'
            }`}
          >
            Все
          </button>
          {ALL_MUSCLE_GROUPS.map((muscle) => {
            const active = selectedMuscle === muscle;
            return (
              <button
                key={muscle}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedMuscle(muscle)}
                className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-[#F4F4F5] bg-[#F4F4F5] text-[#09090B]'
                    : 'border-[#24242A] bg-[#0C0C0F] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#F4F4F5]'
                }`}
              >
                {MUSCLE_LABELS_RU[muscle]}
              </button>
            );
          })}
        </div>

        {/* Список упражнений */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          {filteredExercises.length === 0 ? (
            <div className="rounded-2xl border border-[#24242A] bg-[#16161A] px-4 py-8 text-center">
              <p className="text-sm font-medium text-[#F4F4F5]">
                Ничего не найдено
              </p>
              <p className="mt-1 text-xs text-[#71717A]">
                Попробуйте изменить запрос или выбрать другую группу мышц.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#24242A] bg-[#0C0C0F] px-4 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#3F3F46]"
              >
                Сбросить фильтры
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredExercises.map((exercise) => {
                const primaryLabels = exercise.primaryMuscles
                  .map((m) => MUSCLE_LABELS_RU[m])
                  .join(', ');
                const modeLabel =
                  EXERCISE_INPUT_MODE_LABELS_RU[exercise.inputMode];

                return (
                  <button
                    key={exercise.id}
                    type="button"
                    onClick={() => handleSelect(exercise)}
                    className="flex min-h-[68px] w-full items-center gap-3 rounded-xl border border-[#24242A] bg-[#16161A] p-2.5 text-left transition-colors hover:border-[#3F3F46]"
                  >
                    <ExerciseIllustration
                      pose={exercise.pose}
                      primaryMuscles={exercise.primaryMuscles}
                      secondaryMuscles={exercise.secondaryMuscles}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[15px] font-medium leading-snug text-[#F4F4F5]">
                          {exercise.name}
                        </span>
                        {exercise.isCustom && (
                          <span className="shrink-0 rounded-md border border-[#3F3F46] bg-[#0C0C0F] px-1.5 py-0.5 text-[11px] font-medium text-[#A1A1AA]">
                            Своё
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#A1A1AA]">
                        {primaryLabels}
                      </p>
                      <p className="mt-0.5 text-xs text-[#71717A]">
                        {exercise.equipmentLabel} · {modeLabel}
                      </p>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-[#71717A]"
                      strokeWidth={1.75}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Подвал: создание своего упражнения */}
        {onCreateCustomExercise && (
          <div className="shrink-0 border-t border-[#24242A] bg-[#111114] px-4 py-3 safe-bottom">
            <button
              type="button"
              onClick={handleCreateCustom}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#24242A] bg-[#16161A] px-4 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#3F3F46]"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Создать своё упражнение
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
