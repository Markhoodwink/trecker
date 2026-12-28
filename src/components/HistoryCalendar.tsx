import { useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  MUSCLE_LABELS_RU,
  type CalendarDaySummary,
  type DailyCheckIn,
  type ExerciseDefinition,
  type WorkoutFeedback,
  type WorkoutIntensity,
  type WorkoutSession,
  type WorkoutTemplate,
} from '../../shared/types';
import { formatDateRu, formatTonnageKg, getTodayDateKey } from '../lib/format';
import { buildCalendarMonth, INTENSITY_LABELS_RU } from '../lib/periodization';

export interface HistoryCalendarProps {
  workouts: WorkoutSession[];
  allExercises: ExerciseDefinition[];
  dailyCheckIns: DailyCheckIn[];
  templates?: WorkoutTemplate[];
  hasActiveDraft?: boolean;
  onStartWorkoutForDate?: (dateKey: string, template?: WorkoutTemplate) => void;
  onResumeWorkout?: () => void;
  onOpenWorkout: (workoutId: string) => void;
  onOpenFeedback: (workoutId: string) => void;
  onDeleteWorkout: (workoutId: string) => void;
  onOpenCheckIn: (dateKey: string) => void;
}

const WEEKDAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;

const INTENSITY_BADGE_CLASSES: Record<WorkoutIntensity, string> = {
  light: 'bg-[#4ADE80]/[0.16] border border-[#4ADE80]/50 text-[#86EFAC]',
  medium: 'bg-[#F59E0B]/[0.18] border border-[#F59E0B]/55 text-[#FCD34D]',
  heavy: 'bg-[#EF4444]/[0.20] border border-[#EF4444]/60 text-[#FCA5A5]',
};

export function IntensityBadge({
  intensity,
  label,
  size = 'sm',
}: {
  intensity: WorkoutIntensity;
  label: string;
  size?: 'xs' | 'sm';
}) {
  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-none'
      : 'px-2 py-0.5 rounded-md text-[11px] font-semibold';
  return (
    <span className={`${sizeClass} ${INTENSITY_BADGE_CLASSES[intensity]}`}>
      {label}
    </span>
  );
}

const DAY_CELL_CLASSES: Record<'none' | WorkoutIntensity, string> = {
  none: 'bg-[#191920] border-[#24242D] text-[#D4D4D8]',
  light: 'bg-[#4ADE80]/[0.18] border-[#4ADE80]/55 text-[#86EFAC]',
  medium: 'bg-[#F59E0B]/[0.20] border-[#F59E0B]/60 text-[#FCD34D]',
  heavy: 'bg-[#EF4444]/[0.22] border-[#EF4444]/65 text-[#FCA5A5]',
};

function parseDateKeyYearMonth(dateKey: string): { year: number; monthIndex: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  return { year: Number(match[1]), monthIndex: Number(match[2]) - 1 };
}

function getWorkoutsWordRu(count: number): string {
  const m10 = count % 10;
  const m100 = count % 100;
  if (m10 === 1 && m100 !== 11) return 'тренировка';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'тренировки';
  return 'тренировок';
}

function buildDayAriaLabel(day: CalendarDaySummary): string {
  const dateLabel = formatDateRu(day.dateKey);
  const parts = [dateLabel];
  if (day.isToday) parts.push('сегодня');
  if (day.workoutsCount > 0 && day.dominantIntensity !== 'none') {
    parts.push(`${day.workoutsCount} ${getWorkoutsWordRu(day.workoutsCount)}`);
    parts.push(`интенсивность: ${INTENSITY_LABELS_RU[day.dominantIntensity].toLowerCase()}`);
  } else {
    parts.push('без тренировок');
  }
  if (day.checkIn) parts.push('есть отметка самочувствия');
  return parts.join(', ');
}

