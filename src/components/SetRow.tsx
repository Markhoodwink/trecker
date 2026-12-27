import { useEffect, useState } from 'react';
import { Check, Minus, Plus, Trash2, Trophy } from 'lucide-react';
import type {
  ExerciseInputMode,
  RirValue,
  WorkoutSet,
} from '../../shared/types';
import type { PersonalRecordCheck } from '../lib/analytics';
import { formatWeightKg } from '../lib/format';

export interface SetRowProps {
  index: number;
  set: WorkoutSet;
  inputMode: ExerciseInputMode;
  weightStep: number;
  prStatus?: PersonalRecordCheck;
  onChange: (updated: WorkoutSet) => void;
  onRemove: () => void;
}

const RIR_OPTIONS: Array<{ value: RirValue; label: string }> = [
  { value: 0, label: '0' },
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4+' },
];

const STEPPER_BTN =
  'btn-tactile-secondary flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#F4F4F5]';
const NUMERIC_INPUT =
  'min-h-[44px] w-full min-w-0 rounded-xl border border-[#26262E] bg-[#101014] px-2 text-center text-base font-semibold tabular-nums text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:border-[#EF4444] focus:outline-none';

function roundWeight(value: number): number {
  const clamped = Math.max(0, value);
  return Math.round(clamped * 100) / 100;
}

function parseDecimalInput(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (normalized === '') return 0;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return roundWeight(parsed);
}

function parseRepsInput(raw: string): number | null {
  const normalized = raw.trim();
  if (normalized === '') return 0;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed);
}

