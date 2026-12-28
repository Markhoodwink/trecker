import { useEffect } from 'react';
import { Play, Target, X } from 'lucide-react';
import type {
  MuscleAnalysis,
  MuscleCumulativeState,
  MuscleGroup,
  MuscleWindowStats,
  WorkoutTemplate,
} from '../../shared/types';
import type { RankedMuscleTemplate } from '../lib/analytics';
import {
  formatDateRu,
  formatDaysAgoRu,
  formatTonnageKg,
  formatWeightKg,
} from '../lib/format';

export interface MuscleDetailSheetProps {
  analysis: MuscleAnalysis | null;
  cumulative?: MuscleCumulativeState | null;
  recommendedTemplates?: RankedMuscleTemplate[];
  isInFocus?: boolean;
  activeWorkoutSets?: number;
  onSetFocusMuscle?: (muscle: MuscleGroup) => void;
  onStartTemplate?: (template: WorkoutTemplate) => void;
  onOpenWorkoutsForMuscle?: (muscle: MuscleGroup) => void;
  onClose: () => void;
}

const CUE_TONE_TEXT_CLASS: Record<MuscleCumulativeState['cueTone'], string> = {
  deload: 'text-[#EF4444]',
  caution: 'text-[#F59E0B]',
  positive: 'text-[#4ADE80]',
  neutral: 'text-[#D4D4D8]',
};

function formatDeltaPct(delta: number | null): { text: string; pillClassName: string } {
  if (delta === null || !Number.isFinite(delta)) {
    return {
      text: '—',
      pillClassName: 'bg-[#131317] border-[#26262E] text-[#71717A]',
    };
  }
  const rounded = Math.round(delta);
  if (rounded === 0) {
    return {
      text: '0%',
      pillClassName: 'bg-[#131317] border-[#26262E] text-[#A1A1AA]',
    };
  }
  if (rounded > 0) {
    return rounded >= 20
      ? {
          text: `+${rounded}%`,
          pillClassName: 'bg-[#7F1D1D]/25 border-[#991B1B]/70 text-[#EF4444]',
        }
      : {
          text: `+${rounded}%`,
          pillClassName: 'bg-[#26262E] border-[#3F3F46] text-[#F4F4F5]',
        };
  }
  return {
    text: `−${Math.abs(rounded)}%`,
    pillClassName: 'bg-[#131317] border-[#26262E] text-[#D4D4D8]',
  };
}

function getStatusTextClass(status: MuscleAnalysis['status']): string {
  if (status === 'overloaded') return 'text-[#EF4444] font-medium';
  if (status === 'recovering') return 'text-[#F59E0B] font-medium';
  if (status === 'ready') return 'text-[#4ADE80] font-medium';
  return 'text-[#A1A1AA] font-medium';
}

