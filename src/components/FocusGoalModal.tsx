import { useEffect, useState } from 'react';
import { Minus, Plus, Target, X } from 'lucide-react';
import {
  ALL_MUSCLE_GROUPS,
  MUSCLE_LABELS_RU,
  type FocusTargetId,
  type TrainingFocusGoal,
} from '../../shared/types';
import { getDefaultWeeklySetTarget } from '../lib/focusGoal';

export interface FocusGoalModalProps {
  isOpen: boolean;
  currentGoal?: TrainingFocusGoal;
  preselectedTarget?: FocusTargetId | null;
  onSave: (goal: TrainingFocusGoal) => void;
  onClose: () => void;
}

const QUICK_TARGETS: Array<{ id: FocusTargetId; label: string }> = [
  { id: 'legs', label: 'Ноги' },
  { id: 'chest', label: 'Грудь' },
  { id: 'back', label: 'Спина' },
  { id: 'shoulders', label: 'Плечи' },
  { id: 'arms', label: 'Руки' },
  { id: 'upper_push', label: 'Жимовые' },
  { id: 'upper_pull', label: 'Тяговые' },
];

const PERIOD_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: 4, label: '4 нед.' },
  { value: 6, label: '6 нед.' },
  { value: 8, label: '8 нед.' },
  { value: 12, label: '12 нед.' },
  { value: null, label: 'Без срока' },
];

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function FocusGoalModal({
  isOpen,
  currentGoal,
  preselectedTarget,
  onSave,
  onClose,
}: FocusGoalModalProps) {
  const [mode, setMode] = useState<'maintenance' | 'focus'>('maintenance');
  const [target, setTarget] = useState<FocusTargetId>('legs');
  const [periodWeeks, setPeriodWeeks] = useState<number | null>(6);
  const [weeklySetTarget, setWeeklySetTarget] = useState<number>(14);

  useEffect(() => {
    if (!isOpen) return;
    if (preselectedTarget && preselectedTarget !== 'maintenance') {
      setMode('focus');
      setTarget(preselectedTarget);
      setPeriodWeeks(currentGoal?.periodWeeks ?? 6);
      setWeeklySetTarget(getDefaultWeeklySetTarget(preselectedTarget));
      return;
    }
    if (currentGoal && currentGoal.target !== 'maintenance') {
      setMode('focus');
      setTarget(currentGoal.target);
      setPeriodWeeks(currentGoal.periodWeeks ?? null);
      setWeeklySetTarget(
        currentGoal.weeklySetTarget ?? getDefaultWeeklySetTarget(currentGoal.target),
      );
      return;
    }
    setMode('maintenance');
    setTarget('legs');
    setPeriodWeeks(6);
    setWeeklySetTarget(14);
  }, [isOpen, currentGoal, preselectedTarget]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelectTarget = (nextTarget: FocusTargetId) => {
    setTarget(nextTarget);
    setWeeklySetTarget(getDefaultWeeklySetTarget(nextTarget) || 12);
  };

  const handleSave = () => {
    const now = new Date();
    const nowIso = now.toISOString();

    if (mode === 'maintenance') {
      onSave({
        target: 'maintenance',
        periodWeeks: null,
        startedAt: nowIso,
        endsAt: null,
        updatedAt: nowIso,
      });
      onClose();
      return;
    }

    const endsAt =
      periodWeeks !== null
        ? new Date(now.getTime() + periodWeeks * WEEK_MS).toISOString()
        : null;

    onSave({
      target,
      periodWeeks,
      startedAt: nowIso,
      endsAt,
      weeklySetTarget,
      updatedAt: nowIso,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-goal-modal-title"
    >
      <div
        className="sheet-panel border-t sm:border border-[#26262E] rounded-t-3xl sm:rounded-2xl max-h-[90vh] w-full max-w-lg flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="w-10 h-1 rounded-full bg-[#3F3F46] mx-auto mt-2.5 mb-1 sm:hidden shrink-0"
          aria-hidden="true"
        />

        <div className="px-4 pt-2 pb-3 border-b border-[#26262F] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Target size={18} strokeWidth={2} className="text-[#EF4444] shrink-0" aria-hidden="true" />
            <h2
              id="focus-goal-modal-title"
              className="text-base font-semibold text-[#F4F4F5] truncate"
            >
              Цель периода
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1B1B21] transition-colors shrink-0"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto overscroll-contain">
          {/* Переключатель режима */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#111114] border border-[#24242A]">
            <button
              type="button"
              aria-pressed={mode === 'maintenance'}
              onClick={() => setMode('maintenance')}
              className={`min-h-[44px] rounded-lg px-2 text-xs sm:text-sm font-medium transition-colors ${
                mode === 'maintenance'
                  ? 'bg-[#26262F] text-[#F4F4F5] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Поддержание
            </button>
            <button
              type="button"
              aria-pressed={mode === 'focus'}
              onClick={() => setMode('focus')}
              className={`min-h-[44px] rounded-lg px-2 text-xs sm:text-sm font-medium transition-colors ${
                mode === 'focus'
                  ? 'bg-[#DC2626] text-[#F4F4F5] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Акцент на период
            </button>
          </div>

          {mode === 'maintenance' ? (
            <div className="card-inset rounded-xl p-3.5 text-xs text-[#A1A1AA] leading-relaxed">
              В режиме поддержания рекомендации распределяются ровно по всем готовым мышцам без приоритета на одну группу. Переключись на «Акцент на период», если хочешь сделать упор на отстающую зону.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Быстрый выбор */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#A1A1AA]">
                  Быстрый выбор группы
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_TARGETS.map((item) => {
                    const active = target === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectTarget(item.id)}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#DC2626] border-[#EF4444] text-[#F4F4F5] font-semibold'
                            : 'bg-[#16161C] border-[#26262F] text-[#D4D4D8] hover:border-[#3F3F46]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Отдельная мышца */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#A1A1AA]">
                  Или конкретная мышца
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_MUSCLE_GROUPS.map((muscle) => {
                    const active = target === muscle;
                    return (
                      <button
                        key={muscle}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectTarget(muscle)}
                        className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-medium text-center transition-colors truncate ${
                          active
                            ? 'bg-[#7F1D1D]/40 border-[#EF4444] text-[#F4F4F5] font-semibold'
                            : 'bg-[#131317] border-[#24242A] text-[#A1A1AA] hover:text-[#F4F4F5]'
                        }`}
                      >
                        {MUSCLE_LABELS_RU[muscle]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Срок периода */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#A1A1AA]">
                  Срок акцента
                </div>
                <div className="flex flex-wrap gap-2">
                  {PERIOD_OPTIONS.map((opt) => {
                    const active = periodWeeks === opt.value;
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPeriodWeeks(opt.value)}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium tabular-nums transition-colors ${
                          active
                            ? 'bg-[#26262F] border-[#EF4444]/80 text-[#F4F4F5] font-semibold'
                            : 'bg-[#131317] border-[#24242A] text-[#A1A1AA] hover:text-[#F4F4F5]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Недельная цель рабочих подходов */}
              <div className="card-inset rounded-xl p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#F4F4F5]">
                    Рабочих подходов за 7 дней
                  </div>
                  <div className="text-[11px] text-[#A1A1AA] mt-0.5">
                    Разминочные подходы не учитываются
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    aria-label="Уменьшить недельную цель"
                    onClick={() => setWeeklySetTarget((prev) => Math.max(6, prev - 1))}
                    className="btn-tactile-secondary min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#F4F4F5]"
                  >
                    <Minus size={16} strokeWidth={2} aria-hidden="true" />
                  </button>
                  <span className="w-8 text-center text-base font-bold text-[#F4F4F5] tabular-nums">
                    {weeklySetTarget}
                  </span>
                  <button
                    type="button"
                    aria-label="Увеличить недельную цель"
                    onClick={() => setWeeklySetTarget((prev) => Math.min(28, prev + 1))}
                    className="btn-tactile-secondary min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#F4F4F5]"
                  >
                    <Plus size={16} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[#26262F] bg-[#15151A] px-4 py-3 safe-bottom shrink-0">
          <button
            type="button"
            onClick={handleSave}
            className="btn-tactile-primary min-h-[48px] w-full rounded-xl px-4 text-sm font-semibold"
          >
            Применить цель
          </button>
        </div>
      </div>
    </div>
  );
}