export function SetRow({
  index,
  set,
  inputMode,
  weightStep,
  prStatus,
  onChange,
  onRemove,
}: SetRowProps) {
  const safeStep = weightStep > 0 ? weightStep : 2.5;
  const [weightText, setWeightText] = useState<string>(() =>
    formatWeightKg(set.weightKg),
  );
  const [repsText, setRepsText] = useState<string>(() =>
    String(Math.max(0, Math.round(set.reps))),
  );
  const [extraWeightExpanded, setExtraWeightExpanded] = useState<boolean>(
    () => inputMode === 'bodyweight' && set.weightKg > 0,
  );

  useEffect(() => {
    const parsedLocal = parseDecimalInput(weightText);
    if (parsedLocal === null || Math.abs(parsedLocal - set.weightKg) > 0.001) {
      setWeightText(formatWeightKg(set.weightKg));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set.weightKg]);

  useEffect(() => {
    const parsedLocal = parseRepsInput(repsText);
    if (parsedLocal === null || parsedLocal !== set.reps) {
      setRepsText(String(Math.max(0, Math.round(set.reps))));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set.reps]);

  useEffect(() => {
    if (inputMode === 'bodyweight' && set.weightKg > 0) {
      setExtraWeightExpanded(true);
    }
  }, [inputMode, set.weightKg]);

  const showWeightControl =
    inputMode === 'weighted' ||
    inputMode === 'assisted' ||
    extraWeightExpanded ||
    set.weightKg > 0;

  const weightLabel =
    inputMode === 'assisted'
      ? 'Противовес'
      : inputMode === 'bodyweight'
        ? 'Доп. вес'
        : 'Вес';

  const weightUnit =
    inputMode === 'assisted'
      ? '−кг'
      : inputMode === 'bodyweight'
        ? '+кг'
        : 'кг';

  const handleWeightStep = (delta: number) => {
    const next = roundWeight(set.weightKg + delta);
    setWeightText(formatWeightKg(next));
    onChange({ ...set, weightKg: next });
  };

  const handleWeightInputChange = (raw: string) => {
    setWeightText(raw);
    const parsed = parseDecimalInput(raw);
    if (parsed !== null) {
      onChange({ ...set, weightKg: parsed });
    }
  };

  const handleWeightBlur = () => {
    const parsed = parseDecimalInput(weightText);
    const next = parsed ?? set.weightKg;
    setWeightText(formatWeightKg(next));
    if (next !== set.weightKg) {
      onChange({ ...set, weightKg: next });
    }
  };

  const handleRepsStep = (delta: number) => {
    const next = Math.max(0, Math.round(set.reps + delta));
    setRepsText(String(next));
    onChange({ ...set, reps: next });
  };

  const handleRepsInputChange = (raw: string) => {
    setRepsText(raw);
    const parsed = parseRepsInput(raw);
    if (parsed !== null) {
      onChange({ ...set, reps: parsed });
    }
  };

  const handleRepsBlur = () => {
    const parsed = parseRepsInput(repsText);
    const next = parsed ?? set.reps;
    setRepsText(String(next));
    if (next !== set.reps) {
      onChange({ ...set, reps: next });
    }
  };

  const handleHideExtraWeight = () => {
    setExtraWeightExpanded(false);
    setWeightText('0');
    if (set.weightKg !== 0) {
      onChange({ ...set, weightKg: 0 });
    }
  };

  const handleToggleWarmup = () => {
    onChange({ ...set, isWarmup: !set.isWarmup });
  };

  const handleToggleCompleted = () => {
    onChange({ ...set, completed: !set.completed });
  };

  const handleSelectRir = (rir: RirValue) => {
    onChange({ ...set, rir });
  };

  return (
    <div
      className={`card-inset rounded-xl p-3 transition-opacity ${
        set.completed ? 'border-[#3F3F46]' : ''
      } ${set.isWarmup ? 'opacity-70' : ''}`}
    >
      {/* Верхняя строка: номер/разминка + статус + выполнение + удаление */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleWarmup}
          aria-label="Разминочный подход"
          aria-pressed={set.isWarmup}
          className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-sm font-semibold tabular-nums transition-transform active:translate-y-[2px] ${
            set.isWarmup
              ? 'border-x border-t border-b-[3px] border-x-[#3F3F46] border-t-white/15 border-b-[#131317] bg-[#3F3F46] text-[#F4F4F5] active:border-b-[1px]'
              : 'btn-tactile-secondary text-[#A1A1AA] hover:text-[#F4F4F5]'
          }`}
        >
          {set.isWarmup ? 'Р' : index + 1}
        </button>

        <div className="min-w-0 flex-1 flex flex-wrap items-center gap-1.5">
          {set.isWarmup ? (
            <p className="text-xs leading-snug text-[#D4D4D8]">
              Разминка — не идёт в рабочий тоннаж
            </p>
          ) : (
            <>
              <p
                className={`text-xs leading-snug ${
                  set.completed ? 'font-medium text-[#D4D4D8]' : 'text-[#A1A1AA]'
                }`}
              >
                {set.completed ? 'Подход выполнен' : 'Рабочий подход'}
              </p>
              {prStatus?.isPR && set.completed && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/55 bg-[#7F1D1D]/45 px-2 py-0.5 text-[10px] font-semibold leading-none text-[#FDE68A]">
                  <Trophy size={11} strokeWidth={2} className="text-[#F59E0B] shrink-0" aria-hidden="true" />
                  Рекорд
                </span>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleCompleted}
          aria-label={
            set.completed
              ? 'Снять отметку выполнения'
              : 'Отметить подход выполненным'
          }
          aria-pressed={set.completed}
          className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl ${
            set.completed
              ? 'btn-tactile-primary'
              : 'btn-tactile-secondary text-[#A1A1AA] hover:text-[#F4F4F5]'
          }`}
        >
          <Check className="h-4 w-4" strokeWidth={2.25} />
        </button>

        <button
          type="button"
          onClick={onRemove}
          aria-label="Удалить подход"
          className="btn-tactile-secondary flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#F4F4F5]"
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      {/* Поля ввода с кнопками шага */}
      <div className="mt-2.5 space-y-2">
        {showWeightControl ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="w-[78px] shrink-0">
                <div className="text-xs font-medium text-[#D4D4D8]">
                  {weightLabel}
                </div>
                <div className="text-[11px] tabular-nums text-[#A1A1AA]">
                  {weightUnit}
                </div>
              </div>

              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleWeightStep(-safeStep)}
                  aria-label={`Уменьшить вес на ${formatWeightKg(safeStep)} кг`}
                  className={STEPPER_BTN}
                >
                  <Minus className="h-4 w-4" strokeWidth={1.75} />
                </button>

                <input
                  type="text"
                  inputMode="decimal"
                  value={weightText}
                  onChange={(e) => handleWeightInputChange(e.target.value)}
                  onBlur={handleWeightBlur}
                  aria-label={`${weightLabel}, ${weightUnit}`}
                  className={NUMERIC_INPUT}
                />

                <button
                  type="button"
                  onClick={() => handleWeightStep(safeStep)}
                  aria-label={`Увеличить вес на ${formatWeightKg(safeStep)} кг`}
                  className={STEPPER_BTN}
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>
            {inputMode === 'bodyweight' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleHideExtraWeight}
                  className="btn-tactile-secondary flex min-h-[44px] items-center rounded-xl px-3 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
                >
                  Убрать доп. вес
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#A1A1AA]">
              Выполнение с собственным весом
            </span>
            <button
              type="button"
              onClick={() => setExtraWeightExpanded(true)}
              className="btn-tactile-secondary flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-xs font-medium text-[#D4D4D8] hover:text-[#F4F4F5]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              вес
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <div className="w-[78px] shrink-0">
            <div className="text-xs font-medium text-[#D4D4D8]">Повторы</div>
            <div className="text-[11px] text-[#A1A1AA]">шт.</div>
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleRepsStep(-1)}
              aria-label="Уменьшить повторения на 1"
              className={STEPPER_BTN}
            >
              <Minus className="h-4 w-4" strokeWidth={1.75} />
            </button>

            <input
              type="text"
              inputMode="numeric"
              value={repsText}
              onChange={(e) => handleRepsInputChange(e.target.value)}
              onBlur={handleRepsBlur}
              aria-label="Количество повторений"
              className={NUMERIC_INPUT}
            />

            <button
              type="button"
              onClick={() => handleRepsStep(1)}
              aria-label="Увеличить повторения на 1"
              className={STEPPER_BTN}
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      {/* Выбор запаса повторений (RIR) */}
      <div className="mt-2.5 border-t border-[#26262E] pt-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#D4D4D8]">
            Запас (RIR)
          </span>
          <span className="text-[11px] tabular-nums text-[#A1A1AA]">
            0 — отказ
          </span>
        </div>

        <div
          className="grid grid-cols-5 gap-1.5"
          role="group"
          aria-label="Запас повторений (RIR)"
        >
          {RIR_OPTIONS.map((option) => {
            const isActive = set.rir === option.value;
            const activeClass =
              option.value === 0
                ? 'btn-tactile-primary'
                : 'border-x border-t border-b-[3px] border-x-[#D4D4D8] border-t-white/60 border-b-[#A1A1AA] bg-[#F4F4F5] text-[#09090B] transition-transform active:translate-y-[2px] active:border-b-[1px]';
            const inactiveClass =
              'btn-tactile-secondary text-[#A1A1AA] hover:text-[#F4F4F5]';

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleSelectRir(option.value)}
                aria-pressed={isActive}
                className={`min-h-[44px] rounded-xl text-sm font-semibold tabular-nums ${
                  isActive ? activeClass : inactiveClass
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
