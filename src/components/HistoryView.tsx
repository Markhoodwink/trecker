import { useId, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Dumbbell, MessageSquare, Pencil, Trash2, TrendingUp } from 'lucide-react';
import {
  MUSCLE_LABELS_RU,
  type DailyCheckIn,
  type ExerciseDefinition,
  type ExerciseInputMode,
  type ExerciseProgressPoint,
  type MuscleAnalysis,
  type MuscleGroup,
  type PeriodizationAnalysis,
  type TrainingFocusGoal,
  type WorkoutSession,
  type WorkoutTemplate,
} from '../../shared/types';
import { getExerciseProgressSeries } from '../lib/analytics';
import { formatDateRu, formatSetBriefRu, formatTonnageKg, formatWeightKg } from '../lib/format';
import { dateKeyToNoonIso } from '../lib/liveWorkoutLoad';
import { classifyWorkoutIntensity, toLocalDateKey } from '../lib/periodization';
import { AiStatsExportCard } from './AiStatsExportCard';
import { ExerciseIllustration } from './ExerciseIllustration';
import {
  HistoryCalendar,
  IntensityBadge,
  WorkoutFeedbackSummary,
} from './HistoryCalendar';
import { PeriodizationPanel } from './PeriodizationPanel';

export type HistorySubTab = 'calendar' | 'list' | 'analysis';

export interface HistoryViewProps {
  workouts: WorkoutSession[];
  allExercises: ExerciseDefinition[];
  dailyCheckIns: DailyCheckIn[];
  periodization: PeriodizationAnalysis;
  muscles: Record<MuscleGroup, MuscleAnalysis>;
  focusGoal?: TrainingFocusGoal;
  templates?: WorkoutTemplate[];
  hasActiveDraft?: boolean;
  activeSubTab?: HistorySubTab;
  onChangeSubTab?: (tab: HistorySubTab) => void;
  onStartWorkoutForDate?: (dateKey: string, template?: WorkoutTemplate) => void;
  onResumeWorkout?: () => void;
  onUpdateWorkout: (session: WorkoutSession) => void;
  onDeleteWorkout: (id: string) => void;
  onOpenFeedbackModal: (workoutId: string) => void;
  onOpenCheckInModal: (dateKey: string) => void;
}

type ProgressMetric = 'e1rm' | 'weight' | 'reps' | 'tonnage';
interface MetricOption { id: ProgressMetric; label: string; unit: string; }

function getMetricsForMode(inputMode: ExerciseInputMode): MetricOption[] {
  if (inputMode === 'assisted') {
    return [{ id: 'weight', label: 'Противовес', unit: 'кг' }, { id: 'reps', label: 'Повторения', unit: 'повт' }];
  }
  if (inputMode === 'bodyweight') {
    return [
      { id: 'weight', label: 'Доп. вес', unit: 'кг' },
      { id: 'reps', label: 'Повторения', unit: 'повт' },
      { id: 'tonnage', label: 'Тоннаж', unit: 'кг' },
    ];
  }
  return [
    { id: 'e1rm', label: '1ПМ (e1RM)', unit: 'кг' },
    { id: 'weight', label: 'Макс. вес', unit: 'кг' },
    { id: 'reps', label: 'Повторения', unit: 'повт' },
    { id: 'tonnage', label: 'Тоннаж', unit: 'кг' },
  ];
}

function getPointValue(point: ExerciseProgressPoint, metric: ProgressMetric): number | null {
  switch (metric) {
    case 'e1rm': return point.bestE1RmKg;
    case 'weight': return point.maxWeightKg;
    case 'reps': return point.maxReps;
    case 'tonnage': return point.tonnageKg;
  }
}

function formatMetricValue(value: number, metric: ProgressMetric): string {
  if (metric === 'tonnage') return formatTonnageKg(value);
  if (metric === 'reps') return `${Math.round(value)}`;
  return `${formatWeightKg(value)} кг`;
}

