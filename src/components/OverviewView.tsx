import { useId, useMemo, useState } from 'react';
import { ChevronRight, Moon, Plus } from 'lucide-react';
import {
  MUSCLE_LABELS_RU,
  type DailyWorkingSetsPoint,
  type MuscleGroup,
  type SleepEntry,
  type SmartOverviewSummary,
  type WeeklyOverviewMetrics,
  type WorkoutTemplate,
} from '../../shared/types';
import { formatDurationMinRu, formatTonnageKg } from '../lib/format';
import { BodyMap } from './BodyMap';
import { MuscleDetailSheet } from './MuscleDetailSheet';
import { MuscleStatusList } from './MuscleStatusList';
import { SleepModal } from './SleepModal';

export interface OverviewViewProps {
  overview: SmartOverviewSummary;
  weeklyMetrics: WeeklyOverviewMetrics;
  templates: WorkoutTemplate[];
  sleepEntries: SleepEntry[];
  hasActiveDraft: boolean;
  onStartFromTemplate: (template: WorkoutTemplate) => void;
  onStartEmptyWorkout: () => void;
  onResumeWorkout: () => void;
  onSaveSleepEntries: (entries: SleepEntry[]) => void;
  onDeleteSleepEntry: (id: string) => void;
}

const SLEEP_TARGET_MIN = 480;

function formatCompactTonnage(kg: number): string {
  if (!Number.isFinite(kg) || kg <= 0) return '0 кг';
  if (kg >= 10000) {
    return `${(kg / 1000).toFixed(1).replace('.', ',')} т`;
  }
  return formatTonnageKg(kg);
}

function buildSmoothSparklinePaths(
  values: number[],
  width: number,
  height: number,
): { linePath: string; areaPath: string } {
  const safeValues = values.length >= 2 ? values : values.length === 1 ? [0, values[0]] : [0, 0];
  const maxVal = Math.max(...safeValues, 0);
  const topPad = 4;
  const bottomPad = 3;
  const usableHeight = Math.max(1, height - topPad - bottomPad);
  const stepX = width / Math.max(1, safeValues.length - 1);

  const points = safeValues.map((val, index) => {
    const ratio = maxVal > 0 ? Math.max(0, val) / maxVal : 0;
    const x = index * stepX;
    const y = topPad + (1 - ratio) * usableHeight;
    return { x, y };
  });

  if (points.length === 0) {
    return { linePath: '', areaPath: '' };
  }

  let linePath = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = ((curr.x + next.x) / 2).toFixed(2);
    linePath += ` C ${midX} ${curr.y.toFixed(2)}, ${midX} ${next.y.toFixed(2)}, ${next.x.toFixed(2)} ${next.y.toFixed(2)}`;
  }

  const last = points[points.length - 1];
  const first = points[0];
  const areaPath = `${linePath} L ${last.x.toFixed(2)} ${height.toFixed(2)} L ${first.x.toFixed(2)} ${height.toFixed(2)} Z`;

  return { linePath, areaPath };
}

function WorkoutsRing({ count, target }: { count: number; target: number }) {
  const safeTarget = Math.max(1, target);
  const progress = Math.min(1, Math.max(0, count / safeTarget));
  const size = 36;
  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="w-9 h-9 -rotate-90 shrink-0"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#26262E"
        strokeWidth={strokeWidth}
      />
      {progress > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EF4444"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      )}
    </svg>
  );
}

function DailySetsMiniBars({ points }: { points: DailyWorkingSetsPoint[] }) {
  const maxSets = Math.max(1, ...points.map((point) => point.sets));

  return (
    <div
      className="flex items-end gap-[3px] h-9 w-full"
      aria-hidden="true"
    >
      {points.map((point) => {
        const hasSets = point.sets > 0;
        const heightPx = hasSets
          ? Math.max(5, Math.round((point.sets / maxSets) * 34))
          : 3;
        const color = point.isToday
          ? '#EF4444'
          : hasSets
            ? '#D4D4D8'
            : '#26262E';
        const opacity = point.isToday && !hasSets ? 0.5 : 1;

        return (
          <div
            key={point.dateKey}
            className="flex-1 rounded-t-[3px] rounded-b-[1px]"
            style={{
              height: `${heightPx}px`,
              backgroundColor: color,
              opacity,
            }}
          />
        );
      })}
    </div>
  );
}

