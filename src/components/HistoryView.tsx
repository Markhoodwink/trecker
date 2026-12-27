import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Dumbbell, Pencil, Trash2, TrendingUp } from 'lucide-react';
import {
  MUSCLE_LABELS_RU,
  type ExerciseDefinition,
  type ExerciseInputMode,
  type ExerciseProgressPoint,
  type MuscleGroup,
  type WorkoutSession,
} from '../../shared/types';
import { getExerciseProgressSeries } from '../lib/analytics';
import { formatDateRu, formatSetBriefRu, formatTonnageKg, formatWeightKg } from '../lib/format';
import { ExerciseIllustration } from './ExerciseIllustration';

export interface HistoryViewProps {
  workouts: WorkoutSession[];
  allExercises: ExerciseDefinition[];
  onUpdateWorkout: (session: WorkoutSession) => void;
  onDeleteWorkout: (id: string) => void;
}

type HistoryTab = 'log' | 'progress';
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
  const validPoints = points
    .map((point) => ({ point, value: getPointValue(point, metric) }))
    .filter((e): e is { point: ExerciseProgressPoint; value: number } => e.value !== null && Number.isFinite(e.value));

  if (validPoints.length === 0) {
    return (
      <div className="bg-[#0C0C0F] border border-[#24242A] rounded-2xl px-4 py-8 text-center text-sm text-[#71717A]">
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
    <div className="bg-[#0C0C0F] border border-[#24242A] rounded-2xl p-3">
      <div className="flex items-center justify-between px-1 mb-1">
        <span className="text-xs text-[#71717A]">{unit}</span>
        <span className="text-xs text-[#A1A1AA] tabular-nums">
          Последнее: {formatMetricValue(coords[coords.length - 1].value, metric)}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" role="img" aria-label="График прогресса по упражнению">
        {gridLines.map((line, idx) => (
          <g key={idx}>
            <line x1={padLeft} y1={line.y} x2={width - padRight} y2={line.y} stroke="#24242A" strokeWidth="1" strokeDasharray="3 3" />
            <text x={padLeft - 6} y={line.y + 3.5} textAnchor="end" {...axisTextProps}>{line.label}</text>
          </g>
        ))}
        {coords.length > 1 && (
          <path d={linePath} fill="none" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        )}
        {coords.map((c, idx) => (
          <circle key={`${c.point.date}-${idx}`} cx={c.x} cy={c.y} r={idx === coords.length - 1 ? 4 : 3} fill="#EF4444" stroke="#0C0C0F" strokeWidth="1.5" />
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

export function HistoryView({ workouts, allExercises, onUpdateWorkout, onDeleteWorkout }: HistoryViewProps) {
  const [activeTab, setActiveTab] = useState<HistoryTab>('log');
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
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#111114] border border-[#24242A]">
        {([{ id: 'log', label: 'Журнал' }, { id: 'progress', label: 'Прогресс' }] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
              activeTab === tab.id ? 'bg-[#DC2626] text-[#F4F4F5]' : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'log' ? (
        sortedWorkouts.length === 0 ? (
          <div className="bg-[#16161A] border border-[#24242A] rounded-2xl px-5 py-10 text-center space-y-2">
            <Dumbbell size={28} strokeWidth={1.75} className="mx-auto text-[#71717A]" aria-hidden="true" />
            <div className="text-sm font-medium text-[#F4F4F5]">История пока пуста</div>
            <div className="text-xs text-[#A1A1AA]">Завершённые тренировки появятся здесь с разбором подходов и тоннажа.</div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedWorkouts.map((workout) => {
              const isExpanded = expandedId === workout.id;
              const isEditing = editingDraft?.id === workout.id;
              const isConfirmDelete = confirmDeleteId === workout.id;
              const summary = getWorkoutSummary(workout, exerciseMap);

              return (
                <article key={workout.id} className="bg-[#16161A] border border-[#24242A] rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => handleToggleExpand(workout.id)}
                    className="w-full min-h-[72px] px-4 py-3 text-left flex items-start justify-between gap-3 hover:bg-[#1C1C22] transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-[#A1A1AA] tabular-nums">
                        <span>{formatDateRu(workout.finishedAt || workout.startedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{summary.workingSets} подх.</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTonnageKg(summary.tonnageKg)}</span>
                      </div>
                      <div className="text-sm font-semibold text-[#F4F4F5] truncate">{workout.title}</div>
                      {summary.topMuscles.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {summary.topMuscles.map((muscle) => (
                            <span key={muscle} className="px-2 py-0.5 rounded-lg bg-[#0C0C0F] border border-[#24242A] text-[11px] text-[#A1A1AA]">
                              {MUSCLE_LABELS_RU[muscle]}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="pt-1 text-[#71717A] shrink-0">
                      {isExpanded ? <ChevronUp size={18} strokeWidth={1.75} aria-hidden="true" /> : <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[#24242A] px-4 py-3.5 space-y-4">
                      {isEditing && editingDraft ? (
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label htmlFor={`edit-w-title-${workout.id}`} className="block text-xs text-[#A1A1AA]">Название</label>
                            <input
                              id={`edit-w-title-${workout.id}`}
                              type="text"
                              value={editingDraft.title}
                              onChange={(e) => setEditingDraft({ ...editingDraft, title: e.target.value })}
                              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] focus:outline-none focus:border-[#DC2626]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor={`edit-w-notes-${workout.id}`} className="block text-xs text-[#A1A1AA]">Заметка</label>
                            <textarea
                              id={`edit-w-notes-${workout.id}`}
                              rows={2}
                              value={editingDraft.notes ?? ''}
                              onChange={(e) => setEditingDraft({ ...editingDraft, notes: e.target.value })}
                              placeholder="Самочувствие, техника, замечания"
                              className="w-full px-3 py-2 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626] resize-none"
                            />
                          </div>
                          <div className="space-y-3">
                            {editingDraft.exercises.map((exLog, exIdx) => {
                              const def = exerciseMap.get(exLog.exerciseId);
                              let workIndex = 0;
                              return (
                                <div key={exLog.id} className="bg-[#0C0C0F] border border-[#24242A] rounded-xl p-3 space-y-2">
                                  <div className="text-sm font-medium text-[#F4F4F5] truncate">{def ? def.name : 'Упражнение'}</div>
                                  {exLog.sets.map((set, setIdx) => {
                                    if (!set.isWarmup) workIndex += 1;
                                    return (
                                      <div key={set.id} className="grid grid-cols-[28px_1fr_1fr] items-center gap-2">
                                        <span className={`text-xs font-semibold text-center tabular-nums ${set.isWarmup ? 'text-[#71717A]' : 'text-[#A1A1AA]'}`}>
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
                                          className="w-full min-h-[44px] px-2.5 rounded-lg bg-[#16161A] border border-[#24242A] text-base text-[#F4F4F5] tabular-nums focus:outline-none focus:border-[#DC2626]"
                                        />
                                        <input
                                          type="number"
                                          inputMode="numeric"
                                          min="0"
                                          step="1"
                                          aria-label="Повторения"
                                          value={set.reps}
                                          onChange={(e) => handleDraftSetChange(exIdx, setIdx, 'reps', e.target.value)}
                                          className="w-full min-h-[44px] px-2.5 rounded-lg bg-[#16161A] border border-[#24242A] text-base text-[#F4F4F5] tabular-nums focus:outline-none focus:border-[#DC2626]"
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })}
                          </div>
                          <div className="flex gap-2">
                            <button type="button" onClick={() => setEditingDraft(null)} className="flex-1 min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#24242A] text-sm font-medium text-[#A1A1AA] hover:text-[#F4F4F5]">Отмена</button>
                            <button type="button" onClick={handleSaveEdit} className="flex-1 min-h-[44px] rounded-xl bg-[#DC2626] hover:bg-[#EF4444] text-sm font-semibold text-[#F4F4F5]">Сохранить</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {workout.notes && (
                            <p className="text-xs text-[#A1A1AA] bg-[#0C0C0F] border border-[#24242A] rounded-xl px-3 py-2">{workout.notes}</p>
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
                                      <ExerciseIllustration pose={def.pose} primaryMuscles={def.primaryMuscles} secondaryMuscles={def.secondaryMuscles} size="sm" />
                                    ) : (
                                      <div className="w-12 h-12 rounded-xl bg-[#0C0C0F] border border-[#24242A] shrink-0" />
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <div className="text-sm font-medium text-[#F4F4F5] truncate">{def ? def.name : 'Удалённое упражнение'}</div>
                                      {exLog.notes && <div className="text-xs text-[#71717A] truncate">{exLog.notes}</div>}
                                    </div>
                                  </div>
                                  <div className="bg-[#0C0C0F] border border-[#24242A] rounded-xl divide-y divide-[#24242A]">
                                    {exLog.sets.map((set) => {
                                      if (!set.isWarmup) workNum += 1;
                                      return (
                                        <div key={set.id} className={`px-3 py-2 flex items-center justify-between gap-2 text-xs tabular-nums ${set.isWarmup ? 'text-[#71717A]' : 'text-[#F4F4F5]'}`}>
                                          <span className="flex items-center gap-2">
                                            {set.isWarmup ? (
                                              <span className="w-5 h-5 rounded bg-[#16161A] border border-[#24242A] text-[10px] font-semibold text-[#71717A] inline-flex items-center justify-center">Р</span>
                                            ) : (
                                              <span className="w-5 text-center text-[#A1A1AA] font-medium">{workNum}</span>
                                            )}
                                            <span>{formatSetBriefRu(set, inputMode)}</span>
                                          </span>
                                          {set.isWarmup && <span className="text-[11px] text-[#71717A]">Разминка</span>}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {isConfirmDelete ? (
                            <div className="bg-[#7F1D1D]/20 border border-[#991B1B] rounded-xl p-3 space-y-2.5">
                              <div className="text-xs font-medium text-[#F4F4F5]">Удалить тренировку из журнала?</div>
                              <div className="flex gap-2">
                                <button type="button" onClick={() => setConfirmDeleteId(null)} className="flex-1 min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#24242A] text-xs font-medium text-[#A1A1AA]">Отмена</button>
                                <button type="button" onClick={() => { onDeleteWorkout(workout.id); setConfirmDeleteId(null); setExpandedId(null); }} className="flex-1 min-h-[44px] rounded-xl bg-[#DC2626] hover:bg-[#EF4444] text-xs font-semibold text-[#F4F4F5]">Подтвердить</button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              <button type="button" onClick={() => handleStartEdit(workout)} className="flex-1 min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#24242A] text-xs font-medium text-[#F4F4F5] flex items-center justify-center gap-1.5 hover:bg-[#1C1C22]">
                                <Pencil size={15} strokeWidth={1.75} aria-hidden="true" />
                                Изменить
                              </button>
                              <button type="button" onClick={() => setConfirmDeleteId(workout.id)} className="min-h-[44px] px-4 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-xs font-medium text-[#A1A1AA] hover:text-[#EF4444] flex items-center justify-center gap-1.5">
                                <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                                Удалить
                              </button>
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
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="progress-exercise-select" className="block text-xs font-medium text-[#A1A1AA]">Упражнение</label>
            <select
              id="progress-exercise-select"
              value={activeExerciseId}
              onChange={(e) => setSelectedExerciseId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#16161A] border border-[#24242A] text-base text-[#F4F4F5] focus:outline-none focus:border-[#DC2626]"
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
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium transition-colors ${
                  option.id === effectiveMetric ? 'bg-[#DC2626] border-[#DC2626] text-[#F4F4F5]' : 'bg-[#16161A] border-[#24242A] text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {progressPoints.length === 0 ? (
            <div className="bg-[#16161A] border border-[#24242A] rounded-2xl px-5 py-10 text-center space-y-2">
              <TrendingUp size={28} strokeWidth={1.75} className="mx-auto text-[#71717A]" aria-hidden="true" />
              <div className="text-sm font-medium text-[#F4F4F5]">Данных пока нет</div>
              <div className="text-xs text-[#A1A1AA]">Выполните хотя бы одну тренировку с этим упражнением, чтобы увидеть график.</div>
            </div>
          ) : (
            <>
              <ProgressChart points={progressPoints} metric={effectiveMetric} unit={activeMetricOption.unit} />
              <div className="bg-[#16161A] border border-[#24242A] rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#24242A] text-xs font-medium text-[#A1A1AA]">Последние сессии</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[#24242A] text-[#71717A]">
                        <th className="py-2 px-3 text-left font-medium">Дата</th>
                        <th className="py-2 px-3 text-right font-medium">{activeMetricOption.label}</th>
                        <th className="py-2 px-3 text-right font-medium">Подх.</th>
                        {activeExercise?.inputMode !== 'assisted' && <th className="py-2 px-3 text-right font-medium">Тоннаж</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#24242A] tabular-nums">
                      {[...progressPoints].reverse().slice(0, 12).map((point, idx) => {
                        const val = getPointValue(point, effectiveMetric);
                        return (
                          <tr key={`${point.date}-${idx}`}>
                            <td className="py-2.5 px-3 text-[#F4F4F5] whitespace-nowrap">{formatDateRu(point.date)}</td>
                            <td className="py-2.5 px-3 text-right text-[#F4F4F5] font-medium whitespace-nowrap">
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
      )}
    </div>
  );
}