function getWorkoutSummary(
  workout: WorkoutSession,
  exerciseMap: Map<string, ExerciseDefinition>,
): { workingSets: number; tonnageKg: number; topMuscles: MuscleGroup[] } {
  let workingSets = 0;
  let tonnageKg = 0;
  const muscleCounts = new Map<MuscleGroup, number>();
  for (const log of workout.exercises) {
    const def = exerciseMap.get(log.exerciseId);
    const activeSets = log.sets.filter((s) => !s.isWarmup && s.completed && s.reps > 0);
    workingSets += activeSets.length;
    for (const set of activeSets) {
      if (def?.inputMode !== 'assisted' && set.weightKg > 0) tonnageKg += set.weightKg * set.reps;
    }
    if (def && activeSets.length > 0) {
      for (const muscle of def.primaryMuscles) {
        muscleCounts.set(muscle, (muscleCounts.get(muscle) ?? 0) + activeSets.length);
      }
    }
  }
  const topMuscles = Array.from(muscleCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([m]) => m);
  return { workingSets, tonnageKg: Math.round(tonnageKg), topMuscles };
}

function ProgressChart({ points, metric, unit }: { points: ExerciseProgressPoint[]; metric: ProgressMetric; unit: string }) {
  const rawId = useId();
  const areaGradId = `progress-area-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const validPoints = points
    .map((point) => ({ point, value: getPointValue(point, metric) }))
    .filter((e): e is { point: ExerciseProgressPoint; value: number } => e.value !== null && Number.isFinite(e.value));

  if (validPoints.length === 0) {
    return (
      <div className="card-inset rounded-2xl px-4 py-8 text-center text-sm text-[#A1A1AA]">
        Для выбранной метрики пока нет данных.
      </div>
    );
  }

  const width = 320;
  const height = 180;
  const padLeft = 42;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baselineY = padTop + plotH;

  const values = validPoints.map((p) => p.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = rawMax - rawMin;
  const minVal = span === 0 ? Math.max(0, rawMin - Math.max(1, rawMin * 0.1)) : Math.max(0, rawMin - span * 0.15);
  const maxVal = span === 0 ? rawMax + Math.max(1, rawMax * 0.1) : rawMax + span * 0.15;
  const safeSpan = Math.max(0.01, maxVal - minVal);

  const coords = validPoints.map((entry, idx) => ({
    x: validPoints.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (validPoints.length - 1)) * plotW,
    y: padTop + plotH - ((entry.value - minVal) / safeSpan) * plotH,
    point: entry.point,
    value: entry.value,
  }));

  const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
      : '';

  const gridLines = [0, 0.5, 1].map((ratio) => {
    const val = minVal + ratio * safeSpan;
    return {
      y: padTop + plotH - ratio * plotH,
      label: metric === 'tonnage' || metric === 'reps' ? String(Math.round(val)) : formatWeightKg(val),
    };
  });

  const midCoord = coords.length >= 3 ? coords[Math.floor(coords.length / 2)] : null;
  const axisTextProps = { fill: '#A1A1AA', fontSize: 9.5, style: { fontVariantNumeric: 'tabular-nums' as const } };

  return (
    <div className="card-inset rounded-2xl p-3">
      <div className="flex items-center justify-between px-1 mb-1.5">
        <span className="text-xs font-medium text-[#A1A1AA]">{unit}</span>
        <span className="text-xs font-medium text-[#D4D4D8] tabular-nums">
          Последнее: {formatMetricValue(coords[coords.length - 1].value, metric)}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" role="img" aria-label="График прогресса по упражнению">
        <defs>
          <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EF4444" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
          </linearGradient>
        </defs>
        {gridLines.map((line, idx) => (
          <g key={idx}>
            <line x1={padLeft} y1={line.y} x2={width - padRight} y2={line.y} stroke="#26262E" strokeWidth="1" strokeDasharray="3 3" />
            <text x={padLeft - 6} y={line.y + 3.5} textAnchor="end" {...axisTextProps}>{line.label}</text>
          </g>
        ))}
        {coords.length > 1 && (
          <>
            <path d={areaPath} fill={`url(#${areaGradId})`} />
            <path d={linePath} fill="none" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {coords.map((c, idx) => (
          <circle
            key={`${c.point.date}-${idx}`}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 4.5 : 3.2}
            fill="#EF4444"
            stroke="#1B1B21"
            strokeWidth="1.6"
          />
        ))}
        {coords.length === 1 ? (
          <text x={coords[0].x} y={height - 10} textAnchor="middle" {...axisTextProps}>{coords[0].point.label}</text>
        ) : (
          <>
            <text x={padLeft} y={height - 10} textAnchor="start" {...axisTextProps}>{coords[0].point.label}</text>
            {midCoord && <text x={midCoord.x} y={height - 10} textAnchor="middle" {...axisTextProps}>{midCoord.point.label}</text>}
            <text x={width - padRight} y={height - 10} textAnchor="end" {...axisTextProps}>{coords[coords.length - 1].point.label}</text>
          </>
        )}
      </svg>
    </div>
  );
}

