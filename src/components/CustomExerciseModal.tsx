import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ALL_EXERCISE_POSES,
  ALL_MUSCLE_GROUPS,
  EXERCISE_INPUT_MODE_LABELS_RU,
  EXERCISE_POSE_LABELS_RU,
  MUSCLE_LABELS_RU,
  type CustomExercise,
  type ExerciseInputMode,
  type ExercisePose,
  type MuscleGroup,
} from '../../shared/types';
import { generateId } from '../lib/format';
import { ExerciseIllustration } from './ExerciseIllustration';

export interface CustomExerciseModalProps {
  isOpen: boolean;
  editingExercise?: CustomExercise | null;
  onClose: () => void;
  onSave: (exercise: CustomExercise) => void;
}

const INPUT_MODES: ExerciseInputMode[] = ['weighted', 'bodyweight', 'assisted'];
const WEIGHT_STEPS = [1, 1.25, 2.5, 5] as const;

export function CustomExerciseModal({
  isOpen,
  editingExercise = null,
  onClose,
  onSave,
}: CustomExerciseModalProps) {
  const [name, setName] = useState('');
  const [inputMode, setInputMode] = useState<ExerciseInputMode>('weighted');
  const [equipmentLabel, setEquipmentLabel] = useState('');
  const [defaultWeightStep, setDefaultWeightStep] = useState<number>(2.5);
  const [primaryMuscles, setPrimaryMuscles] = useState<MuscleGroup[]>([]);
  const [secondaryMuscles, setSecondaryMuscles] = useState<MuscleGroup[]>([]);
  const [pose, setPose] = useState<ExercisePose>('bench_flat');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingExercise) {
      setName(editingExercise.name);
      setInputMode(editingExercise.inputMode);
      setEquipmentLabel(editingExercise.equipmentLabel);
      setDefaultWeightStep(editingExercise.defaultWeightStep);
      setPrimaryMuscles(editingExercise.primaryMuscles);
      setSecondaryMuscles(
        editingExercise.secondaryMuscles.filter(
          (m) => !editingExercise.primaryMuscles.includes(m),
        ),
      );
      setPose(editingExercise.pose);
    } else {
      setName('');
      setInputMode('weighted');
      setEquipmentLabel('');
      setDefaultWeightStep(2.5);
      setPrimaryMuscles(['chest']);
      setSecondaryMuscles([]);
      setPose('bench_flat');
    }
    setError(null);
  }, [isOpen, editingExercise]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const togglePrimary = (muscle: MuscleGroup) => {
    setError(null);
    setPrimaryMuscles((prev) => {
      if (prev.includes(muscle)) {
        return prev.filter((m) => m !== muscle);
      }
      return [...prev, muscle];
    });
    setSecondaryMuscles((prev) => prev.filter((m) => m !== muscle));
  };

  const toggleSecondary = (muscle: MuscleGroup) => {
    if (primaryMuscles.includes(muscle)) return;
    setSecondaryMuscles((prev) =>
      prev.includes(muscle)
        ? prev.filter((m) => m !== muscle)
        : [...prev, muscle],
    );
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Укажите название упражнения.');
      return;
    }
    if (primaryMuscles.length === 0) {
      setError('Выберите хотя бы одну основную мышечную группу.');
      return;
    }

    const exercise: CustomExercise = {
      id: editingExercise ? editingExercise.id : generateId(),
      name: trimmedName,
      inputMode,
      equipmentLabel: equipmentLabel.trim() || 'Без уточнения',
      defaultWeightStep,
      primaryMuscles,
      secondaryMuscles: secondaryMuscles.filter(
        (m) => !primaryMuscles.includes(m),
      ),
      pose,
      isCustom: true,
      updatedAt: new Date().toISOString(),
    };
    onSave(exercise);
    onClose();
  };

  const primarySummary =
    primaryMuscles.length > 0
      ? primaryMuscles.map((m) => MUSCLE_LABELS_RU[m]).join(', ')
      : 'Не выбрано';

  const secondarySummary =
    secondaryMuscles.length > 0
      ? secondaryMuscles.map((m) => MUSCLE_LABELS_RU[m]).join(', ')
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#09090B]/85"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-exercise-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] bg-[#111114] border-t sm:border border-[#24242A] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#24242A] flex items-center justify-between gap-2 shrink-0">
          <h2
            id="custom-exercise-modal-title"
            className="text-base font-semibold text-[#F4F4F5] truncate"
          >
            {editingExercise ? 'Редактировать упражнение' : 'Своё упражнение'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1C1C22] transition-colors"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-4 py-4 space-y-5"
        >
          {/* Предпросмотр иллюстрации */}
          <div className="bg-[#16161A] border border-[#24242A] rounded-2xl p-3.5 flex items-center gap-4">
            <ExerciseIllustration
              pose={pose}
              primaryMuscles={primaryMuscles}
              secondaryMuscles={secondaryMuscles}
              size="lg"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-sm font-semibold text-[#F4F4F5] truncate">
                {name.trim() || 'Новое упражнение'}
              </div>
              <div className="text-xs text-[#A1A1AA]">
                Поза: {EXERCISE_POSE_LABELS_RU[pose]}
              </div>
              <div className="text-xs text-[#A1A1AA]">
                Основная: <span className="text-[#EF4444]">{primarySummary}</span>
              </div>
              {secondarySummary && (
                <div className="text-xs text-[#71717A]">
                  Доп.: <span className="text-[#A1A1AA]">{secondarySummary}</span>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-[#7F1D1D]/25 border border-[#991B1B] text-sm text-[#F4F4F5]"
            >
              {error}
            </div>
          )}

          {/* Название */}
          <div className="space-y-1.5">
            <label
              htmlFor="custom-ex-name"
              className="block text-sm font-medium text-[#F4F4F5]"
            >
              Название
            </label>
            <input
              id="custom-ex-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Например: Жим гантелей в хаммере"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626]"
            />
          </div>

          {/* Режим ввода */}
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-[#F4F4F5]">
              Режим ввода
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#0C0C0F] border border-[#24242A]">
              {INPUT_MODES.map((mode) => {
                const active = inputMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setInputMode(mode)}
                    className={`min-h-[44px] px-2 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#DC2626] text-[#F4F4F5]'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#16161A]'
                    }`}
                  >
                    {EXERCISE_INPUT_MODE_LABELS_RU[mode]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Оборудование */}
          <div className="space-y-1.5">
            <label
              htmlFor="custom-ex-equipment"
              className="block text-sm font-medium text-[#F4F4F5]"
            >
              Оборудование
            </label>
            <input
              id="custom-ex-equipment"
              type="text"
              value={equipmentLabel}
              onChange={(e) => setEquipmentLabel(e.target.value)}
              placeholder="Штанга, гантели, блок, тренажёр"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626]"
            />
          </div>

          {/* Шаг веса */}
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-[#F4F4F5]">
              Шаг веса (кг)
            </span>
            <div className="grid grid-cols-4 gap-2">
              {WEIGHT_STEPS.map((step) => {
                const active = defaultWeightStep === step;
                return (
                  <button
                    key={step}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDefaultWeightStep(step)}
                    className={`min-h-[44px] rounded-xl border text-sm font-medium tabular-nums transition-colors ${
                      active
                        ? 'bg-[#DC2626] border-[#DC2626] text-[#F4F4F5]'
                        : 'bg-[#16161A] border-[#24242A] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {step}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Основные мышцы */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-[#F4F4F5]">
              Основные мышцы
            </span>
            <div className="flex flex-wrap gap-2">
              {ALL_MUSCLE_GROUPS.map((muscle) => {
                const active = primaryMuscles.includes(muscle);
                return (
                  <button
                    key={muscle}
                    type="button"
                    aria-pressed={active}
                    onClick={() => togglePrimary(muscle)}
                    className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#DC2626] border-[#DC2626] text-[#F4F4F5]'
                        : 'bg-[#16161A] border-[#24242A] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {MUSCLE_LABELS_RU[muscle]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Второстепенные мышцы */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-[#F4F4F5]">
              Второстепенные мышцы
            </span>
            <div className="flex flex-wrap gap-2">
              {ALL_MUSCLE_GROUPS.filter(
                (muscle) => !primaryMuscles.includes(muscle),
              ).map((muscle) => {
                const active = secondaryMuscles.includes(muscle);
                return (
                  <button
                    key={muscle}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSecondary(muscle)}
                    className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#7F1D1D] border-[#991B1B] text-[#F4F4F5]'
                        : 'bg-[#16161A] border-[#24242A] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {MUSCLE_LABELS_RU[muscle]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Поза иллюстрации */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-[#F4F4F5]">
              Поза иллюстрации
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_EXERCISE_POSES.map((poseKey) => {
                const active = pose === poseKey;
                return (
                  <button
                    key={poseKey}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPose(poseKey)}
                    className={`min-h-[56px] p-2 rounded-xl border flex items-center gap-2 text-left transition-colors ${
                      active
                        ? 'bg-[#1C1C22] border-[#DC2626] text-[#F4F4F5]'
                        : 'bg-[#16161A] border-[#24242A] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    <ExerciseIllustration
                      pose={poseKey}
                      primaryMuscles={primaryMuscles}
                      secondaryMuscles={secondaryMuscles}
                      size="sm"
                      className="w-10 h-10"
                    />
                    <span className="text-xs font-medium leading-tight line-clamp-2">
                      {EXERCISE_POSE_LABELS_RU[poseKey]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 safe-bottom">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#DC2626] hover:bg-[#EF4444] active:bg-[#991B1B] text-sm font-semibold text-[#F4F4F5] transition-colors"
            >
              {editingExercise ? 'Сохранить изменения' : 'Сохранить упражнение'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
