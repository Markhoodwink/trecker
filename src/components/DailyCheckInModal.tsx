import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  ALL_MUSCLE_GROUPS,
  MUSCLE_LABELS_RU,
  type DailyCheckIn,
  type MuscleGroup,
  type Rating1To5,
} from '../../shared/types';
import { generateId } from '../lib/format';

export interface DailyCheckInModalProps {
  isOpen: boolean;
  dateKey: string;
  existingCheckIn: DailyCheckIn | null;
  onSave: (checkIn: DailyCheckIn) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

const RATING_VALUES: readonly Rating1To5[] = [1, 2, 3, 4, 5];

function getActivePillClassName(value: Rating1To5, invert?: boolean): string {
  const effective = invert ? ((6 - value) as Rating1To5) : value;
  if (effective <= 2) {
    return 'bg-[#7F1D1D]/35 border-[#EF4444] text-[#F4F4F5] font-semibold';
  }
  if (effective === 3) {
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
  invert?: boolean;
  onChange: (next: Rating1To5) => void;
}

function RatingPillRow({
  idPrefix,
  label,
  minLabel,
  maxLabel,
  value,
  invert = false,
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
                  ? getActivePillClassName(num, invert)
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

export function DailyCheckInModal({
  isOpen,
  dateKey,
  existingCheckIn,
  onSave,
  onDelete,
  onClose,
}: DailyCheckInModalProps) {
  const [date, setDate] = useState<string>(dateKey);
  const [energyLevel, setEnergyLevel] = useState<Rating1To5>(3);
  const [bodyFeel, setBodyFeel] = useState<Rating1To5>(3);
  const [sorenessLevel, setSorenessLevel] = useState<Rating1To5>(3);
  const [soreMuscles, setSoreMuscles] = useState<MuscleGroup[]>([]);
  const [note, setNote] = useState<string>('');
  const [dateError, setDateError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setDate(existingCheckIn?.date ?? dateKey);
    setEnergyLevel(existingCheckIn?.energyLevel ?? 3);
    setBodyFeel(existingCheckIn?.bodyFeel ?? 3);
    setSorenessLevel(existingCheckIn?.sorenessLevel ?? 3);
    setSoreMuscles(existingCheckIn?.soreMuscles ? [...existingCheckIn.soreMuscles] : []);
    setNote(existingCheckIn?.note ?? '');
    setDateError(null);
    setConfirmDelete(false);
  }, [isOpen, dateKey, existingCheckIn]);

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
    setSoreMuscles((prev) =>
      prev.includes(muscle)
        ? prev.filter((item) => item !== muscle)
        : [...prev, muscle],
    );
  };

  const handleSave = () => {
    const trimmedDate = date.trim();
    if (!trimmedDate) {
      setDateError('Выбери дату записи');
      return;
    }

    const trimmedNote = note.trim();
    const checkIn: DailyCheckIn = {
      id: existingCheckIn?.id ?? generateId(),
      date: trimmedDate,
      energyLevel,
      bodyFeel,
      sorenessLevel,
      updatedAt: new Date().toISOString(),
    };
    if (soreMuscles.length > 0) {
      checkIn.soreMuscles = soreMuscles;
    }
    if (trimmedNote.length > 0) {
      checkIn.note = trimmedNote;
    }
    onSave(checkIn);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-checkin-title"
    >
      <div
        className="sheet-panel border-t sm:border border-[#26262F] rounded-t-3xl sm:rounded-2xl max-h-[90vh] w-full max-w-lg flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="w-10 h-1 rounded-full bg-[#3F3F46] mx-auto mt-2.5 mb-1 sm:hidden shrink-0"
          aria-hidden="true"
        />

        <div className="px-4 pt-2 pb-3 border-b border-[#26262F] flex items-center justify-between gap-3 shrink-0">
          <h2
            id="daily-checkin-title"
            className="text-base font-semibold text-[#F4F4F5] truncate"
          >
            Самочувствие за день
          </h2>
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
          <div className="space-y-1.5">
            <label
              htmlFor="daily-checkin-date"
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Дата
            </label>
            <input
              id="daily-checkin-date"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setDateError(null);
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#09090B] border border-[#26262F] text-base text-[#F4F4F5] tabular-nums focus:outline-none focus:border-[#52525B]"
            />
            {dateError && (
              <p role="alert" className="text-xs text-[#EF4444]">
                {dateError}
              </p>
            )}
          </div>

          <RatingPillRow
            idPrefix="dc-energy"
            label="Силы сегодня"
            minLabel="мало"
            maxLabel="много"
            value={energyLevel}
            onChange={setEnergyLevel}
          />
          <RatingPillRow
            idPrefix="dc-body"
            label="Ощущения тела"
            minLabel="тяжело"
            maxLabel="свежо"
            value={bodyFeel}
            onChange={setBodyFeel}
          />
          <RatingPillRow
            idPrefix="dc-soreness"
            label="Забитость / крепатура"
            minLabel="свежий"
            maxLabel="сильно забито"
            value={sorenessLevel}
            invert
            onChange={setSorenessLevel}
          />

          <div className="space-y-2 pt-1">
            <div className="text-xs font-medium text-[#A1A1AA]">
              Какие мышцы особенно забиты (необязательно)
            </div>
            <div className="flex flex-wrap gap-2">
              {ALL_MUSCLE_GROUPS.map((muscle) => {
                const active = soreMuscles.includes(muscle);
                return (
                  <button
                    key={muscle}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleMuscle(muscle)}
                    className={`min-h-[44px] px-3 rounded-full border text-xs font-medium transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5] ${
                      active
                        ? 'bg-[#78350F]/30 border-[#F59E0B]/80 text-[#F4F4F5]'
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
              htmlFor="daily-checkin-note"
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Заметка (необязательно)
            </label>
            <input
              id="daily-checkin-note"
              type="text"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={300}
              placeholder="Короткая заметка (необязательно)"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#09090B] border border-[#26262F] text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#52525B]"
            />
          </div>
        </div>

        <div className="border-t border-[#26262F] bg-[#15151A] px-4 py-3 safe-bottom shrink-0 space-y-2">
          <button
            type="button"
            onClick={handleSave}
            className="btn-tactile-primary min-h-[48px] w-full px-4 rounded-xl text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5]"
          >
            Сохранить
          </button>

          {existingCheckIn && onDelete && (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="btn-tactile-secondary min-h-[44px] flex-1 px-3 rounded-xl text-xs font-medium focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(existingCheckIn.id)}
                  className="min-h-[44px] flex-1 px-3 rounded-xl border border-[#991B1B] bg-[#7F1D1D]/30 text-xs font-semibold text-[#EF4444] hover:bg-[#7F1D1D]/45 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EF4444]"
                >
                  Подтвердить удаление
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] w-full px-3 rounded-xl text-xs font-medium text-[#A1A1AA] hover:text-[#EF4444] hover:bg-[#1B1B21] flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Удалить запись</span>
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
