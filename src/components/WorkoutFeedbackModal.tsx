import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ALL_MUSCLE_GROUPS,
  MUSCLE_LABELS_RU,
  type MuscleGroup,
  type Rating1To5,
  type WorkoutFeedback,
} from '../../shared/types';

export interface WorkoutFeedbackModalProps {
  isOpen: boolean;
  workoutTitle: string;
  initialFeedback?: WorkoutFeedback;
  onSave: (feedback: WorkoutFeedback) => void;
  onSkip: () => void;
  onClose: () => void;
}

const RATING_VALUES: readonly Rating1To5[] = [1, 2, 3, 4, 5];

function getActivePillClassName(value: Rating1To5): string {
  if (value <= 2) {
    return 'bg-[#7F1D1D]/35 border-[#EF4444] text-[#F4F4F5] font-semibold';
  }
  if (value === 3) {
    return 'bg-[#78350F]/35 border-[#F59E0B] text-[#F4F4F5] font-semibold';
  }
  return 'bg-[#14532D]/35 border-[#4ADE80] text-[#F4F4F5] font-semibold';
}

interface RatingPillRowProps {
  idPrefix: string;
  label: string;
  minLabel: string;
  maxLabel: string;
  value: Rating1To5;
  onChange: (next: Rating1To5) => void;
}

function RatingPillRow({
  idPrefix,
  label,
  minLabel,
  maxLabel,
  value,
  onChange,
}: RatingPillRowProps) {
  const labelId = `${idPrefix}-label`;

  return (
    <div className="space-y-2" role="group" aria-labelledby={labelId}>
      <div className="flex items-baseline justify-between gap-2">
        <span id={labelId} className="text-sm font-medium text-[#F4F4F5]">
          {label}
        </span>
        <span className="text-[11px] text-[#A1A1AA] truncate">
          1 — {minLabel}, 5 — {maxLabel}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {RATING_VALUES.map((num) => {
          const active = value === num;
          return (
            <button
              key={num}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(num)}
              className={`min-h-[44px] rounded-xl border text-sm tabular-nums transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5] ${
                active
                  ? getActivePillClassName(num)
                  : 'bg-[#131317] border-[#26262F] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-[#3F3F46]'
              }`}
            >
              {num}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WorkoutFeedbackModal({
  isOpen,
  workoutTitle,
  initialFeedback,
  onSave,
  onSkip,
  onClose,
}: WorkoutFeedbackModalProps) {
  const [energyLevel, setEnergyLevel] = useState<Rating1To5>(3);
  const [sessionFeel, setSessionFeel] = useState<Rating1To5>(3);
  const [bodyReadiness, setBodyReadiness] = useState<Rating1To5>(3);
  const [selectedMuscles, setSelectedMuscles] = useState<MuscleGroup[]>([]);
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setEnergyLevel(initialFeedback?.energyLevel ?? 3);
    setSessionFeel(initialFeedback?.sessionFeel ?? 3);
    setBodyReadiness(initialFeedback?.bodyReadiness ?? 3);
    setSelectedMuscles(
      initialFeedback?.painOrTightMuscles ? [...initialFeedback.painOrTightMuscles] : [],
    );
    setNote(initialFeedback?.note ?? '');
  }, [isOpen, initialFeedback, workoutTitle]);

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

  if (!isOpen) return null;

  const toggleMuscle = (muscle: MuscleGroup) => {
    setSelectedMuscles((prev) =>
      prev.includes(muscle)
        ? prev.filter((item) => item !== muscle)
        : [...prev, muscle],
    );
  };

  const handleSave = () => {
    const trimmedNote = note.trim();
    const feedback: WorkoutFeedback = {
      energyLevel,
      sessionFeel,
      bodyReadiness,
      submittedAt: new Date().toISOString(),
    };
    if (selectedMuscles.length > 0) {
      feedback.painOrTightMuscles = selectedMuscles;
    }
    if (trimmedNote.length > 0) {
      feedback.note = trimmedNote;
    }
    onSave(feedback);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-feedback-title"
    >
      <div
        className="sheet-panel border-t sm:border border-[#26262F] rounded-t-3xl sm:rounded-2xl max-h-[90vh] w-full max-w-lg flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="w-10 h-1 rounded-full bg-[#3F3F46] mx-auto mt-2.5 mb-1 sm:hidden shrink-0"
          aria-hidden="true"
        />

        <div className="px-4 pt-2 pb-3 border-b border-[#26262F] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="workout-feedback-title"
              className="text-base font-semibold text-[#F4F4F5] truncate"
            >
              Как прошла тренировка
            </h2>
            {workoutTitle && (
              <p className="text-xs text-[#A1A1AA] truncate mt-0.5">
                {workoutTitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="min-w-[44px] min-h-[44px] -my-1 -mr-1 rounded-xl flex items-center justify-center text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1B1B21] transition-colors shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto overscroll-contain">
          <RatingPillRow
            idPrefix="wf-energy"
            label="Силы"
            minLabel="мало"
            maxLabel="много"
            value={energyLevel}
            onChange={setEnergyLevel}
          />
          <RatingPillRow
            idPrefix="wf-session"
            label="Как прошла"
            minLabel="тяжело"
            maxLabel="отлично"
            value={sessionFeel}
            onChange={setSessionFeel}
          />
          <RatingPillRow
            idPrefix="wf-body"
            label="Ощущения тела"
            minLabel="тянет/болит"
            maxLabel="свежо"
            value={bodyReadiness}
            onChange={setBodyReadiness}
          />

          <div className="space-y-2 pt-1">
            <div className="text-xs font-medium text-[#A1A1AA]">
              Где тянет или забито (необязательно)
            </div>
            <div className="flex flex-wrap gap-2">
              {ALL_MUSCLE_GROUPS.map((muscle) => {
                const active = selectedMuscles.includes(muscle);
                return (
                  <button
                    key={muscle}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleMuscle(muscle)}
                    className={`min-h-[44px] px-3 rounded-full border text-xs font-medium transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5] ${
                      active
                        ? 'bg-[#7F1D1D]/30 border-[#EF4444]/80 text-[#F4F4F5]'
                        : 'bg-[#131317] border-[#26262F] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-[#3F3F46]'
                    }`}
                  >
                    {MUSCLE_LABELS_RU[muscle]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="workout-feedback-note"
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Заметка (необязательно)
            </label>
            <input
              id="workout-feedback-note"
              type="text"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={300}
              placeholder="Короткая заметка (необязательно)"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#09090B] border border-[#26262F] text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#52525B]"
            />
          </div>
        </div>

        <div className="border-t border-[#26262F] bg-[#15151A] px-4 py-3 safe-bottom shrink-0 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onSkip}
            className="btn-tactile-secondary min-h-[48px] px-5 rounded-xl text-sm font-medium shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
          >
            Пропустить
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="btn-tactile-primary min-h-[48px] flex-1 px-4 rounded-xl text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5]"
          >
            Сохранить
          </button>
        </div>
      </div>
    </div>
  );
}
