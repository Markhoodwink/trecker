import { useEffect } from 'react';
import { Moon, X } from 'lucide-react';
import type { MuscleAnalysis, MuscleWindowStats } from '../../shared/types';
import {
  formatDateRu,
  formatDaysAgoRu,
  formatTonnageKg,
  formatWeightKg,
} from '../lib/format';

export interface MuscleDetailSheetProps {
  analysis: MuscleAnalysis | null;
  onClose: () => void;
}

function formatDeltaPct(delta: number | null): { text: string; className: string } {
  if (delta === null || !Number.isFinite(delta)) {
    return { text: '—', className: 'text-[#71717A]' };
  }
  const rounded = Math.round(delta);
  if (rounded === 0) {
    return { text: '0%', className: 'text-[#A1A1AA]' };
  }
  if (rounded > 0) {
    return {
      text: `+${rounded}%`,
      className: rounded >= 20 ? 'text-[#EF4444]' : 'text-[#F4F4F5]',
    };
  }
  return { text: `−${Math.abs(rounded)}%`, className: 'text-[#A1A1AA]' };
}

function StatsColumn({ title, stats }: { title: string; stats: MuscleWindowStats }) {
  return (
    <div className="bg-[#16161A] border border-[#24242A] rounded-xl p-3 min-w-0">
      <div className="text-xs font-medium text-[#A1A1AA] mb-2.5">{title}</div>
      <dl className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-xs text-[#71717A] truncate">Рабочие подходы</dt>
          <dd className="text-sm font-medium text-[#F4F4F5] tabular-nums shrink-0">
            {stats.workingSets}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-xs text-[#71717A] truncate">Тоннаж</dt>
          <dd className="text-sm font-medium text-[#F4F4F5] tabular-nums shrink-0">
            {formatTonnageKg(stats.tonnageKg)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-xs text-[#71717A] truncate">Средний RIR</dt>
          <dd className="text-sm font-medium text-[#F4F4F5] tabular-nums shrink-0">
            {stats.avgRir !== null ? stats.avgRir.toFixed(1) : '—'}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-xs text-[#71717A] truncate">Близко к отказу (RIR ≤ 1)</dt>
          <dd className="text-sm font-medium text-[#F4F4F5] tabular-nums shrink-0">
            {stats.nearFailureSets}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-xs text-[#71717A] truncate">Лучший 1ПМ</dt>
          <dd className="text-sm font-medium text-[#F4F4F5] tabular-nums shrink-0">
            {stats.bestE1RmKg !== null ? `${formatWeightKg(stats.bestE1RmKg)} кг` : '—'}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function MuscleDetailSheet({ analysis, onClose }: MuscleDetailSheetProps) {
  useEffect(() => {
    if (!analysis) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [analysis, onClose]);

  if (!analysis) return null;

  const setsDelta = formatDeltaPct(analysis.setsDeltaPct);
  const tonnageDelta = formatDeltaPct(analysis.tonnageDeltaPct);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="muscle-detail-title"
    >
      <div
        className="bg-[#111114] border-t sm:border border-[#24242A] rounded-t-2xl sm:rounded-2xl max-h-[88vh] w-full max-w-lg flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#24242A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: analysis.color }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id="muscle-detail-title"
                className="text-base font-semibold text-[#F4F4F5] truncate"
              >
                {analysis.labelRu}
              </h2>
              <div className="text-xs text-[#A1A1AA] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                <span
                  className={
                    analysis.status === 'overloaded'
                      ? 'text-[#EF4444] font-medium'
                      : 'text-[#D4D4D8] font-medium'
                  }
                >
                  {analysis.statusLabelRu}
                </span>
                <span aria-hidden="true" className="text-[#3F3F46]">
                  ·
                </span>
                <span className="tabular-nums">Усталость {analysis.fatigueScore}/100</span>
                <span aria-hidden="true" className="text-[#3F3F46]">
                  ·
                </span>
                <span>{formatDaysAgoRu(analysis.daysSinceLastTrained)}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#16161A] transition-colors shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="p-4 space-y-4 overflow-y-auto overscroll-contain">
          {/* 7d vs 14d grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <StatsColumn title="За 7 дней" stats={analysis.stats7d} />
            <StatsColumn title="За 14 дней" stats={analysis.stats14d} />
          </div>

          {/* Week-over-week comparison */}
          <div className="bg-[#16161A] border border-[#24242A] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-[#71717A]">Подходы к прошлым 7 дням</div>
              <div className={`text-sm font-semibold tabular-nums mt-0.5 ${setsDelta.className}`}>
                {setsDelta.text}
              </div>
            </div>
            <div className="w-px h-8 bg-[#24242A] shrink-0" aria-hidden="true" />
            <div className="min-w-0 text-right">
              <div className="text-xs text-[#71717A]">Тоннаж к прошлым 7 дням</div>
              <div className={`text-sm font-semibold tabular-nums mt-0.5 ${tonnageDelta.className}`}>
                {tonnageDelta.text}
              </div>
            </div>
          </div>

          {/* Explanation & recommendation */}
          <div className="bg-[#16161A] border border-[#24242A] rounded-xl p-3.5 space-y-2.5">
            <div>
              <div className="text-xs font-medium text-[#71717A] mb-1">Почему такой статус</div>
              <p className="text-sm text-[#F4F4F5] leading-relaxed">{analysis.reasonText}</p>
            </div>
            <div className="pt-2.5 border-t border-[#24242A]">
              <div className="text-xs font-medium text-[#71717A] mb-1">Что делать дальше</div>
              <p className="text-sm text-[#D4D4D8] leading-relaxed">
                {analysis.recommendationText}
              </p>
            </div>
            {analysis.sleepPenaltyApplied && (
              <div className="pt-2.5 border-t border-[#24242A] flex items-start gap-2 text-xs text-[#A1A1AA]">
                <Moon size={14} strokeWidth={1.75} className="shrink-0 mt-0.5 text-[#A1A1AA]" aria-hidden="true" />
                <span>
                  Из-за недавнего недосыпа восстановление учитывается с коэффициентом 0.85
                </span>
              </div>
            )}
          </div>

          {/* Recent exercises */}
          <div>
            <h3 className="text-sm font-medium text-[#F4F4F5] mb-2">Недавние упражнения</h3>
            {analysis.recentExercises.length === 0 ? (
              <div className="bg-[#16161A] border border-[#24242A] rounded-xl px-3.5 py-4 text-sm text-[#71717A]">
                За последнее время упражнений для этой группы не записано
              </div>
            ) : (
              <div className="bg-[#16161A] border border-[#24242A] rounded-xl divide-y divide-[#24242A] overflow-hidden">
                {analysis.recentExercises.map((exercise) => (
                  <div
                    key={`${exercise.exerciseId}-${exercise.role}`}
                    className="px-3.5 py-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F4F4F5] truncate">
                        {exercise.exerciseName}
                      </div>
                      <div className="text-xs text-[#A1A1AA] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                          {exercise.role === 'primary' ? 'Основная' : 'Второстепенная'}
                        </span>
                        <span aria-hidden="true" className="text-[#3F3F46]">
                          ·
                        </span>
                        <span className="tabular-nums">{exercise.workingSets} подх.</span>
                        <span aria-hidden="true" className="text-[#3F3F46]">
                          ·
                        </span>
                        <span>{formatDateRu(exercise.lastTrainedAt)}</span>
                      </div>
                    </div>
                    <div className="text-xs font-medium text-[#D4D4D8] tabular-nums shrink-0 text-right pt-0.5">
                      {exercise.topSetLabel}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