export function WorkoutFeedbackSummary({
  feedback,
  compact = false,
}: {
  feedback: WorkoutFeedback;
  compact?: boolean;
}) {
  const tightMuscles = feedback.painOrTightMuscles ?? [];
  return (
    <div
      className={`rounded-xl border border-[#26262F] bg-[#131317] ${
        compact ? 'px-2.5 py-2 space-y-1.5' : 'px-3 py-2.5 space-y-2'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#D4D4D8] tabular-nums">
        <span>
          <span className="text-[#A1A1AA]">Энергия </span>
          {feedback.energyLevel}/5
        </span>
        <span aria-hidden="true" className="text-[#52525B]">·</span>
        <span>
          <span className="text-[#A1A1AA]">Ощущения </span>
          {feedback.sessionFeel}/5
        </span>
        <span aria-hidden="true" className="text-[#52525B]">·</span>
        <span>
          <span className="text-[#A1A1AA]">Тело </span>
          {feedback.bodyReadiness}/5
        </span>
      </div>
      {tightMuscles.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {tightMuscles.map((muscle) => (
            <span
              key={muscle}
              className="px-2 py-0.5 rounded-lg bg-[#EF4444]/[0.14] border border-[#EF4444]/40 text-[11px] text-[#FCA5A5]"
            >
              {MUSCLE_LABELS_RU[muscle]}
            </span>
          ))}
        </div>
      )}
      {feedback.note && (
        <p className="text-xs text-[#A1A1AA] leading-snug">{feedback.note}</p>
      )}
    </div>
  );
}

export function HistoryCalendar({
  workouts,
  allExercises,
  dailyCheckIns,
  templates = [],
  hasActiveDraft = false,
  onStartWorkoutForDate,
  onResumeWorkout,
  onOpenWorkout,
  onOpenFeedback,
  onDeleteWorkout,
  onOpenCheckIn,
}: HistoryCalendarProps) {
  const todayKey = useMemo(() => getTodayDateKey(), []);
  const todayYm = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), monthIndex: now.getMonth() };
  }, []);

  const [viewMonth, setViewMonth] = useState<{ year: number; monthIndex: number }>(todayYm);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [addWorkoutOpen, setAddWorkoutOpen] = useState(false);

  const monthData = useMemo(
    () =>
      buildCalendarMonth(
        viewMonth.year,
        viewMonth.monthIndex,
        workouts,
        allExercises,
        dailyCheckIns,
      ),
    [viewMonth.year, viewMonth.monthIndex, workouts, allExercises, dailyCheckIns],
  );

  const selectedDay = useMemo<CalendarDaySummary | null>(() => {
    const inView = monthData.days.find((d) => d.dateKey === selectedDateKey);
    if (inView) return inView;
    const parsed = parseDateKeyYearMonth(selectedDateKey);
    if (!parsed) return null;
    const fallbackMonth = buildCalendarMonth(
      parsed.year,
      parsed.monthIndex,
      workouts,
      allExercises,
      dailyCheckIns,
    );
    return fallbackMonth.days.find((d) => d.dateKey === selectedDateKey) ?? null;
  }, [monthData.days, selectedDateKey, workouts, allExercises, dailyCheckIns]);

  const isViewingTodayMonth =
    viewMonth.year === todayYm.year && viewMonth.monthIndex === todayYm.monthIndex;

  const handleShiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.monthIndex + delta, 1);
      return { year: next.getFullYear(), monthIndex: next.getMonth() };
    });
    setConfirmDeleteId(null);
  };

  const handleJumpToday = () => {
    setViewMonth(todayYm);
    setSelectedDateKey(todayKey);
    setConfirmDeleteId(null);
  };

  const handleSelectDay = (day: CalendarDaySummary) => {
    setSelectedDateKey(day.dateKey);
    setConfirmDeleteId(null);
    setAddWorkoutOpen(false);
    if (!day.isCurrentMonth) {
      const parsed = parseDateKeyYearMonth(day.dateKey);
      if (parsed) setViewMonth(parsed);
    }
  };

  const activeTemplates = useMemo(
    () => templates.filter((t) => !t.deletedAt),
    [templates],
  );

  const { summary } = monthData;
  const checkIn = selectedDay?.checkIn ?? null;
  const soreMuscles = checkIn?.soreMuscles ?? [];
  const dayWorkouts = selectedDay?.workouts ?? [];

  return (
    <div className="space-y-4">
      <section className="card-elevated rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Предыдущий месяц"
            onClick={() => handleShiftMonth(-1)}
            className="btn-tactile-secondary min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center shrink-0"
          >
            <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1 flex flex-col items-center gap-1">
            <h2 className="text-sm font-semibold text-[#F4F4F5] truncate">
              {monthData.monthLabelRu}
            </h2>
            {!isViewingTodayMonth && (
              <button
                type="button"
                onClick={handleJumpToday}
                className="px-2.5 py-0.5 rounded-full bg-[#191920] border border-[#26262F] text-[11px] font-medium text-[#D4D4D8] hover:text-[#F4F4F5] transition-colors"
              >
                Сегодня
              </button>
            )}
          </div>

          <button
            type="button"
            aria-label="Следующий месяц"
            onClick={() => handleShiftMonth(1)}
            className="btn-tactile-secondary min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center shrink-0"
          >
            <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEKDAYS_RU.map((label) => (
            <span
              key={label}
              className="text-[11px] font-medium text-[#A1A1AA] py-0.5"
              aria-hidden="true"
            >
              {label}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5" role="group" aria-label={`Календарь за ${monthData.monthLabelRu}`}>
          {monthData.days.map((day) => {
            const isSelected = day.dateKey === selectedDateKey;
            const ringClass = isSelected ? 'ring-2 ring-[#F4F4F5]' : '';
            const todayBorderClass =
              day.isToday && !isSelected && day.dominantIntensity === 'none'
                ? 'border-[#52525B]'
                : '';
            return (
              <button
                key={day.dateKey}
                type="button"
                aria-label={buildDayAriaLabel(day)}
                aria-pressed={isSelected}
                onClick={() => handleSelectDay(day)}
                className={`relative aspect-square min-h-[42px] rounded-xl border text-xs font-semibold tabular-nums flex items-center justify-center transition-colors ${
                  DAY_CELL_CLASSES[day.dominantIntensity]
                } ${todayBorderClass} ${day.isCurrentMonth ? '' : 'opacity-35'} ${ringClass}`}
              >
                <span
                  className={
                    day.isToday
                      ? 'underline decoration-[#F4F4F5]/75 decoration-[1.5px] underline-offset-[3px]'
                      : undefined
                  }
                >
                  {day.dayNumber}
                </span>
                {day.workoutsCount > 1 && (
                  <span
                    className="absolute top-0.5 right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#09090B]/85 border border-[#26262F] text-[9px] leading-none text-[#F4F4F5] inline-flex items-center justify-center tabular-nums"
                    aria-hidden="true"
                  >
                    {day.workoutsCount}
                  </span>
                )}
                {day.checkIn !== null && (
                  <span
                    className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#F4F4F5]/85"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pt-1 border-t border-[#26262F] text-[11px] text-[#A1A1AA]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[#4ADE80]/60 border border-[#4ADE80]" aria-hidden="true" />
            Лёгкая
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[#F59E0B]/60 border border-[#F59E0B]" aria-hidden="true" />
            Средняя
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[#EF4444]/65 border border-[#EF4444]" aria-hidden="true" />
            Тяжёлая
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F4F4F5]/85" aria-hidden="true" />
            Самочувствие
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="card-inset rounded-xl px-2.5 py-2 text-center">
            <div className="text-[11px] text-[#A1A1AA]">Тренировок</div>
            <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums mt-0.5">
              {summary.workoutsCount}
            </div>
          </div>
          <div className="card-inset rounded-xl px-2.5 py-2 text-center">
            <div className="text-[11px] text-[#A1A1AA]">Л / С / Т</div>
            <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums mt-0.5">
              <span className="text-[#86EFAC]">{summary.lightCount}</span>
              <span className="text-[#52525B]"> / </span>
              <span className="text-[#FCD34D]">{summary.mediumCount}</span>
              <span className="text-[#52525B]"> / </span>
              <span className="text-[#FCA5A5]">{summary.heavyCount}</span>
            </div>
          </div>
          <div className="card-inset rounded-xl px-2.5 py-2 text-center">
            <div className="text-[11px] text-[#A1A1AA]">Тоннаж</div>
            <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums mt-0.5 truncate">
              {formatTonnageKg(summary.totalTonnageKg)}
            </div>
          </div>
        </div>
      </section>

      <section className="card-elevated rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#F4F4F5] truncate">
              {formatDateRu(selectedDateKey)}
            </h3>
            {selectedDay?.isToday && (
              <div className="text-[11px] text-[#A1A1AA]">Сегодня</div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onStartWorkoutForDate && (
              <button
                type="button"
                onClick={() => setAddWorkoutOpen((prev) => !prev)}
                className="btn-tactile-primary min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Plus size={15} strokeWidth={2} aria-hidden="true" />
                <span>Тренировка</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenCheckIn(selectedDateKey)}
              className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#F4F4F5] inline-flex items-center gap-1.5 shrink-0"
            >
              <Activity size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{checkIn ? 'Изменить самочувствие' : 'Самочувствие'}</span>
            </button>
          </div>
        </div>

        {addWorkoutOpen && onStartWorkoutForDate && (
          <div className="card-inset rounded-xl border-[#EF4444]/40 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#F4F4F5]">
                Добавить тренировку за {formatDateRu(selectedDateKey)}
              </div>
              <button
                type="button"
                onClick={() => setAddWorkoutOpen(false)}
                className="text-xs text-[#A1A1AA] hover:text-[#F4F4F5] px-2 py-1"
              >
                Отмена
              </button>
            </div>
            {hasActiveDraft && (
              <div className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/[0.10] px-2.5 py-2 space-y-2">
                <p className="text-[11px] text-[#FCD34D] leading-snug">
                  У тебя уже есть незавершённая тренировка. Новая запись заменит текущий черновик.
                </p>
                {onResumeWorkout && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddWorkoutOpen(false);
                      onResumeWorkout();
                    }}
                    className="btn-tactile-secondary w-full min-h-[40px] rounded-lg text-xs font-semibold text-[#F4F4F5]"
                  >
                    Перейти к текущей
                  </button>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setAddWorkoutOpen(false);
                onStartWorkoutForDate(selectedDateKey);
              }}
              className="btn-tactile-primary w-full min-h-[44px] rounded-xl text-xs font-semibold"
            >
              Пустая тренировка
            </button>
            {activeTemplates.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#A1A1AA]">Или выбери шаблон</div>
                <div className="flex flex-wrap gap-1.5">
                  {activeTemplates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setAddWorkoutOpen(false);
                        onStartWorkoutForDate(selectedDateKey, tpl);
                      }}
                      className="btn-tactile-secondary min-h-[40px] px-3 rounded-lg text-xs font-medium text-[#F4F4F5]"
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {checkIn && (
          <div className="rounded-xl border border-[#26262F] bg-[#131317] px-3 py-2.5 space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#D4D4D8] tabular-nums">
              <span>
                <span className="text-[#A1A1AA]">Силы </span>
                {checkIn.energyLevel}/5
              </span>
              <span aria-hidden="true" className="text-[#52525B]">·</span>
              <span>
                <span className="text-[#A1A1AA]">Тело </span>
                {checkIn.bodyFeel}/5
              </span>
              <span aria-hidden="true" className="text-[#52525B]">·</span>
              <span>
                <span className="text-[#A1A1AA]">Забитость </span>
                {checkIn.sorenessLevel}/5
              </span>
            </div>
            {soreMuscles.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {soreMuscles.map((muscle) => (
                  <span
                    key={muscle}
                    className="px-2 py-0.5 rounded-lg bg-[#F59E0B]/[0.14] border border-[#F59E0B]/40 text-[11px] text-[#FCD34D]"
                  >
                    {MUSCLE_LABELS_RU[muscle]}
                  </span>
                ))}
              </div>
            )}
            {checkIn.note && (
              <p className="text-xs text-[#A1A1AA] leading-snug">{checkIn.note}</p>
            )}
          </div>
        )}

        {dayWorkouts.length === 0 ? (
          <div className="card-inset rounded-xl px-4 py-6 text-center text-xs text-[#A1A1AA]">
            В этот день тренировок не записано
          </div>
        ) : (
          <div className="space-y-2.5">
            {dayWorkouts.map((item) => {
              const { workout } = item;
              const isConfirmDelete = confirmDeleteId === workout.id;
              return (
                <article
                  key={workout.id}
                  className="card-inset rounded-xl p-3 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <IntensityBadge
                          intensity={item.intensity}
                          label={item.intensityLabelRu}
                        />
                        <span className="text-xs text-[#A1A1AA] tabular-nums">
                          {item.workingSets} подх. · {formatTonnageKg(item.tonnageKg)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#F4F4F5] truncate">
                        {workout.title}
                      </div>
                    </div>
                  </div>

                  {workout.feedback && (
                    <WorkoutFeedbackSummary feedback={workout.feedback} compact />
                  )}

                  {isConfirmDelete ? (
                    <div className="rounded-xl border border-[#991B1B] bg-[#7F1D1D]/20 p-2.5 space-y-2">
                      <div className="text-xs font-medium text-[#F4F4F5]">
                        Удалить тренировку из журнала?
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="btn-tactile-secondary flex-1 min-h-[44px] rounded-xl text-xs font-medium text-[#D4D4D8]"
                        >
                          Отмена
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteWorkout(workout.id);
                            setConfirmDeleteId(null);
                          }}
                          className="btn-tactile-primary flex-1 min-h-[44px] rounded-xl text-xs font-semibold"
                        >
                          Подтвердить
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenWorkout(workout.id)}
                        className="btn-tactile-secondary flex-1 min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#F4F4F5]"
                      >
                        Открыть
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFeedback(workout.id)}
                        className="btn-tactile-secondary flex-1 min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#F4F4F5] inline-flex items-center justify-center gap-1.5"
                      >
                        <MessageSquare size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          {workout.feedback ? 'Изменить ощущения' : 'Оценить ощущения'}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Удалить тренировку ${workout.title}`}
                        onClick={() => setConfirmDeleteId(workout.id)}
                        className="btn-tactile-secondary min-h-[44px] min-w-[44px] rounded-xl text-[#A1A1AA] hover:text-[#EF4444] inline-flex items-center justify-center shrink-0"
                      >
                        <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
