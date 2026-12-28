import { useId, useMemo, useState } from 'react';
import { Activity, Dumbbell, Plus, Target, Zap } from 'lucide-react';
import {
  MUSCLE_LABELS_RU,
  type BlockPhase,
  type DailyCheckIn,
  type DailyWorkingSetsPoint,
  type ExerciseDefinition,
  type FocusTargetId,
  type MuscleGroup,
  type PeriodizationAnalysis,
  type SmartOverviewSummary,
  type TrainingFocusGoal,
  type WeeklyOverviewMetrics,
  type WorkoutSession,
  type WorkoutTemplate,
} from '../../shared/types';
import { getTemplatesForMuscle } from '../lib/analytics';
import {
  buildFocusAwareAdvice,
  getFocusProgress,
  isMuscleInFocus,
} from '../lib/focusGoal';
import { formatTonnageKg, getTodayDateKey } from '../lib/format';
import { BodyMap } from './BodyMap';
import { FocusGoalModal } from './FocusGoalModal';
import { HorizontalChipBar } from './HorizontalChipBar';
import { MuscleDetailSheet } from './MuscleDetailSheet';
import { MuscleStatusList } from './MuscleStatusList';

export interface OverviewViewProps {
  overview: SmartOverviewSummary;
  weeklyMetrics: WeeklyOverviewMetrics;
  templates: WorkoutTemplate[];
  allExercises: ExerciseDefinition[];
  workouts: WorkoutSession[];
  dailyCheckIns: DailyCheckIn[];
  periodization: PeriodizationAnalysis;
  focusGoal?: TrainingFocusGoal;
  hasActiveDraft: boolean;
  activeMuscleSets?: Partial<Record<MuscleGroup, number>>;
  activeWorkingSetsCount?: number;
  onStartFromTemplate: (template: WorkoutTemplate) => void;
  onStartEmptyWorkout: () => void;
  onResumeWorkout: () => void;
  onOpenWorkouts?: () => void;
  onOpenDailyCheckIn: (dateKey?: string) => void;
  onOpenPeriodization: () => void;
  onUpdateFocusGoal: (goal: TrainingFocusGoal) => void;
}

const PHASE_BADGE_STYLES: Record<BlockPhase, string> = {
  deload_recommended: 'bg-[#7F1D1D]/25 border-[#991B1B]/80 text-[#EF4444]',
  high_accumulation: 'bg-[#78350F]/25 border-[#B45309]/70 text-[#F59E0B]',
  working_block: 'bg-[#14532D]/25 border-[#166534]/70 text-[#4ADE80]',
  ramp_up: 'bg-[#14532D]/25 border-[#166534]/70 text-[#4ADE80]',
  building_base: 'bg-[#1F1F27] border-[#2C2C36] text-[#A1A1AA]',
};

function formatMusclesCountRu(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} мышца`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} мышцы`;
  }
  return `${count} мышц`;
}

