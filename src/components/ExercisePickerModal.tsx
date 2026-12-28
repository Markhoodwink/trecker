import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Plus, Search, Star, X } from 'lucide-react';
import {
  EXERCISE_INPUT_MODE_LABELS_RU,
  MUSCLE_LABELS_RU,
  type ExerciseDefinition,
} from '../../shared/types';
import {
  MUSCLE_FILTER_OPTIONS,
  isPrimaryMuscleFilterMatch,
  matchesMuscleFilter,
  type MuscleFilterValue,
} from '../lib/muscleFilters';
import { ExerciseIllustration } from './ExerciseIllustration';
import { HorizontalChipBar } from './HorizontalChipBar';

type PickerFilter = MuscleFilterValue | 'favorites';

export interface ExercisePickerModalProps {
  isOpen: boolean;
  exercises: ExerciseDefinition[];
  onClose: () => void;
  onSelect: (exercise: ExerciseDefinition) => void;
  onCreateCustomExercise?: () => void;
  favoriteExerciseIds?: string[];
  onToggleFavorite?: (exerciseId: string) => void;
}

export function ExercisePickerModal({
  isOpen,
  exercises,
  onClose,
  onSelect,
  onCreateCustomExercise,
  favoriteExerciseIds,
  onToggleFavorite,
}: ExercisePickerModalProps) {
  const [query, setQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<PickerFilter>('all');

  const favoriteSet = useMemo(
    () => new Set(favoriteExerciseIds ?? []),
    [favoriteExerciseIds],
  );

  const favoriteCount = useMemo(
    () => exercises.filter((ex) => !ex.deletedAt && favoriteSet.has(ex.id)).length,
    [exercises, favoriteSet],
  );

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

      if (selectedMuscle === 'favorites') {
        if (!favoriteSet.has(ex.id)) return false;
      } else if (!matchesMuscleFilter(ex, selectedMuscle)) {
        return false;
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

    if (selectedMuscle === 'favorites') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    }

    if (selectedMuscle !== 'all') {
      return [...list].sort((a, b) => {
        const aPrimary = isPrimaryMuscleFilterMatch(a, selectedMuscle) ? 0 : 1;
        const bPrimary = isPrimaryMuscleFilterMatch(b, selectedMuscle) ? 0 : 1;
        if (aPrimary !== bPrimary) return aPrimary - bPrimary;
        return a.name.localeCompare(b.name, 'ru');
      });
    }

    return list;
  }, [exercises, query, selectedMuscle, favoriteSet]);

  const { favoriteItems, otherItems } = useMemo(() => {
    if (selectedMuscle === 'favorites') {
      return { favoriteItems: filteredExercises, otherItems: [] as ExerciseDefinition[] };
    }
    const favs: ExerciseDefinition[] = [];
    const others: ExerciseDefinition[] = [];
    for (const ex of filteredExercises) {
      if (favoriteSet.has(ex.id)) favs.push(ex);
      else others.push(ex);
    }
    return { favoriteItems: favs, otherItems: others };
  }, [filteredExercises, selectedMuscle, favoriteSet]);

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
        className="sheet-panel flex h-[90dvh] max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-[#26262E] sm:h-[82dvh] sm:max-w-lg sm:rounded-2xl sm:border"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Индикатор свайпа (mobile) */}
        <div className="flex shrink-0 justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-[#3F3F46]" />
        </div>

        {/* Шапка */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#26262E] px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Выбор упражнения
            </h2>
            <p className="text-xs tabular-nums text-[#A1A1AA]">
              Найдено: {filteredExercises.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="btn-tactile-secondary flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Поиск */}
        <div className="shrink-0 px-4 pt-3 pb-2.5">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-[#A1A1AA]"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск упражнения"
              aria-label="Поиск упражнения"
              className="min-h-[44px] w-full rounded-xl border border-[#26262E] bg-[#09090B] py-2 pl-9 pr-12 text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:border-[#EF4444] focus:outline-none"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Очистить поиск"
                className="absolute right-0 flex min-h-[44px] min-w-[44px] items-center justify-center text-[#A1A1AA] hover:text-[#F4F4F5]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {/* Фильтр по группам мышц */}
        <div className="shrink-0 px-4 pb-2">
          <HorizontalChipBar
            role="tablist"
            ariaLabel="Фильтр по группам мышц"
          >
            {MUSCLE_FILTER_OPTIONS.flatMap((option) => {
              const active = selectedMuscle === option.value;
              const chip = (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedMuscle(option.value)}
                  className={`h-8 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#EF4444]/60 bg-[#D94646] text-[#F4F4F5]'
                      : 'border-[#282832] bg-[#16161C] text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  {option.label}
                </button>
              );
              if (option.value === 'all') {
                const favActive = selectedMuscle === 'favorites';
                const favChip = (
                  <button
                    key="favorites"
                    type="button"
                    role="tab"
                    aria-selected={favActive}
                    onClick={() => setSelectedMuscle('favorites')}
                    className={`h-8 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-xs font-medium transition-colors tabular-nums ${
                      favActive
                        ? 'border-[#EF4444]/60 bg-[#D94646] text-[#F4F4F5]'
                        : 'border-[#282832] bg-[#16161C] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {favoriteCount > 0 ? `Избранное (${favoriteCount})` : 'Избранное'}
                  </button>
                );
                return [chip, favChip];
              }
              return [chip];
            })}
          </HorizontalChipBar>
        </div>

        {/* Список упражнений */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          {filteredExercises.length === 0 ? (
            <div className="card-elevated rounded-2xl px-4 py-8 text-center">
              {selectedMuscle === 'favorites' ? (
                <p className="text-sm text-[#A1A1AA] leading-relaxed">
                  Пока нет избранных упражнений — нажми на звёздочку рядом с нужным
                </p>
              ) : (
                <>
                  <p className="text-sm font-medium text-[#F4F4F5]">
                    Ничего не найдено
                  </p>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
                    Попробуй изменить запрос или выбрать другую группу мышц.
                  </p>
                </>
              )}
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn-tactile-secondary mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-medium text-[#F4F4F5]"
              >
                Сбросить фильтры
              </button>
            </div>
          ) : (() => {
            const showSections =
              selectedMuscle !== 'favorites' &&
              favoriteItems.length > 0 &&
              otherItems.length > 0;

            const renderExerciseRow = (exercise: ExerciseDefinition) => {
              const primaryLabels = exercise.primaryMuscles
                .map((m) => MUSCLE_LABELS_RU[m])
                .join(', ');
              const modeLabel =
                EXERCISE_INPUT_MODE_LABELS_RU[exercise.inputMode];
              const showModeLabel =
                exercise.equipmentLabel.trim().toLowerCase() !==
                modeLabel.trim().toLowerCase();
              const isFavorite = favoriteSet.has(exercise.id);

              return (
                <div
                  key={exercise.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelect(exercise)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelect(exercise);
                    }
                  }}
                  className="list-card-virtual card-elevated flex min-h-[84px] w-full cursor-pointer items-center gap-3 rounded-2xl p-2.5 text-left transition-colors hover:border-[#3F3F46]"
                >
                  <ExerciseIllustration
                    pose={exercise.pose}
                    exerciseId={exercise.id}
                    imageUrl={exercise.imageUrl}
                    primaryMuscles={exercise.primaryMuscles}
                    secondaryMuscles={exercise.secondaryMuscles}
                    size="lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[15px] font-medium leading-snug text-[#F4F4F5]">
                        {exercise.name}
                      </span>
                      {exercise.isCustom && (
                        <span className="shrink-0 rounded-md border border-[#3F3F46] bg-[#1B1B21] px-1.5 py-0.5 text-[11px] font-medium text-[#D4D4D8]">
                          Своё
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#D4D4D8]">
                      {primaryLabels}
                    </p>
                    <p className="mt-0.5 text-xs text-[#A1A1AA]">
                      {showModeLabel
                        ? `${exercise.equipmentLabel} · ${modeLabel}`
                        : exercise.equipmentLabel}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    {onToggleFavorite && (
                      <button
                        type="button"
                        aria-pressed={isFavorite}
                        aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(exercise.id);
                        }}
                        className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors ${
                          isFavorite ? 'text-[#F59E0B]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                        }`}
                      >
                        <Star
                          className="h-4 w-4"
                          strokeWidth={1.75}
                          fill={isFavorite ? '#F59E0B' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-[#A1A1AA]"
                      strokeWidth={1.75}
                    />
                  </div>
                </div>
              );
            };

            if (showSections) {
              return (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-[#A1A1AA]">
                      Избранное
                    </div>
                    {favoriteItems.map(renderExerciseRow)}
                  </div>
                  <div className="space-y-2">
                    <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-[#A1A1AA]">
                      Остальные
                    </div>
                    {otherItems.map(renderExerciseRow)}
                  </div>
                </div>
              );
            }

            return (
              <div className="space-y-2">
                {favoriteItems.map(renderExerciseRow)}
                {otherItems.map(renderExerciseRow)}
              </div>
            );
          })()}
        </div>

        {/* Подвал: создание своего упражнения */}
        {onCreateCustomExercise && (
          <div className="safe-bottom shrink-0 border-t border-[#26262E] bg-[#131317] px-4 py-3">
            <button
              type="button"
              onClick={handleCreateCustom}
              className="btn-tactile-secondary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-[#F4F4F5]"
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