function TonnageSparkline({ values }: { values: number[] }) {
  const rawId = useId();
  const gradientId = `tonnage-spark-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { linePath, areaPath } = useMemo(
    () => buildSmoothSparklinePaths(values, 100, 36),
    [values],
  );

  return (
    <svg
      viewBox="0 0 100 36"
      preserveAspectRatio="none"
      className="w-full h-9 block overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EF4444" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
        </linearGradient>
      </defs>
      {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
      {linePath && (
        <path
          d={linePath}
          fill="none"
          stroke="#EF4444"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}

export function OverviewView({
  overview,
  weeklyMetrics,
  templates,
  sleepEntries,
  hasActiveDraft,
  onStartFromTemplate,
  onStartEmptyWorkout,
  onResumeWorkout,
  onSaveSleepEntries,
  onDeleteSleepEntry,
}: OverviewViewProps) {
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);
  const [isSleepOpen, setIsSleepOpen] = useState<boolean>(false);

  const activeTemplates = useMemo(
    () => templates.filter((template) => !template.deletedAt),
    [templates],
  );

  const selectedAnalysis = selectedMuscle ? overview.muscles[selectedMuscle] : null;
  const hasSleepData = overview.sleep.avgDurationMin !== null;
  const avgSleepMin = overview.sleep.avgDurationMin ?? 0;
  const sleepProgressPct = hasSleepData
    ? Math.min(100, Math.max(0, Math.round((avgSleepMin / SLEEP_TARGET_MIN) * 100)))
    : 0;
  const isSevereSleepLow = hasSleepData && overview.sleep.isSleepLow && avgSleepMin < 360;
  const sleepAccentColor = !hasSleepData
    ? '#3F3F46'
    : overview.sleep.isSleepLow
      ? isSevereSleepLow
        ? '#EF4444'
        : '#F59E0B'
      : '#D4D4D8';

  return (
    <div className="space-y-4 w-full max-w-full">
      {/* Resume active workout banner */}
      {hasActiveDraft && (
        <div className="card-elevated border-[#DC2626]/60 rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#F4F4F5] truncate">
              Идёт тренировка
            </div>
            <div className="text-xs text-[#A1A1AA] truncate mt-0.5">
              Есть сохранённый черновик
            </div>
          </div>
          <button
            type="button"
            onClick={onResumeWorkout}
            className="btn-tactile-primary min-h-[44px] px-4 rounded-xl text-sm font-semibold shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5]"
          >
            Продолжить
          </button>
        </div>
      )}

      {/* 3 KPI cards row */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="card-elevated rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between gap-2 min-w-0">
          <div className="text-[11px] font-medium text-[#A1A1AA] truncate">
            Тренировки
          </div>
          <div className="flex items-end justify-between gap-1.5 min-w-0">
            <div className="flex items-baseline gap-0.5 min-w-0 leading-none">
              <span className="text-lg sm:text-xl font-semibold text-[#F4F4F5] tabular-nums">
                {weeklyMetrics.workoutsCount}
              </span>
              <span className="text-xs font-medium text-[#A1A1AA] tabular-nums">
                /{weeklyMetrics.weeklyTarget}
              </span>
            </div>
            <WorkoutsRing
              count={weeklyMetrics.workoutsCount}
              target={weeklyMetrics.weeklyTarget}
            />
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between gap-1.5 min-w-0">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#A1A1AA] truncate">
              Подходы
            </div>
            <div className="text-lg sm:text-xl font-semibold text-[#F4F4F5] tabular-nums leading-tight mt-0.5">
              {weeklyMetrics.totalSets}
            </div>
          </div>
          <DailySetsMiniBars points={weeklyMetrics.dailyWorkingSets} />
        </div>

        <div className="card-elevated rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between gap-1.5 min-w-0">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#A1A1AA] truncate">
              Тоннаж
            </div>
            <div className="text-[15px] sm:text-lg font-semibold text-[#F4F4F5] tabular-nums leading-tight mt-0.5 whitespace-nowrap truncate">
              {formatCompactTonnage(weeklyMetrics.totalTonnageKg)}
            </div>
          </div>
          <TonnageSparkline values={weeklyMetrics.dailyTonnage} />
        </div>
      </div>

      {/* Interactive anatomical body map */}
      <BodyMap
        muscles={overview.muscles}
        selectedMuscle={selectedMuscle}
        onSelectMuscle={setSelectedMuscle}
      />

      {/* Smart recommendation card */}
      <section className="card-elevated rounded-2xl p-4 space-y-3">
        <div className="text-xs font-medium text-[#A1A1AA]">
          Что тренировать сегодня
        </div>
        <p className="text-sm font-medium text-[#F4F4F5] leading-relaxed">
          {overview.headlineRu}
        </p>

        {(overview.recommendedMuscles.length > 0 || overview.sparedMuscles.length > 0) && (
          <div className="flex flex-wrap gap-2 pt-0.5">
            {overview.recommendedMuscles.map((muscle) => (
              <button
                key={`rec-${muscle}`}
                type="button"
                onClick={() => setSelectedMuscle(muscle)}
                className="min-h-[44px] py-2 px-3 rounded-xl bg-[#1B1B21] hover:bg-[#24242C] active:bg-[#2B2B34] border border-[#3F3F46]/80 text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-2 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: overview.muscles[muscle].color }}
                  aria-hidden="true"
                />
                <span>{MUSCLE_LABELS_RU[muscle]}</span>
              </button>
            ))}
            {overview.sparedMuscles.map((muscle) => (
              <button
                key={`spare-${muscle}`}
                type="button"
                onClick={() => setSelectedMuscle(muscle)}
                className="min-h-[44px] py-2 px-3 rounded-xl bg-[#7F1D1D]/20 hover:bg-[#7F1D1D]/30 active:bg-[#7F1D1D]/40 border border-[#991B1B]/70 text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-2 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: overview.muscles[muscle].color }}
                  aria-hidden="true"
                />
                <span>{MUSCLE_LABELS_RU[muscle]}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Compact sleep & recovery card */}
      <button
        type="button"
        onClick={() => setIsSleepOpen(true)}
        className="card-elevated hover:bg-[#18181E] active:bg-[#1B1B21] rounded-2xl p-3.5 w-full min-h-[68px] text-left flex items-center justify-between gap-3 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl card-inset flex items-center justify-center shrink-0">
            <Moon
              size={18}
              strokeWidth={1.75}
              className={overview.sleep.isSleepLow ? 'text-[#F59E0B]' : 'text-[#D4D4D8]'}
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="text-sm font-medium text-[#F4F4F5] truncate">
                Сон и восстановление
              </div>
              {hasSleepData && (
                <span
                  className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums shrink-0 border"
                  style={
                    overview.sleep.isSleepLow
                      ? {
                          color: sleepAccentColor,
                          backgroundColor: isSevereSleepLow
                            ? 'rgba(239, 68, 68, 0.14)'
                            : 'rgba(245, 158, 11, 0.14)',
                          borderColor: isSevereSleepLow
                            ? 'rgba(239, 68, 68, 0.38)'
                            : 'rgba(245, 158, 11, 0.38)',
                        }
                      : {
                          color: '#D4D4D8',
                          backgroundColor: '#1B1B21',
                          borderColor: '#26262E',
                        }
                  }
                >
                  {overview.sleep.isSleepLow ? 'Коэф. 0.85' : 'Норма'}
                </span>
              )}
            </div>

            <div className="text-xs text-[#A1A1AA] tabular-nums truncate">
              {hasSleepData
                ? `${formatDurationMinRu(avgSleepMin)} в среднем за 3 дн.`
                : 'Нет данных'}
            </div>

            <div className="w-full h-1.5 rounded-full bg-[#26262E] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${sleepProgressPct}%`,
                  backgroundColor: sleepAccentColor,
                }}
              />
            </div>
          </div>
        </div>

        <ChevronRight
          size={16}
          strokeWidth={1.75}
          className="text-[#71717A] shrink-0"
          aria-hidden="true"
        />
      </button>

      {/* Quick workout start strip */}
      <section className="space-y-2.5">
        <button
          type="button"
          onClick={onStartEmptyWorkout}
          className="btn-tactile-primary rounded-2xl min-h-[48px] w-full px-4 text-sm font-semibold flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5]"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>Пустая тренировка</span>
        </button>

        {activeTemplates.length > 0 && (
          <div
            className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1"
            aria-label="Быстрый старт по шаблону"
          >
            {activeTemplates.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => onStartFromTemplate(template)}
                className="btn-tactile-secondary rounded-xl min-h-[44px] px-3.5 text-sm font-medium whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
              >
                {template.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Muscle status list */}
      <section className="space-y-2">
        <h2 className="text-sm font-medium text-[#F4F4F5] px-0.5">
          Состояние мышц
        </h2>
        <MuscleStatusList
          items={overview.sortedMuscles}
          selectedMuscle={selectedMuscle}
          onSelectMuscle={setSelectedMuscle}
        />
      </section>

      {/* Overlays */}
      <MuscleDetailSheet
        analysis={selectedAnalysis}
        onClose={() => setSelectedMuscle(null)}
      />
      <SleepModal
        isOpen={isSleepOpen}
        sleepEntries={sleepEntries}
        onClose={() => setIsSleepOpen(false)}
        onSaveEntries={onSaveSleepEntries}
        onDeleteEntry={onDeleteSleepEntry}
      />
    </div>
  );
}
