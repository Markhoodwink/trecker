import { useEffect, useState } from 'react';
import { Check, Minus, Plus, Trash2 } from 'lucide-react';
import type {
  ExerciseInputMode,
  RirValue,
  WorkoutSet,
} from '../../shared/types';
import { formatWeightKg } from '../lib/format';

export interface SetRowProps {
  index: number;
  set: WorkoutSet;
  inputMode: ExerciseInputMode;
  weightStep: number;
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

  const containerBorder = set.completed
    ? 'border-[#3F3F46]'
    : 'border-[#24242A]';

  return (
    <div
      className={`rounded-xl border bg-[#0C0C0F] p-2.5 transition-opacity ${containerBorder} ${
        set.isWarmup ? 'opacity-70' : ''
      }`}
    >
      {/* Верхняя строка: номер/разминка + статус + выполнение + удаление */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleWarmup}
          aria-label="Разминочный подход"
          aria-pressed={set.isWarmup}
          className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border text-sm font-semibold tabular-nums transition-colors ${
            set.isWarmup
              ? 'border-[#3F3F46] bg-[#24242A] text-[#F4F4F5]'
              : 'border-[#24242A] bg-[#16161A] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#F4F4F5]'
          }`}
        >
          {set.isWarmup ? 'Р' : index + 1}
        </button>

        <div className="min-w-0 flex-1">
          {set.isWarmup ? (
            <p className="text-xs leading-snug text-[#A1A1AA]">
              Разминка — не идёт в рабочий тоннаж
            </p>
          ) : (
            <p className="text-xs leading-snug text-[#71717A]">
              {set.completed ? 'Подход выполнен' : 'Рабочий подход'}
            </p>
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
          className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border transition-colors ${
            set.completed
              ? 'border-[#EF4444] bg-[#DC2626] text-[#F4F4F5]'
              : 'border-[#24242A] bg-[#16161A] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#F4F4F5]'
          }`}
        >
          <Check className="h-4 w-4" strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={onRemove}
          aria-label="Удалить подход"
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#24242A] bg-[#16161A] text-[#71717A] transition-colors hover:border-[#3F3F46] hover:text-[#F4F4F5]"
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
                <div className="text-xs font-medium text-[#A1A1AA]">
                  {weightLabel}
                </div>
                <div className="text-[11px] tabular-nums text-[#71717A]">
                  {weightUnit}
                </div>
              </div>

              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleWeightStep(-safeStep)}
                  aria-label={`Уменьшить вес на ${formatWeightKg(safeStep)} кг`}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#24242A] bg-[#16161A] text-[#F4F4F5] transition-colors hover:border-[#3F3F46]"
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
                  className="min-h-[44px] w-full min-w-0 rounded-lg border border-[#24242A] bg-[#16161A] px-2 text-center text-base font-medium tabular-nums text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#DC2626] focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => handleWeightStep(safeStep)}
                  aria-label={`Увеличить вес на ${formatWeightKg(safeStep)} кг`}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#24242A] bg-[#16161A] text-[#F4F4F5] transition-colors hover:border-[#3F3F46]"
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
                  className="flex min-h-[44px] items-center rounded-lg border border-[#24242A] bg-[#16161A] px-3 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#F4F4F5]"
                >
                  Убрать доп. вес
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#71717A]">
              Выполнение с собственным весом
            </span>
            <button
              type="button"
              onClick={() => setExtraWeightExpanded(true)}
              className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[#24242A] bg-[#16161A] px-3 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#F4F4F5]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              вес
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <div className="w-[78px] shrink-0">
            <div className="text-xs font-medium text-[#A1A1AA]">Повторы</div>
            <div className="text-[11px] text-[#71717A]">шт.</div>
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleRepsStep(-1)}
              aria-label="Уменьшить повторения на 1"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#24242A] bg-[#16161A] text-[#F4F4F5] transition-colors hover:border-[#3F3F46]"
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
              className="min-h-[44px] w-full min-w-0 rounded-lg border border-[#24242A] bg-[#16161A] px-2 text-center text-base font-medium tabular-nums text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#DC2626] focus:outline-none"
            />

            <button
              type="button"
              onClick={() => handleRepsStep(1)}
              aria-label="Увеличить повторения на 1"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#24242A] bg-[#16161A] text-[#F4F4F5] transition-colors hover:border-[#3F3F46]"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>

      {/* Выбор запаса повторений (RIR) */}
      <div className="mt-2.5 border-t border-[#1D1D22] pt-2">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#A1A1AA]">
            Запас (RIR)
          </span>
          <span className="text-[11px] tabular-nums text-[#71717A]">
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
                ? 'border-[#EF4444] bg-[#DC2626] text-[#F4F4F5]'
                : 'border-[#F4F4F5] bg-[#F4F4F5] text-[#09090B]';
            const inactiveClass =
              'border-[#24242A] bg-[#16161A] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#F4F4F5]';

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleSelectRir(option.value)}
                aria-pressed={isActive}
                className={`min-h-[44px] rounded-lg border text-sm font-semibold tabular-nums transition-colors ${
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