function StatsColumn({ title, stats }: { title: string; stats: MuscleWindowStats }) {
  return (
    <div className="card-inset rounded-xl p-3 min-w-0">
      <div className="text-xs font-medium text-[#A1A1AA] mb-2.5">{title}</div>
      <dl className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-xs text-[#A1A1AA] truncate">Рабочие подходы</dt>
          <dd className="text-sm font-semibold text-[#F4F4F5] tabular-nums shrink-0">
            {stats.workingSets}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-xs text-[#A1A1AA] truncate">Тоннаж</dt>
          <dd className="text-sm font-semibold text-[#F4F4F5] tabular-nums shrink-0">
            {formatTonnageKg(stats.tonnageKg)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-xs text-[#A1A1AA] truncate">Средний RIR</dt>
          <dd className="text-sm font-semibold text-[#F4F4F5] tabular-nums shrink-0">
            {stats.avgRir !== null ? stats.avgRir.toFixed(1) : '—'}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-xs text-[#A1A1AA] truncate">Близко к отказу (RIR ≤ 1)</dt>
          <dd className="text-sm font-semibold text-[#F4F4F5] tabular-nums shrink-0">
            {stats.nearFailureSets}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-xs text-[#A1A1AA] truncate">Лучший 1ПМ</dt>
          <dd className="text-sm font-semibold text-[#F4F4F5] tabular-nums shrink-0">
            {stats.bestE1RmKg !== null ? `${formatWeightKg(stats.bestE1RmKg)} кг` : '—'}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function MuscleDetailSheet({
  analysis,
  cumulative = null,
  recommendedTemplates = [],
  isInFocus = false,
  activeWorkoutSets = 0,
  onSetFocusMuscle,
  onStartTemplate,
  onOpenWorkoutsForMuscle,
  onClose,
}: MuscleDetailSheetProps) {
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
  const fatiguePct = Math.min(100, Math.max(0, Math.round(analysis.fatigueScore)));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="muscle-detail-title"
    >
      <div
        className="sheet-panel border-t sm:border border-[#26262E] rounded-t-3xl sm:rounded-2xl max-h-[88vh] w-full max-w-lg flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="w-10 h-1 rounded-full bg-[#3F3F46] mx-auto mt-2.5 mb-1 sm:hidden shrink-0"
          aria-hidden="true"
        />

        {/* Sticky header with fatigue gauge */}
        <div className="sticky top-0 z-10 bg-[#15151A] px-4 pt-2 pb-3 border-b border-[#26262F] shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: analysis.color }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="muscle-detail-title"
                    className="text-base font-semibold text-[#F4F4F5] truncate"
                  >
                    {analysis.labelRu}
                  </h2>
                  {isInFocus && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#7F1D1D]/35 border border-[#EF4444]/60 px-2 py-0.5 text-[10px] font-semibold text-[#F4F4F5] shrink-0 whitespace-nowrap">
                      <Target size={10} strokeWidth={2.2} aria-hidden="true" />
                      В фокусе периода
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#A1A1AA] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                  <span className={getStatusTextClass(analysis.status)}>
                    {analysis.statusLabelRu}
                  </span>
                  <span aria-hidden="true" className="text-[#3F3F46]">
                    ·
                  </span>
                  <span className="tabular-nums">Усталость {fatiguePct}/100</span>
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
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1B1B21] transition-colors shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
            >
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          {/* Fatigue gauge bar */}
          <div className="space-y-1">
            <div
              className="h-2 rounded-full bg-[#24242C] overflow-hidden"
              role="progressbar"
              aria-label="Уровень усталости"
              aria-valuenow={fatiguePct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${fatiguePct}%`,
                  backgroundColor: analysis.color,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#A1A1AA] tabular-nums">
              <span>0</span>
              <span>Шкала усталости</span>
              <span>100</span>
            </div>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="p-4 space-y-4 overflow-y-auto overscroll-contain">
          {activeWorkoutSets > 0 && (
            <div className="rounded-xl border border-[#26262F] bg-[#191920] px-3 py-2 text-xs text-[#A1A1AA] tabular-nums">
              Учтены выполненные подходы текущей тренировки (+{activeWorkoutSets})
            </div>
          )}

          {/* 7d vs 14d grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <StatsColumn title="За 7 дней" stats={analysis.stats7d} />
            <StatsColumn title="За 14 дней" stats={analysis.stats14d} />
          </div>

          {/* Week-over-week comparison */}
          <div className="card-inset rounded-xl px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <div className="text-xs text-[#A1A1AA]">Подходы к прошлым 7 дням</div>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-semibold tabular-nums ${setsDelta.pillClassName}`}
              >
                {setsDelta.text}
              </span>
            </div>
            <div className="w-px h-10 bg-[#26262E] shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex flex-col items-end space-y-1.5">
              <div className="text-xs text-[#A1A1AA] text-right">Тоннаж к прошлым 7 дням</div>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-semibold tabular-nums ${tonnageDelta.pillClassName}`}
              >
                {tonnageDelta.text}
              </span>
            </div>
          </div>

          {/* Explanation & recommendation */}
          <div className="card-inset rounded-xl p-3.5 space-y-2.5">
            <div>
              <div className="text-xs font-medium text-[#A1A1AA] mb-1">Почему такой статус</div>
              <p className="text-sm text-[#F4F4F5] leading-relaxed">{analysis.reasonText}</p>
            </div>
            <div className="pt-2.5 border-t border-[#26262E]">
              <div className="text-xs font-medium text-[#A1A1AA] mb-1">Что делать дальше</div>
              <p className="text-sm text-[#D4D4D8] leading-relaxed">
                {analysis.recommendationText}
              </p>
            </div>
          </div>

          {/* 8-week cumulative state */}
          {cumulative && (
            <div className="card-inset rounded-xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-medium text-[#A1A1AA]">
                  Накопление (8 нед.)
                </h3>
                {(cumulative.recentPainFlag || cumulative.recentSorenessFlag) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {cumulative.recentPainFlag && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-[#991B1B]/80 bg-[#7F1D1D]/25 text-[11px] font-medium text-[#EF4444]">
                        Тянет / боль
                      </span>
                    )}
                    {cumulative.recentSorenessFlag && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-[#B45309]/70 bg-[#78350F]/25 text-[11px] font-medium text-[#F59E0B]">
                        Забита / крепатура
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg bg-[#131317] border border-[#26262E] px-3 py-2">
                  <div className="text-[11px] text-[#A1A1AA]">
                    В среднем за 4 нед.
                  </div>
                  <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums mt-0.5">
                    {cumulative.weeklySets4wAvg} подх.
                  </div>
                </div>
                <div className="rounded-lg bg-[#131317] border border-[#26262E] px-3 py-2">
                  <div className="text-[11px] text-[#A1A1AA]">
                    Средних/тяжёлых подряд
                  </div>
                  <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums mt-0.5">
                    {cumulative.consecutiveMediumHeavyWeeks} нед.
                  </div>
                </div>
              </div>

              <p className={`text-xs leading-relaxed ${CUE_TONE_TEXT_CLASS[cumulative.cueTone]}`}>
                {cumulative.cueRu}
              </p>
            </div>
          )}

          {/* Recent exercises */}
          <div>
            <h3 className="text-sm font-medium text-[#F4F4F5] mb-2">Недавние упражнения</h3>
            {analysis.recentExercises.length === 0 ? (
              <div className="card-inset rounded-xl px-3.5 py-4 text-sm text-[#A1A1AA]">
                За последнее время упражнений для этой группы не записано
              </div>
            ) : (
              <div className="card-inset rounded-xl divide-y divide-[#26262E] overflow-hidden">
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

        {/* Быстрый переход к тренировке */}
        {(onStartTemplate || onOpenWorkoutsForMuscle || onSetFocusMuscle) && (
          <div className="border-t border-[#26262F] bg-[#15151A] px-4 py-3 safe-bottom shrink-0 space-y-2">
            {onSetFocusMuscle && (
              <button
                type="button"
                onClick={() => onSetFocusMuscle(analysis.muscle)}
                className="btn-tactile-secondary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold text-[#F4F4F5]"
              >
                <Target size={15} strokeWidth={1.85} className="text-[#EF4444]" aria-hidden="true" />
                <span>
                  {isInFocus ? 'Изменить цель периода' : 'Сделать акцентом периода'}
                </span>
              </button>
            )}
            {recommendedTemplates[0] && onStartTemplate ? (
              <button
                type="button"
                onClick={() => {
                  const chosen = recommendedTemplates[0].template;
                  onClose();
                  onStartTemplate(chosen);
                }}
                className="btn-tactile-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"
              >
                <Play size={15} strokeWidth={2} aria-hidden="true" />
                <span className="truncate">
                  Тренировать: {recommendedTemplates[0].template.name}
                </span>
              </button>
            ) : onOpenWorkoutsForMuscle ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWorkoutsForMuscle(analysis.muscle);
                }}
                className="btn-tactile-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"
              >
                <Play size={15} strokeWidth={2} aria-hidden="true" />
                <span>Перейти к тренировке</span>
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