function getCheckInDotColor(checkIn: DailyCheckIn): string {
  if (checkIn.sorenessLevel >= 4 || checkIn.bodyFeel <= 2) return '#EF4444';
  if (checkIn.sorenessLevel === 3 || checkIn.energyLevel <= 2) return '#F59E0B';
  return '#4ADE80';
}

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
  const safeValues =
    values.length >= 2 ? values : values.length === 1 ? [0, values[0]] : [0, 0];
  const maxVal = Math.max(...safeValues, 0);
  const topPad = 4;
  const bottomPad = 3;
  const usableHeight = Math.max(1, height - topPad - bottomPad);
  const stepX = width / Math.max(1, safeValues.length - 1);

  const points = safeValues.map((val, index) => {
    const ratio = maxVal > 0 ? Math.max(0, val) / maxVal : 0.08;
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
  const rawId = useId();
  const gradId = `ring-grad-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const safeTarget = Math.max(1, target);
  const progress = Math.min(1, Math.max(0, count / safeTarget));
  const size = 44;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="w-11 h-11 -rotate-90 mx-auto block"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#26262F"
        strokeWidth={strokeWidth}
      />
      {progress > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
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
    <div className="w-full" aria-hidden="true">
      <div className="grid grid-cols-7 gap-1 h-10 items-end">
        {points.map((point) => {
          const pct =
            point.sets > 0
              ? Math.max(18, Math.round((point.sets / maxSets) * 100))
              : 0;
          return (
            <div
              key={point.dateKey}
              className="h-full w-full rounded-full bg-[#23232C] flex items-end overflow-hidden"
            >
              {pct > 0 && (
                <div
                  className="w-full rounded-full"
                  style={{
                    height: `${pct}%`,
                    background:
                      'linear-gradient(180deg, #EF4444 0%, #DC2626 100%)',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-7 gap-1 mt-1 text-center">
        {points.map((point) => (
          <span
            key={`l-${point.dateKey}`}
            className={`text-[9px] leading-none uppercase ${
              point.isToday ? 'text-[#E4E4E7] font-semibold' : 'text-[#71717A]'
            }`}
          >
            {point.label.slice(0, 1)}
          </span>
        ))}
      </div>
    </div>
  );
}

function AreaSparkline({
  values,
  heightClass = 'h-10',
  strokeWidth = 2,
}: {
  values: number[];
  heightClass?: string;
  strokeWidth?: number;
}) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const areaGradId = `spark-area-${safeId}`;
  const lineGradId = `spark-line-${safeId}`;
  const { linePath, areaPath } = useMemo(
    () => buildSmoothSparklinePaths(values, 100, 38),
    [values],
  );

  return (
    <svg
      viewBox="0 0 100 38"
      preserveAspectRatio="none"
      className={`w-full ${heightClass} block overflow-visible`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EF4444" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={lineGradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>
      {areaPath && <path d={areaPath} fill={`url(#${areaGradId})`} />}
      {linePath && (
        <path
          d={linePath}
          fill="none"
          stroke={`url(#${lineGradId})`}
          strokeWidth={strokeWidth}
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
  allExercises,
  workouts,
  dailyCheckIns,
  periodization,
  focusGoal,
  hasActiveDraft,
  activeMuscleSets,
  activeWorkingSetsCount = 0,
  onStartFromTemplate,
  onStartEmptyWorkout,
  onResumeWorkout,
  onOpenWorkouts,
  onOpenDailyCheckIn,
  onOpenPeriodization,
  onUpdateFocusGoal,
}: OverviewViewProps) {
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);
  const [isFocusModalOpen, setIsFocusModalOpen] = useState<boolean>(false);
  const [preselectedFocusTarget, setPreselectedFocusTarget] = useState<FocusTargetId | null>(null);

  const todayKey = getTodayDateKey();
  const todayCheckIn = useMemo(
    () =>
      dailyCheckIns.find(
        (entry) => !entry.deletedAt && entry.date === todayKey,
      ) ?? null,
    [dailyCheckIns, todayKey],
  );

  const focusProgress = useMemo(
    () => getFocusProgress(focusGoal, workouts, allExercises),
    [focusGoal, workouts, allExercises],
  );

  const focusAdvice = useMemo(
    () => buildFocusAwareAdvice(overview.muscles, focusGoal, workouts, allExercises),
    [overview.muscles, focusGoal, workouts, allExercises],
  );

  const activeTemplates = useMemo(
    () => templates.filter((template) => !template.deletedAt),
    [templates],
  );

  const selectedAnalysis = selectedMuscle ? overview.muscles[selectedMuscle] : null;
  const selectedCumulative = useMemo(
    () =>
      selectedMuscle
        ? (periodization.muscles.find((item) => item.muscle === selectedMuscle) ?? null)
        : null,
    [periodization.muscles, selectedMuscle],
  );
  const recommendedTemplates = useMemo(
    () =>
      selectedMuscle
        ? getTemplatesForMuscle(selectedMuscle, activeTemplates, allExercises)
        : [],
    [selectedMuscle, activeTemplates, allExercises],
  );

  return (
    <div className="space-y-3.5 w-full max-w-full">
      {/* Активный черновик тренировки */}
      {hasActiveDraft && (
        <div className="card-elevated border-[#DC2626]/60 rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#F4F4F5] truncate">
              Идёт тренировка
            </div>
            <div className="text-xs text-[#A1A1AA] truncate mt-0.5">
              {activeWorkingSetsCount > 0
                ? `Выполнено ${activeWorkingSetsCount} раб. подх. · учтены на карте тела`
                : 'Есть сохранённый черновик'}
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

      {/* 3 KPI-карточки по макету */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="card-elevated rounded-2xl p-2.5 sm:p-3 min-h-[116px] flex flex-col justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-[#A1A1AA] truncate">
                Тренировки
              </span>
              <Zap
                size={13}
                strokeWidth={1.85}
                className="text-[#71717A] shrink-0"
                aria-hidden="true"
              />
            </div>
            <div className="text-[22px] font-bold leading-none text-[#F4F4F5] tabular-nums mt-1.5">
              {weeklyMetrics.workoutsCount}
            </div>
          </div>
          <WorkoutsRing
            count={weeklyMetrics.workoutsCount}
            target={weeklyMetrics.weeklyTarget}
          />
        </div>

        <div className="card-elevated rounded-2xl p-2.5 sm:p-3 min-h-[116px] flex flex-col justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#A1A1AA] truncate">
              Подходы
            </div>
            <div className="text-[22px] font-bold leading-none text-[#F4F4F5] tabular-nums mt-1.5">
              {weeklyMetrics.totalSets}
            </div>
          </div>
          <DailySetsMiniBars points={weeklyMetrics.dailyWorkingSets} />
        </div>

        <div className="card-elevated rounded-2xl p-2.5 sm:p-3 min-h-[116px] flex flex-col justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-[#A1A1AA] truncate">
                Тоннаж
              </span>
              <Dumbbell
                size={13}
                strokeWidth={1.85}
                className="text-[#71717A] shrink-0"
                aria-hidden="true"
              />
            </div>
            <div className="text-[18px] sm:text-[20px] font-bold leading-none text-[#F4F4F5] tabular-nums mt-1.5 whitespace-nowrap truncate">
              {formatCompactTonnage(weeklyMetrics.totalTonnageKg)}
            </div>
          </div>
          <AreaSparkline values={weeklyMetrics.dailyTonnage} heightClass="h-10" />
        </div>
      </div>

      {/* Цель периода */}
      <section className="card-elevated rounded-2xl px-3.5 py-3">
        {!focusProgress.isActive ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Target size={16} strokeWidth={1.85} className="text-[#A1A1AA] shrink-0" aria-hidden="true" />
              <div className="text-xs sm:text-sm font-medium text-[#D4D4D8] truncate">
                Цель периода · Поддержание
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setPreselectedFocusTarget(null);
                setIsFocusModalOpen(true);
              }}
              className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold shrink-0 whitespace-nowrap"
            >
              Выбрать акцент
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Target size={15} strokeWidth={2} className="text-[#EF4444] shrink-0" aria-hidden="true" />
                  <span className="text-sm font-semibold text-[#F4F4F5]">
                    Акцент: {focusProgress.targetLabelRu}
                  </span>
                  {focusProgress.daysRemaining !== null && (
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[11px] font-medium tabular-nums whitespace-nowrap ${
                        focusProgress.isExpired
                          ? 'bg-[#7F1D1D]/25 border-[#991B1B] text-[#EF4444]'
                          : 'bg-[#1F1F27] border-[#2C2C36] text-[#D4D4D8]'
                      }`}
                    >
                      {focusProgress.isExpired
                        ? 'Период завершён'
                        : `Осталось ${focusProgress.daysRemaining} дн.`}
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#A1A1AA] tabular-nums">
                  {focusProgress.workingSets7d} / {focusProgress.weeklyTarget} подх. за 7 дн.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreselectedFocusTarget(null);
                  setIsFocusModalOpen(true);
                }}
                className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold shrink-0 whitespace-nowrap"
              >
                Изменить
              </button>
            </div>
            <div
              className="h-2 rounded-full bg-[#24242C] overflow-hidden"
              role="progressbar"
              aria-label="Прогресс цели периода за 7 дней"
              aria-valuenow={focusProgress.completionPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-[#DC2626] transition-all duration-200"
                style={{ width: `${focusProgress.completionPct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Цикл и накопление */}
      <section className="card-elevated rounded-2xl px-3.5 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Activity
              size={15}
              strokeWidth={1.85}
              className="text-[#A1A1AA] shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-[#A1A1AA]">
              Цикл и накопление
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium whitespace-nowrap ${PHASE_BADGE_STYLES[periodization.phase]}`}
            >
              {periodization.phaseLabelRu}
            </span>
          </div>
          <p className="text-xs text-[#D4D4D8] leading-snug line-clamp-2">
            {periodization.headlineRu}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPeriodization}
          className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold shrink-0 whitespace-nowrap focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
        >
          Анализ
        </button>
      </section>

      {/* Интерактивная 3D-карта тела */}
      <BodyMap
        muscles={overview.muscles}
        selectedMuscle={selectedMuscle}
        onSelectMuscle={setSelectedMuscle}
      />

      {/* Что тренировать сегодня */}
      <section className="card-elevated rounded-2xl p-3.5 space-y-2.5">
        <h2 className="text-[15px] font-semibold text-[#F4F4F5] leading-snug">
          Что тренировать сегодня
        </h2>
        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          {focusAdvice.headlineRu}
        </p>

        {(focusAdvice.recommendedMuscles.length > 0 ||
          focusAdvice.sparedMuscles.length > 0) && (
          <div className="flex flex-wrap gap-2 pt-0.5">
            {focusAdvice.recommendedMuscles.map((muscle) => (
              <button
                key={`rec-${muscle}`}
                type="button"
                onClick={() => setSelectedMuscle(muscle)}
                className="min-h-[44px] py-2 px-3 rounded-xl bg-[#1F1F27] hover:bg-[#272732] active:bg-[#2D2D3A] border border-[#2C2C36] text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-2 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: overview.muscles[muscle].color }}
                  aria-hidden="true"
                />
                <span>{MUSCLE_LABELS_RU[muscle]}</span>
              </button>
            ))}
            {focusAdvice.sparedMuscles.map((muscle) => (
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

      {/* Компактная карточка «Самочувствие сегодня» */}
      <button
        type="button"
        onClick={() => onOpenDailyCheckIn(todayKey)}
        className="card-elevated hover:bg-[#191920] active:bg-[#1D1D25] rounded-2xl px-3.5 py-3 w-full min-h-[64px] text-left flex items-center justify-between gap-3 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            {todayCheckIn && (
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: getCheckInDotColor(todayCheckIn) }}
                aria-hidden="true"
              />
            )}
            <span className="text-sm font-semibold text-[#F4F4F5] truncate">
              Самочувствие сегодня
            </span>
          </div>
          <div className="text-xs text-[#A1A1AA] tabular-nums truncate">
            {todayCheckIn
              ? `Силы ${todayCheckIn.energyLevel}/5 · Тело ${todayCheckIn.bodyFeel}/5 · Забитость ${todayCheckIn.sorenessLevel}/5${
                  todayCheckIn.soreMuscles && todayCheckIn.soreMuscles.length > 0
                    ? ` · ${formatMusclesCountRu(todayCheckIn.soreMuscles.length)}`
                    : ''
                }`
              : 'Отметь силы и ощущения тела'}
          </div>
        </div>

        <span className="shrink-0 inline-flex items-center justify-center min-h-[36px] px-3 rounded-xl bg-[#1E1E26] border border-[#2A2A34] text-xs font-semibold text-[#F4F4F5] whitespace-nowrap">
          {todayCheckIn ? 'Изменить' : 'Отметить'}
        </span>
      </button>

      {/* Быстрый старт тренировки */}
      <section className="space-y-2.5">
        <button
          type="button"
          onClick={onStartEmptyWorkout}
          className="btn-tactile-primary rounded-2xl min-h-[48px] w-full px-4 text-sm font-semibold flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5]"
        >
          <Plus size={18} strokeWidth={2} aria-hidden="true" />
          <span>Пустая тренировка</span>
        </button>

        {activeTemplates.length > 0 && (
          <HorizontalChipBar
            contentClassName="gap-2"
            ariaLabel="Быстрый старт по шаблону"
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
          </HorizontalChipBar>
        )}
      </section>

      {/* Список состояния мышц */}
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

      {/* Модальные окна */}
      <MuscleDetailSheet
        analysis={selectedAnalysis}
        cumulative={selectedCumulative}
        recommendedTemplates={recommendedTemplates}
        isInFocus={selectedMuscle ? isMuscleInFocus(selectedMuscle, focusGoal) : false}
        activeWorkoutSets={selectedMuscle ? (activeMuscleSets?.[selectedMuscle] ?? 0) : 0}
        onSetFocusMuscle={(muscle) => {
          setSelectedMuscle(null);
          setPreselectedFocusTarget(muscle);
          setIsFocusModalOpen(true);
        }}
        onStartTemplate={(template) => {
          setSelectedMuscle(null);
          onStartFromTemplate(template);
        }}
        onOpenWorkoutsForMuscle={
          onOpenWorkouts
            ? () => {
                setSelectedMuscle(null);
                onOpenWorkouts();
              }
            : undefined
        }
        onClose={() => setSelectedMuscle(null)}
      />
      <FocusGoalModal
        isOpen={isFocusModalOpen}
        currentGoal={focusGoal}
        preselectedTarget={preselectedFocusTarget}
        onSave={onUpdateFocusGoal}
        onClose={() => {
          setIsFocusModalOpen(false);
          setPreselectedFocusTarget(null);
        }}
      />
    </div>
  );
}
