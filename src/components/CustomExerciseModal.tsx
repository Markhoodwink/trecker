import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  ALL_EXERCISE_POSES,
  ALL_MUSCLE_GROUPS,
  EXERCISE_INPUT_MODE_LABELS_RU,
  EXERCISE_POSE_LABELS_RU,
  MUSCLE_LABELS_RU,
  normalizeExercisePose,
  type CanonicalExercisePose,
  type CustomExercise,
  type ExerciseInputMode,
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

type PoseCategory = 'all' | 'legs' | 'push' | 'pull' | 'arms_core';

const POSE_CATEGORIES: { id: PoseCategory; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'legs', label: 'Ноги' },
  { id: 'push', label: 'Жим' },
  { id: 'pull', label: 'Тяги' },
  { id: 'arms_core', label: 'Руки и пресс' },
];

const POSE_CATEGORY_MAP: Record<Exclude<PoseCategory, 'all'>, readonly CanonicalExercisePose[]> = {
  legs: [
    'squat_back',
    'squat_front',
    'hack_squat',
    'leg_press',
    'bulgarian_split_squat',
    'lunge_dumbbell',
    'romanian_deadlift',
    'deadlift',
    'leg_extension',
    'leg_curl_lying',
    'leg_curl_seated',
    'hip_thrust',
    'calf_raise_standing',
    'calf_raise_seated',
  ],
  push: [
    'bench_barbell',
    'bench_dumbbell',
    'incline_bench',
    'fly_cable',
    'pushup',
    'dip',
    'ohp_barbell',
    'ohp_dumbbell',
    'lateral_raise',
    'rear_delt_fly',
  ],
  pull: [
    'pullup',
    'pulldown_wide',
    'row_barbell',
    'row_dumbbell',
    'row_cable',
    'back_extension',
  ],
  arms_core: [
    'curl_barbell',
    'curl_dumbbell',
    'hammer_curl',
    'tricep_pushdown',
    'tricep_overhead',
    'skullcrusher',
    'wrist_curl',
    'plank',
    'crunch',
    'hanging_leg_raise',
  ],
};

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
  const [pose, setPose] = useState<CanonicalExercisePose>('bench_barbell');
  const [poseCategory, setPoseCategory] = useState<PoseCategory>('all');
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
      setPose(normalizeExercisePose(editingExercise.pose));
    } else {
      setName('');
      setInputMode('weighted');
      setEquipmentLabel('');
      setDefaultWeightStep(2.5);
      setPrimaryMuscles(['chest']);
      setSecondaryMuscles([]);
      setPose('bench_barbell');
    }
    setPoseCategory('all');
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

  const visiblePoses = useMemo<readonly CanonicalExercisePose[]>(
    () => (poseCategory === 'all' ? ALL_EXERCISE_POSES : POSE_CATEGORY_MAP[poseCategory]),
    [poseCategory],
  );

  if (!isOpen) return null;

  const togglePrimary = (muscle: MuscleGroup) => {
    setError(null);
    setPrimaryMuscles((prev) =>
      prev.includes(muscle) ? prev.filter((m) => m !== muscle) : [...prev, muscle],
    );
    setSecondaryMuscles((prev) => prev.filter((m) => m !== muscle));
  };

  const toggleSecondary = (muscle: MuscleGroup) => {
    if (primaryMuscles.includes(muscle)) return;
    setSecondaryMuscles((prev) =>
      prev.includes(muscle) ? prev.filter((m) => m !== muscle) : [...prev, muscle],
    );
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Укажи название упражнения.');
      return;
    }
    if (primaryMuscles.length === 0) {
      setError('Выбери хотя бы одну основную мышечную группу.');
      return;
    }

    const exercise: CustomExercise = {
      id: editingExercise ? editingExercise.id : generateId(),
      name: trimmedName,
      inputMode,
      equipmentLabel: equipmentLabel.trim() || 'Без уточнения',
      defaultWeightStep,
      primaryMuscles,
      secondaryMuscles: secondaryMuscles.filter((m) => !primaryMuscles.includes(m)),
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
        className="sheet-panel w-full sm:max-w-lg max-h-[92vh] border-t sm:border border-[#26262E] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-[#3F3F46]" />
        </div>
        <div className="px-4 py-3 border-b border-[#26262E] flex items-center justify-between gap-2 shrink-0">
          <h2 id="custom-exercise-modal-title" className="text-base font-semibold text-[#F4F4F5] truncate">
            {editingExercise ? 'Редактировать упражнение' : 'Своё упражнение'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="btn-tactile-secondary min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#D4D4D8]"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* Предпросмотр иллюстрации */}
          <div className="card-elevated rounded-2xl p-3.5 flex items-center gap-4">
            <ExerciseIllustration
              pose={pose}
              primaryMuscles={primaryMuscles}
              secondaryMuscles={secondaryMuscles}
              size="xl"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-sm font-semibold text-[#F4F4F5] line-clamp-2 leading-snug">
                {name.trim() || 'Новое упражнение'}
              </div>
              <div className="text-xs text-[#A1A1AA]">
                Поза: <span className="text-[#D4D4D8]">{EXERCISE_POSE_LABELS_RU[pose]}</span>
              </div>
              <div className="text-xs text-[#A1A1AA]">
                Основная: <span className="text-[#EF4444] font-medium">{primarySummary}</span>
              </div>
              {secondarySummary && (
                <div className="text-xs text-[#A1A1AA]">
                  Доп.: <span className="text-[#F59E0B] font-medium">{secondarySummary}</span>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div role="alert" className="px-3.5 py-2.5 rounded-xl bg-[#7F1D1D]/25 border border-[#991B1B] text-sm text-[#F4F4F5]">
              {error}
            </div>
          )}

          {/* Название */}
          <div className="space-y-1.5">
            <label htmlFor="custom-ex-name" className="block text-sm font-semibold text-[#F4F4F5]">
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
              className="card-inset w-full min-h-[44px] px-3.5 rounded-xl text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#EF4444]"
            />
          </div>

          {/* Режим ввода */}
          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-[#F4F4F5]">Режим ввода</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#111115] border border-[#26262E]">
              {INPUT_MODES.map((mode) => {
                const active = inputMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setInputMode(mode)}
                    className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold transition-colors ${
                      active ? 'btn-tactile-primary' : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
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
            <label htmlFor="custom-ex-equipment" className="block text-sm font-semibold text-[#F4F4F5]">
              Оборудование
            </label>
            <input
              id="custom-ex-equipment"
              type="text"
              value={equipmentLabel}
              onChange={(e) => setEquipmentLabel(e.target.value)}
              placeholder="Штанга, гантели, блок, тренажёр"
              className="card-inset w-full min-h-[44px] px-3.5 rounded-xl text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#EF4444]"
            />
          </div>

          {/* Шаг веса */}
          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-[#F4F4F5]">Шаг веса (кг)</span>
            <div className="grid grid-cols-4 gap-2">
              {WEIGHT_STEPS.map((step) => {
                const active = defaultWeightStep === step;
                return (
                  <button
                    key={step}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDefaultWeightStep(step)}
                    className={`min-h-[44px] rounded-xl text-sm font-semibold tabular-nums ${
                      active ? 'btn-tactile-primary' : 'btn-tactile-secondary text-[#A1A1AA]'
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
            <span className="block text-sm font-semibold text-[#F4F4F5]">Основные мышцы</span>
            <div className="flex flex-wrap gap-2">
              {ALL_MUSCLE_GROUPS.map((muscle) => {
                const active = primaryMuscles.includes(muscle);
                return (
                  <button
                    key={muscle}
                    type="button"
                    aria-pressed={active}
                    onClick={() => togglePrimary(muscle)}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold ${
                      active ? 'btn-tactile-primary' : 'btn-tactile-secondary text-[#A1A1AA]'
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
            <span className="block text-sm font-semibold text-[#F4F4F5]">Второстепенные мышцы</span>
            <div className="flex flex-wrap gap-2">
              {ALL_MUSCLE_GROUPS.filter((muscle) => !primaryMuscles.includes(muscle)).map((muscle) => {
                const active = secondaryMuscles.includes(muscle);
                return (
                  <button
                    key={muscle}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSecondary(muscle)}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold ${
                      active
                        ? 'bg-[#7F1D1D] border-t border-t-[#EF4444]/20 border-b-[3px] border-b-[#450A0A] text-[#F4F4F5]'
                        : 'btn-tactile-secondary text-[#A1A1AA]'
                    }`}
                  >
                    {MUSCLE_LABELS_RU[muscle]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Поза иллюстрации */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#F4F4F5]">Поза иллюстрации</span>
              <span className="text-xs text-[#A1A1AA] tabular-nums">{visiblePoses.length} из {ALL_EXERCISE_POSES.length}</span>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {POSE_CATEGORIES.map((cat) => {
                const active = poseCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPoseCategory(cat.id)}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold shrink-0 whitespace-nowrap ${
                      active ? 'btn-tactile-primary' : 'btn-tactile-secondary text-[#A1A1AA]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {visiblePoses.map((poseKey) => {
                const active = pose === poseKey;
                return (
                  <button
                    key={poseKey}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPose(poseKey)}
                    className={`min-h-[58px] p-2 rounded-xl border flex items-center gap-2 text-left transition-colors ${
                      active
                        ? 'bg-[#1B1B21] border-[#EF4444] text-[#F4F4F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                        : 'bg-[#131317] border-[#26262E] text-[#A1A1AA] hover:text-[#F4F4F5]'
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
            <button type="submit" className="btn-tactile-primary w-full min-h-[48px] rounded-xl text-sm font-semibold">
              {editingExercise ? 'Сохранить изменения' : 'Сохранить упражнение'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