export function HistoryView({
  workouts,
  allExercises,
  dailyCheckIns,
  periodization,
  muscles,
  focusGoal,
  templates = [],
  hasActiveDraft = false,
  activeSubTab: controlledSubTab,
  onChangeSubTab,
  onStartWorkoutForDate,
  onResumeWorkout,
  onUpdateWorkout,
  onDeleteWorkout,
  onOpenFeedbackModal,
  onOpenCheckInModal,
}: HistoryViewProps) {
  const [internalSubTab, setInternalSubTab] = useState<HistorySubTab>('calendar');
  const activeSubTab = controlledSubTab ?? internalSubTab;
  const setSubTab = (tab: HistorySubTab) => {
    if (onChangeSubTab) onChangeSubTab(tab);
    if (controlledSubTab === undefined) setInternalSubTab(tab);
  };
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<WorkoutSession | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [selectedMetric, setSelectedMetric] = useState<ProgressMetric>('e1rm');

  const exerciseMap = useMemo(() => new Map(allExercises.map((ex) => [ex.id, ex])), [allExercises]);

  const sortedWorkouts = useMemo(
    () =>
      workouts
        .filter((w) => !w.deletedAt)
        .sort((a, b) => Date.parse(b.finishedAt || b.startedAt) - Date.parse(a.finishedAt || a.startedAt)),
    [workouts],
  );

  const intensityById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof classifyWorkoutIntensity>>();
    for (const w of sortedWorkouts) {
      map.set(w.id, classifyWorkoutIntensity(w, allExercises, sortedWorkouts));
    }
    return map;
  }, [sortedWorkouts, allExercises]);

  const handleOpenWorkoutFromCalendar = (workoutId: string) => {
    setExpandedId(workoutId);
    setEditingDraft(null);
    setConfirmDeleteId(null);
    setSubTab('list');
  };

  const exerciseCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of sortedWorkouts) {
      for (const log of w.exercises) {
        if (log.sets.some((s) => !s.isWarmup && s.completed && s.reps > 0)) {
          counts.set(log.exerciseId, (counts.get(log.exerciseId) ?? 0) + 1);
        }
      }
    }
    return counts;
  }, [sortedWorkouts]);

  const availableExercises = useMemo(
    () =>
      allExercises
        .filter((e) => !e.deletedAt)
        .sort((a, b) => {
          const diff = (exerciseCounts.get(b.id) ?? 0) - (exerciseCounts.get(a.id) ?? 0);
          return diff !== 0 ? diff : a.name.localeCompare(b.name, 'ru');
        }),
    [allExercises, exerciseCounts],
  );

  const activeExerciseId =
    selectedExerciseId && exerciseMap.has(selectedExerciseId)
      ? selectedExerciseId
      : (availableExercises[0]?.id ?? '');
  const activeExercise = exerciseMap.get(activeExerciseId) ?? null;
  const metricOptions = useMemo(() => getMetricsForMode(activeExercise?.inputMode ?? 'weighted'), [activeExercise]);
  const effectiveMetric = metricOptions.some((m) => m.id === selectedMetric) ? selectedMetric : metricOptions[0].id;
  const activeMetricOption = metricOptions.find((m) => m.id === effectiveMetric) ?? metricOptions[0];

  const progressPoints = useMemo(
    () => (activeExercise ? getExerciseProgressSeries(sortedWorkouts, activeExercise.id, activeExercise.inputMode) : []),
    [sortedWorkouts, activeExercise],
  );

  const handleToggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
    setEditingDraft(null);
    setConfirmDeleteId(null);
  };

  const handleStartEdit = (session: WorkoutSession) => {
    setEditingDraft({ ...session, exercises: session.exercises.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s })) })) });
    setConfirmDeleteId(null);
  };

  const handleDraftSetChange = (exIdx: number, setIdx: number, field: 'weightKg' | 'reps', rawValue: string) => {
    const parsed = Number(rawValue.replace(',', '.'));
    const nextVal = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    setEditingDraft((prev) =>
      prev
        ? {
            ...prev,
            exercises: prev.exercises.map((ex, ei) =>
              ei !== exIdx
                ? ex
                : { ...ex, sets: ex.sets.map((s, si) => (si === setIdx ? { ...s, [field]: field === 'reps' ? Math.round(nextVal) : nextVal } : s)) },
            ),
          }
        : null,
    );
  };

  const handleSaveEdit = () => {
    if (!editingDraft) return;
    onUpdateWorkout({
      ...editingDraft,
      title: editingDraft.title.trim() || 'Тренировка',
      notes: editingDraft.notes?.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    setEditingDraft(null);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#141419] border border-[#24242D]">
        {([
          { id: 'calendar', label: 'Календарь' },
          { id: 'list', label: 'Список' },
          { id: 'analysis', label: 'Анализ' },
        ] as const).map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[44px] px-1 rounded-lg text-xs sm:text-sm transition-colors ${
                active
                  ? 'bg-[#D94646] font-semibold text-[#F4F4F5]'
                  : 'font-medium text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeSubTab === 'calendar' ? (
        <HistoryCalendar
          workouts={sortedWorkouts}
          allExercises={allExercises}
          dailyCheckIns={dailyCheckIns}
          templates={templates}
          hasActiveDraft={hasActiveDraft}
          onStartWorkoutForDate={onStartWorkoutForDate}
          onResumeWorkout={onResumeWorkout}
          onOpenWorkout={handleOpenWorkoutFromCalendar}
          onOpenFeedback={onOpenFeedbackModal}
          onDeleteWorkout={(id) => {
            onDeleteWorkout(id);
            if (expandedId === id) setExpandedId(null);
          }}
          onOpenCheckIn={onOpenCheckInModal}
        />
      ) : activeSubTab === 'list' ? (
        sortedWorkouts.length === 0 ? (
          <div className="card-elevated rounded-2xl px-5 py-10 text-center space-y-2">
            <Dumbbell size={28} strokeWidth={1.75} className="mx-auto text-[#A1A1AA]" aria-hidden="true" />
            <div className="text-sm font-semibold text-[#F4F4F5]">История пока пуста</div>
            <div className="text-xs text-[#A1A1AA]">Завершённые тренировки появятся здесь с разбором подходов и тоннажа.</div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedWorkouts.map((workout) => {
              const isExpanded = expandedId === workout.id;
              const isEditing = editingDraft?.id === workout.id;
              const isConfirmDelete = confirmDeleteId === workout.id;
              const summary = getWorkoutSummary(workout, exerciseMap);
              const intensityInfo = intensityById.get(workout.id);

              return (
                <article key={workout.id} className="card-elevated rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => handleToggleExpand(workout.id)}
                    className="w-full min-h-[72px] px-4 py-3 text-left flex items-start justify-between gap-3 hover:bg-[#1B1B21]/60 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#A1A1AA] tabular-nums">
                        <span>{formatDateRu(workout.finishedAt || workout.startedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{summary.workingSets} подх.</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTonnageKg(summary.tonnageKg)}</span>
                        {intensityInfo && (
                          <IntensityBadge
                            intensity={intensityInfo.intensity}
                            label={intensityInfo.labelRu}
                            size="xs"
                          />
                        )}
                      </div>
                      <div className="text-sm font-semibold text-[#F4F4F5] truncate">{workout.title}</div>
                      {summary.topMuscles.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {summary.topMuscles.map((muscle) => (
                            <span key={muscle} className="px-2 py-0.5 rounded-lg bg-[#1B1B21] border border-[#26262E] text-[11px] text-[#D4D4D8]">
                              {MUSCLE_LABELS_RU[muscle]}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="pt-1 text-[#A1A1AA] shrink-0">
                      {isExpanded ? <ChevronUp size={18} strokeWidth={1.75} aria-hidden="true" /> : <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[#26262E] px-4 py-3.5 space-y-4">
                      {isEditing && editingDraft ? (
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label htmlFor={`edit-w-title-${workout.id}`} className="block text-xs font-medium text-[#A1A1AA]">Название</label>
                            <input
                              id={`edit-w-title-${workout.id}`}
                              type="text"
                              value={editingDraft.title}
                              onChange={(e) => setEditingDraft({ ...editingDraft, title: e.target.value })}
                              className="card-inset w-full min-h-[44px] px-3 rounded-xl text-base text-[#F4F4F5] focus:outline-none focus:border-[#EF4444]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor={`edit-w-date-${workout.id}`} className="block text-xs font-medium text-[#A1A1AA]">Дата тренировки</label>
                            <input
                              id={`edit-w-date-${workout.id}`}
                              type="date"
                              value={toLocalDateKey(new Date(Date.parse(editingDraft.finishedAt || editingDraft.startedAt) || Date.now()))}
                              onChange={(e) => {
                                const iso = dateKeyToNoonIso(e.target.value);
                                if (!iso) return;
                                setEditingDraft({ ...editingDraft, startedAt: iso, finishedAt: iso });
                              }}
                              className="card-inset w-full min-h-[44px] px-3 rounded-xl text-base tabular-nums text-[#F4F4F5] focus:outline-none focus:border-[#EF4444]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor={`edit-w-notes-${workout.id}`} className="block text-xs font-medium text-[#A1A1AA]">Заметка</label>
                            <textarea
                              id={`edit-w-notes-${workout.id}`}
                              rows={2}
                              value={editingDraft.notes ?? ''}
                              onChange={(e) => setEditingDraft({ ...editingDraft, notes: e.target.value })}
                              placeholder="Самочувствие, техника, замечания"
                              className="card-inset w-full px-3 py-2 rounded-xl text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#EF4444] resize-none"
                            />
                          </div>
                          <div className="space-y-3">
                            {editingDraft.exercises.map((exLog, exIdx) => {
                              const def = exerciseMap.get(exLog.exerciseId);
                              let workIndex = 0;
                              return (
                                <div key={exLog.id} className="card-inset rounded-xl p-3 space-y-2">
                                  <div className="text-sm font-semibold text-[#F4F4F5] truncate">{def ? def.name : 'Упражнение'}</div>
                                  {exLog.sets.map((set, setIdx) => {
                                    if (!set.isWarmup) workIndex += 1;
                                    return (
                                      <div key={set.id} className="grid grid-cols-[28px_1fr_1fr] items-center gap-2">
                                        <span className={`text-xs font-semibold text-center tabular-nums ${set.isWarmup ? 'text-[#A1A1AA]' : 'text-[#D4D4D8]'}`}>
                                          {set.isWarmup ? 'Р' : workIndex}
                                        </span>
                                        <input
                                          type="number"
                                          inputMode="decimal"
                                          min="0"
                                          step="0.5"
                                          aria-label="Вес (кг)"
                                          value={set.weightKg}
                                          onChange={(e) => handleDraftSetChange(exIdx, setIdx, 'weightKg', e.target.value)}
                                          className="w-full min-h-[44px] px-2.5 rounded-lg bg-[#131317] border border-[#26262E] text-base text-[#F4F4F5] tabular-nums focus:outline-none focus:border-[#EF4444]"
                                        />
                                        <input
                                          type="number"
                                          inputMode="numeric"
                                          min="0"
                                          step="1"
                                          aria-label="Повторения"
                                          value={set.reps}
                                          onChange={(e) => handleDraftSetChange(exIdx, setIdx, 'reps', e.target.value)}
                                          className="w-full min-h-[44px] px-2.5 rounded-lg bg-[#131317] border border-[#26262E] text-base text-[#F4F4F5] tabular-nums focus:outline-none focus:border-[#EF4444]"
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })}
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingDraft(null)}
                              className="btn-tactile-secondary flex-1 min-h-[44px] rounded-xl text-sm font-medium text-[#D4D4D8]"
                            >
                              Отмена
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveEdit}
                              className="btn-tactile-primary flex-1 min-h-[44px] rounded-xl text-sm font-semibold"
                            >
                              Сохранить
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {workout.feedback && (
                            <WorkoutFeedbackSummary feedback={workout.feedback} />
                          )}
                          {workout.notes && (
                            <p className="card-inset text-xs text-[#D4D4D8] rounded-xl px-3 py-2">{workout.notes}</p>
                          )}
                          <div className="space-y-3">
                            {workout.exercises.map((exLog) => {
                              const def = exerciseMap.get(exLog.exerciseId);
                              const inputMode: ExerciseInputMode = def?.inputMode ?? 'weighted';
                              let workNum = 0;
                              return (
                                <div key={exLog.id} className="space-y-2">
                                  <div className="flex items-center gap-2.5">
                                    {def ? (
                                      <ExerciseIllustration
                                        pose={def.pose}
                                        exerciseId={def.id}
                                        imageUrl={def.imageUrl}
                                        primaryMuscles={def.primaryMuscles}
                                        secondaryMuscles={def.secondaryMuscles}
                                        size="sm"
                                      />
                                    ) : (
                                      <div className="w-12 h-12 rounded-xl bg-[#1B1B21] border border-[#26262E] shrink-0" />
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <div className="text-sm font-semibold text-[#F4F4F5] line-clamp-2 leading-snug">{def ? def.name : 'Удалённое упражнение'}</div>
                                      {exLog.notes && <div className="text-xs text-[#A1A1AA] truncate">{exLog.notes}</div>}
                                    </div>
                                  </div>
                                  <div className="card-inset rounded-xl divide-y divide-[#26262E]">
                                    {exLog.sets.map((set) => {
                                      if (!set.isWarmup) workNum += 1;
                                      return (
                                        <div key={set.id} className={`px-3 py-2 flex items-center justify-between gap-2 text-xs tabular-nums ${set.isWarmup ? 'text-[#A1A1AA]' : 'text-[#F4F4F5]'}`}>
                                          <span className="flex items-center gap-2">
                                            {set.isWarmup ? (
                                              <span className="w-5 h-5 rounded bg-[#131317] border border-[#26262E] text-[10px] font-semibold text-[#A1A1AA] inline-flex items-center justify-center">Р</span>
                                            ) : (
                                              <span className="w-5 text-center text-[#D4D4D8] font-medium">{workNum}</span>
                                            )}
                                            <span>{formatSetBriefRu(set, inputMode)}</span>
                                          </span>
                                          {set.isWarmup && <span className="text-[11px] text-[#A1A1AA]">Разминка</span>}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {isConfirmDelete ? (
                            <div className="card-inset border-[#991B1B] bg-[#7F1D1D]/20 rounded-xl p-3 space-y-2.5">
                              <div className="text-xs font-medium text-[#F4F4F5]">Удалить тренировку из журнала?</div>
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
                                  onClick={() => { onDeleteWorkout(workout.id); setConfirmDeleteId(null); setExpandedId(null); }}
                                  className="btn-tactile-primary flex-1 min-h-[44px] rounded-xl text-xs font-semibold"
                                >
                                  Подтвердить
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <button
                                type="button"
                                onClick={() => onOpenFeedbackModal(workout.id)}
                                className="btn-tactile-secondary w-full min-h-[44px] rounded-xl text-xs font-semibold text-[#F4F4F5] flex items-center justify-center gap-1.5"
                              >
                                <MessageSquare size={15} strokeWidth={1.75} aria-hidden="true" />
                                {workout.feedback ? 'Изменить ощущения' : 'Оценить ощущения'}
                              </button>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(workout)}
                                  className="btn-tactile-secondary flex-1 min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                                >
                                  <Pencil size={15} strokeWidth={1.75} aria-hidden="true" />
                                  Изменить
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(workout.id)}
                                  className="btn-tactile-secondary min-h-[44px] px-4 rounded-xl text-xs font-medium text-[#A1A1AA] hover:text-[#EF4444] flex items-center justify-center gap-1.5"
                                >
                                  <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                                  Удалить
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-5">
          <PeriodizationPanel analysis={periodization} />

          <AiStatsExportCard
            workouts={sortedWorkouts}
            dailyCheckIns={dailyCheckIns}
            allExercises={allExercises}
            muscles={muscles}
            periodization={periodization}
            focusGoal={focusGoal}
          />

          <div className="space-y-4 pt-1 border-t border-[#26262F]">
            <h2 className="text-sm font-semibold text-[#F4F4F5]">Прогресс по упражнению</h2>
            <div className="space-y-1.5">
            <label htmlFor="progress-exercise-select" className="block text-xs font-medium text-[#A1A1AA]">Упражнение</label>
            <select
              id="progress-exercise-select"
              value={activeExerciseId}
              onChange={(e) => setSelectedExerciseId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#131317] border border-[#26262E] text-base text-[#F4F4F5] focus:outline-none focus:border-[#EF4444]"
            >
              {availableExercises.map((ex) => {
                const count = exerciseCounts.get(ex.id) ?? 0;
                return <option key={ex.id} value={ex.id}>{ex.name}{count > 0 ? ` (${count})` : ''}</option>;
              })}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {metricOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={option.id === effectiveMetric}
                onClick={() => setSelectedMetric(option.id)}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold ${
                  option.id === effectiveMetric ? 'btn-tactile-primary' : 'btn-tactile-secondary text-[#A1A1AA]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {progressPoints.length === 0 ? (
            <div className="card-elevated rounded-2xl px-5 py-10 text-center space-y-2">
              <TrendingUp size={28} strokeWidth={1.75} className="mx-auto text-[#A1A1AA]" aria-hidden="true" />
              <div className="text-sm font-semibold text-[#F4F4F5]">Данных пока нет</div>
              <div className="text-xs text-[#A1A1AA]">Выполни хотя бы одну тренировку с этим упражнением, чтобы увидеть график.</div>
            </div>
          ) : (
            <>
              <ProgressChart points={progressPoints} metric={effectiveMetric} unit={activeMetricOption.unit} />
              <div className="card-elevated rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#26262E] text-xs font-semibold text-[#D4D4D8]">Последние сессии</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[#26262E] text-[#A1A1AA]">
                        <th className="py-2 px-3 text-left font-medium">Дата</th>
                        <th className="py-2 px-3 text-right font-medium">{activeMetricOption.label}</th>
                        <th className="py-2 px-3 text-right font-medium">Подх.</th>
                        {activeExercise?.inputMode !== 'assisted' && <th className="py-2 px-3 text-right font-medium">Тоннаж</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#26262E] tabular-nums">
                      {[...progressPoints].reverse().slice(0, 12).map((point, idx) => {
                        const val = getPointValue(point, effectiveMetric);
                        return (
                          <tr key={`${point.date}-${idx}`}>
                            <td className="py-2.5 px-3 text-[#F4F4F5] whitespace-nowrap">{formatDateRu(point.date)}</td>
                            <td className="py-2.5 px-3 text-right text-[#F4F4F5] font-semibold whitespace-nowrap">
                              {val !== null ? formatMetricValue(val, effectiveMetric) : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#A1A1AA]">{point.workingSets}</td>
                            {activeExercise?.inputMode !== 'assisted' && (
                              <td className="py-2.5 px-3 text-right text-[#A1A1AA] whitespace-nowrap">{formatTonnageKg(point.tonnageKg)}</td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
