import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Play, Plus, StickyNote, Trash2 } from 'lucide-react';
import {
  MUSCLE_LABELS_RU,
  type ActiveWorkoutDraft,
  type ExerciseDefinition,
  type ExerciseInputMode,
  type MuscleGroup,
  type WorkoutExerciseLog,
  type WorkoutSession,
  type WorkoutSet,
  type WorkoutTemplate,
} from '../../shared/types';
import { getLastExercisePerformance } from '../lib/analytics';
import { formatTonnageKg, generateId } from '../lib/format';
import { ExerciseIllustration } from './ExerciseIllustration';
import { ExercisePickerModal } from './ExercisePickerModal';
import { SetRow } from './SetRow';

export interface WorkoutViewProps {
  activeDraft: ActiveWorkoutDraft | null;
  onChangeDraft: (draft: ActiveWorkoutDraft | null) => void;
  onFinishWorkout: (session: WorkoutSession) => void;
  onStartFromTemplate: (template: WorkoutTemplate) => void;
  onStartEmptyWorkout: () => void;
  allExercises: ExerciseDefinition[];
  templates: WorkoutTemplate[];
  workouts: WorkoutSession[];
  onCreateCustomExercise?: () => void;
  onOpenOverview?: () => void;
}

interface CompletedWorkoutSummary {
  title: string;
  workingSets: number;
  tonnageKg: number;
  muscles: MuscleGroup[];
}

const CARD = 'rounded-2xl border border-[#24242A] bg-[#16161A] p-4';
const CHIP = 'rounded-lg border border-[#24242A] bg-[#0C0C0F] px-2.5 py-1 text-xs';
const ICON_BTN =
  'flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#24242A] bg-[#0C0C0F] text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#F4F4F5] disabled:opacity-35';
const SECONDARY_BTN =
  'flex min-h-[44px] items-center justify-center rounded-xl border border-[#24242A] bg-[#0C0C0F] px-4 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#3F3F46]';
const PRIMARY_BTN =
  'flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 text-[15px] font-medium text-[#F4F4F5] transition-colors hover:bg-[#B91C1C]';

function pluralizeExercisesRu(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} упражнение`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} упражнения`;
  return `${count} упражнений`;
}

function computeExercisesSummary(
  exercises: WorkoutExerciseLog[],
  exerciseMap: Map<string, ExerciseDefinition>,
): { workingSets: number; tonnageKg: number; muscles: MuscleGroup[] } {
  let workingSets = 0;
  let tonnageKg = 0;
  const muscleSet = new Set<MuscleGroup>();

  for (const log of exercises) {
    const def = exerciseMap.get(log.exerciseId);
    const inputMode: ExerciseInputMode = def?.inputMode ?? 'weighted';
    let hasCompletedWorking = false;

    for (const set of log.sets) {
      if (set.isWarmup || !set.completed || set.reps <= 0) continue;
      hasCompletedWorking = true;
      workingSets += 1;
      if (inputMode !== 'assisted' && set.weightKg > 0) tonnageKg += set.weightKg * set.reps;
    }

    if (hasCompletedWorking && def) {
      for (const muscle of def.primaryMuscles) muscleSet.add(muscle);
    }
  }

  return { workingSets, tonnageKg: Math.round(tonnageKg), muscles: Array.from(muscleSet) };
}

function getUniqueMusclesForTemplate(
  template: WorkoutTemplate,
  exerciseMap: Map<string, ExerciseDefinition>,
): MuscleGroup[] {
  const set = new Set<MuscleGroup>();
  for (const item of template.items) {
    const def = exerciseMap.get(item.exerciseId);
    if (def) {
      for (const muscle of def.primaryMuscles) set.add(muscle);
    }
  }
  return Array.from(set);
}

function StatsStrip({ workingSets, tonnageKg }: { workingSets: number; tonnageKg: number }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="rounded-xl border border-[#24242A] bg-[#0C0C0F] px-3 py-2.5">
        <p className="text-xs text-[#71717A]">Рабочих подходов</p>
        <p className="mt-0.5 text-lg font-semibold tabular-nums text-[#F4F4F5]">{workingSets}</p>
      </div>
      <div className="rounded-xl border border-[#24242A] bg-[#0C0C0F] px-3 py-2.5">
        <p className="text-xs text-[#71717A]">Рабочий тоннаж</p>
        <p className="mt-0.5 text-lg font-semibold tabular-nums text-[#F4F4F5]">
          {formatTonnageKg(tonnageKg)}
        </p>
      </div>
    </div>
  );
}

export function WorkoutView({
  activeDraft,
  onChangeDraft,
  onFinishWorkout,
  onStartFromTemplate,
  onStartEmptyWorkout,
  allExercises,
  templates,
  workouts,
  onCreateCustomExercise,
  onOpenOverview,
}: WorkoutViewProps) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [finishPromptOpen, setFinishPromptOpen] = useState(false);
  const [pendingDeleteExerciseId, setPendingDeleteExerciseId] = useState<string | null>(null);
  const [lastCompletedSummary, setLastCompletedSummary] =
    useState<CompletedWorkoutSummary | null>(null);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, ExerciseDefinition>();
    for (const ex of allExercises) map.set(ex.id, ex);
    return map;
  }, [allExercises]);

  const activeTemplates = useMemo(() => templates.filter((t) => !t.deletedAt), [templates]);

  const draftStats = useMemo(() => {
    if (!activeDraft) return { workingSets: 0, tonnageKg: 0, completedAny: 0, fillableAny: 0 };
    const summary = computeExercisesSummary(activeDraft.exercises, exerciseMap);
    let completedAny = 0;
    let fillableAny = 0;
    for (const log of activeDraft.exercises) {
      for (const set of log.sets) {
        if (set.completed) completedAny += 1;
        if (set.reps > 0) fillableAny += 1;
      }
    }
    return { workingSets: summary.workingSets, tonnageKg: summary.tonnageKg, completedAny, fillableAny };
  }, [activeDraft, exerciseMap]);

  const resetLocalPanels = () => {
    setConfirmCancelOpen(false);
    setFinishPromptOpen(false);
    setPendingDeleteExerciseId(null);
    setIsNotesOpen(false);
  };

  const updateDraft = (updater: (prev: ActiveWorkoutDraft) => ActiveWorkoutDraft) => {
    if (activeDraft) onChangeDraft(updater(activeDraft));
  };

  const handleStartEmpty = () => {
    setLastCompletedSummary(null);
    resetLocalPanels();
    onStartEmptyWorkout();
  };

  const handleStartTemplate = (template: WorkoutTemplate) => {
    setLastCompletedSummary(null);
    resetLocalPanels();
    onStartFromTemplate(template);
  };

  const handleAddExercise = (exercise: ExerciseDefinition) => {
    if (!activeDraft) return;
    const hint = getLastExercisePerformance(workouts, exercise.id, exercise.inputMode);
    const newLog: WorkoutExerciseLog = {
      id: generateId(),
      exerciseId: exercise.id,
      sets: [
        {
          id: generateId(),
          weightKg: hint.prefillWeightKg,
          reps: hint.prefillReps,
          rir: hint.prefillRir,
          isWarmup: false,
          completed: false,
        },
      ],
    };
    setFinishPromptOpen(false);
    updateDraft((prev) => ({ ...prev, exercises: [...prev.exercises, newLog] }));
  };

  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    if (!activeDraft) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= activeDraft.exercises.length) return;
    updateDraft((prev) => {
      const next = [...prev.exercises];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return { ...prev, exercises: next };
    });
  };

  const handleRemoveExercise = (log: WorkoutExerciseLog) => {
    if (log.sets.some((s) => s.completed) && pendingDeleteExerciseId !== log.id) {
      setPendingDeleteExerciseId(log.id);
      return;
    }
    setPendingDeleteExerciseId(null);
    updateDraft((prev) => ({ ...prev, exercises: prev.exercises.filter((i) => i.id !== log.id) }));
  };

  const handleAddSet = (logId: string, exerciseId: string, inputMode: ExerciseInputMode) => {
    updateDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((log) => {
        if (log.id !== logId) return log;
        const prevSet = log.sets[log.sets.length - 1];
        const fallback = prevSet ? null : getLastExercisePerformance(workouts, exerciseId, inputMode);
        const nextSet: WorkoutSet = {
          id: generateId(),
          weightKg: prevSet ? prevSet.weightKg : (fallback?.prefillWeightKg ?? 0),
          reps: prevSet ? prevSet.reps : (fallback?.prefillReps ?? 10),
          rir: prevSet ? prevSet.rir : (fallback?.prefillRir ?? 2),
          isWarmup: false,
          completed: false,
        };
        return { ...log, sets: [...log.sets, nextSet] };
      }),
    }));
  };

  const handleUpdateSet = (logId: string, setId: string, updated: WorkoutSet) => {
    setFinishPromptOpen(false);
    updateDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((log) =>
        log.id !== logId ? log : { ...log, sets: log.sets.map((s) => (s.id === setId ? updated : s)) },
      ),
    }));
  };

  const handleRemoveSet = (logId: string, setId: string) => {
    updateDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((log) =>
        log.id !== logId ? log : { ...log, sets: log.sets.filter((s) => s.id !== setId) },
      ),
    }));
  };

  const finalizeSession = (exercises: WorkoutExerciseLog[]) => {
    if (!activeDraft) return;
    const nowIso = new Date().toISOString();
    const title = activeDraft.title.trim() || 'Тренировка';
    const notes = activeDraft.notes.trim();
    const summary = computeExercisesSummary(exercises, exerciseMap);

    onFinishWorkout({
      id: activeDraft.id,
      title,
      ...(activeDraft.templateId ? { templateId: activeDraft.templateId } : {}),
      startedAt: activeDraft.startedAt,
      finishedAt: nowIso,
      ...(notes ? { notes } : {}),
      exercises,
      updatedAt: nowIso,
    });
    setLastCompletedSummary({ title, ...summary });
    resetLocalPanels();
    onChangeDraft(null);
  };

  const handleFinishClick = () => {
    if (!activeDraft) return;
    if (draftStats.completedAny === 0) {
      setConfirmCancelOpen(false);
      setFinishPromptOpen(true);
      return;
    }
    finalizeSession(activeDraft.exercises);
  };

  const handleMarkFilledAndFinish = () => {
    if (!activeDraft) return;
    finalizeSession(
      activeDraft.exercises.map((log) => ({
        ...log,
        sets: log.sets.map((set) => (set.reps > 0 ? { ...set, completed: true } : set)),
      })),
    );
  };

  const handleDiscardDraft = () => {
    resetLocalPanels();
    onChangeDraft(null);
  };

  if (activeDraft === null) {
    return (
      <div className="space-y-4">
        {lastCompletedSummary && (
          <section className={`${CARD} space-y-3`}>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" strokeWidth={1.75} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#A1A1AA]">Тренировка сохранена</p>
                <h2 className="mt-0.5 text-lg font-semibold leading-snug text-[#F4F4F5]">{lastCompletedSummary.title}</h2>
              </div>
            </div>
            <StatsStrip workingSets={lastCompletedSummary.workingSets} tonnageKg={lastCompletedSummary.tonnageKg} />
            {lastCompletedSummary.muscles.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs text-[#71717A]">Задействованные мышцы</p>
                <div className="flex flex-wrap gap-1.5">
                  {lastCompletedSummary.muscles.map((muscle) => (
                    <span key={muscle} className={`${CHIP} font-medium text-[#A1A1AA]`}>{MUSCLE_LABELS_RU[muscle]}</span>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              {onOpenOverview && (
                <button type="button" onClick={onOpenOverview} className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#DC2626] px-4 text-sm font-medium text-[#F4F4F5] transition-colors hover:bg-[#B91C1C]">К обзору</button>
              )}
              <button type="button" onClick={handleStartEmpty} className={onOpenOverview ? `${SECONDARY_BTN} flex-1` : 'flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#DC2626] px-4 text-sm font-medium text-[#F4F4F5] transition-colors hover:bg-[#B91C1C]'}>Новая тренировка</button>
            </div>
          </section>
        )}

        <section className={CARD}>
          <h1 className="text-lg font-semibold text-[#F4F4F5]">Тренировка</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">Начните с чистого листа или выберите готовый шаблон.</p>
          <button type="button" onClick={handleStartEmpty} className={`${PRIMARY_BTN} mt-4`}>
            <Plus className="h-5 w-5" strokeWidth={1.75} />
            Пустая тренировка
          </button>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-semibold text-[#F4F4F5]">Шаблоны тренировок</h2>
            <span className="text-xs tabular-nums text-[#71717A]">{activeTemplates.length}</span>
          </div>
          {activeTemplates.length === 0 ? (
            <div className={`${CARD} text-sm text-[#A1A1AA]`}>Шаблонов пока нет. Вы можете начать пустую тренировку выше.</div>
          ) : (
            <div className="space-y-2.5">
              {activeTemplates.map((template) => {
                const muscles = getUniqueMusclesForTemplate(template, exerciseMap);
                return (
                  <article key={template.id} className={CARD}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-semibold leading-snug text-[#F4F4F5]">{template.name}</h3>
                        {template.description && <p className="mt-1 text-sm leading-snug text-[#A1A1AA]">{template.description}</p>}
                      </div>
                      <button type="button" onClick={() => handleStartTemplate(template)} className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#24242A] bg-[#0C0C0F] px-3.5 text-sm font-medium text-[#F4F4F5] transition-colors hover:border-[#DC2626]">
                        <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Начать
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className={`${CHIP} font-medium tabular-nums text-[#F4F4F5]`}>{pluralizeExercisesRu(template.items.length)}</span>
                      {muscles.map((muscle) => (
                        <span key={muscle} className={`${CHIP} text-[#A1A1AA]`}>{MUSCLE_LABELS_RU[muscle]}</span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className={`${CARD} space-y-3`}>
        <div>
          <label htmlFor="workout-title-input" className="mb-1.5 block text-xs font-medium text-[#A1A1AA]">
            Название тренировки
          </label>
          <input
            id="workout-title-input"
            type="text"
            value={activeDraft.title}
            onChange={(e) => updateDraft((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="Например: Верх тела"
            className="min-h-[44px] w-full rounded-xl border border-[#24242A] bg-[#0C0C0F] px-3 text-base font-semibold text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#DC2626] focus:outline-none"
          />
        </div>
        <StatsStrip workingSets={draftStats.workingSets} tonnageKg={draftStats.tonnageKg} />
        <div>
          <button
            type="button"
            onClick={() => setIsNotesOpen((prev) => !prev)}
            className={`${SECONDARY_BTN} gap-2 text-[#A1A1AA] hover:text-[#F4F4F5]`}
          >
            <StickyNote className="h-4 w-4" strokeWidth={1.75} />
            {isNotesOpen ? 'Скрыть заметку' : activeDraft.notes.trim() ? 'Показать заметку' : 'Заметка к тренировке'}
          </button>
          {isNotesOpen && (
            <textarea
              value={activeDraft.notes}
              onChange={(e) => updateDraft((prev) => ({ ...prev, notes: e.target.value }))}
              rows={3}
              placeholder="Самочувствие, техника, особенности зала"
              aria-label="Заметка к тренировке"
              className="mt-2 w-full rounded-xl border border-[#24242A] bg-[#0C0C0F] p-3 text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#DC2626] focus:outline-none"
            />
          )}
        </div>
      </section>

      {activeDraft.exercises.length === 0 ? (
        <div className={`${CARD} py-5 text-center`}>
          <p className="text-sm font-medium text-[#F4F4F5]">В тренировке пока нет упражнений</p>
          <p className="mt-1 text-xs text-[#71717A]">
            Добавьте первое упражнение из каталога, чтобы начать запись подходов.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeDraft.exercises.map((log, exIndex) => {
            const def = exerciseMap.get(log.exerciseId);
            const inputMode: ExerciseInputMode = def?.inputMode ?? 'weighted';
            const weightStep = def?.defaultWeightStep ?? 2.5;
            const hint = getLastExercisePerformance(workouts, log.exerciseId, inputMode);
            const awaitingDelete = pendingDeleteExerciseId === log.id;

            return (
              <article key={log.id} className="rounded-2xl border border-[#24242A] bg-[#16161A] p-3">
                <div className="flex items-start gap-3">
                  {def ? (
                    <ExerciseIllustration
                      pose={def.pose}
                      primaryMuscles={def.primaryMuscles}
                      secondaryMuscles={def.secondaryMuscles}
                      size="md"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[14px] border border-[#24242A] bg-[#0C0C0F] text-xs text-[#71717A]">
                      —
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold leading-snug text-[#F4F4F5]">
                      {def?.name ?? 'Упражнение'}
                    </h3>
                    {def?.equipmentLabel && <p className="mt-0.5 text-xs text-[#71717A]">{def.equipmentLabel}</p>}
                    {hint.lastSessionLabel && (
                      <p className="mt-1 text-xs tabular-nums text-[#A1A1AA]">{hint.lastSessionLabel}</p>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-b border-[#24242A] pb-2.5">
                  <p className="min-w-0 flex-1 text-xs leading-snug text-[#71717A]">{hint.targetHint}</p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => handleMoveExercise(exIndex, -1)} disabled={exIndex === 0} aria-label="Переместить упражнение выше" className={ICON_BTN}>
                      <ChevronUp className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <button type="button" onClick={() => handleMoveExercise(exIndex, 1)} disabled={exIndex === activeDraft.exercises.length - 1} aria-label="Переместить упражнение ниже" className={ICON_BTN}>
                      <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveExercise(log)}
                      aria-label="Удалить упражнение"
                      className={
                        awaitingDelete
                          ? 'flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#EF4444] bg-[#7F1D1D] text-[#F4F4F5] transition-colors'
                          : `${ICON_BTN} text-[#71717A]`
                      }
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>

                {awaitingDelete && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#7F1D1D] bg-[#0C0C0F] p-2.5">
                    <span className="text-xs text-[#F4F4F5]">Удалить упражнение вместе с отмеченными подходами?</span>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setPendingDeleteExerciseId(null)} className="min-h-[44px] rounded-lg border border-[#24242A] bg-[#16161A] px-3 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]">
                        Отмена
                      </button>
                      <button type="button" onClick={() => handleRemoveExercise(log)} className="min-h-[44px] rounded-lg bg-[#DC2626] px-3 text-xs font-medium text-[#F4F4F5] hover:bg-[#B91C1C]">
                        Удалить
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-2.5 space-y-2.5">
                  {log.sets.map((set, setIndex) => (
                    <SetRow
                      key={set.id}
                      index={setIndex}
                      set={set}
                      inputMode={inputMode}
                      weightStep={weightStep}
                      onChange={(updated) => handleUpdateSet(log.id, set.id, updated)}
                      onRemove={() => handleRemoveSet(log.id, set.id)}
                    />
                  ))}
                </div>

                <button type="button" onClick={() => handleAddSet(log.id, log.exerciseId, inputMode)} className={`${SECONDARY_BTN} mt-2.5 w-full gap-1.5`}>
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  Добавить подход
                </button>
              </article>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsPickerOpen(true)}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#3F3F46] bg-[#16161A] px-4 text-[15px] font-medium text-[#F4F4F5] transition-colors hover:border-[#DC2626]"
      >
        <Plus className="h-5 w-5" strokeWidth={1.75} />
        Добавить упражнение
      </button>

      {finishPromptOpen && (
        <section className="space-y-3 rounded-2xl border border-[#7F1D1D] bg-[#16161A] p-4">
          <div>
            <h3 className="text-base font-semibold text-[#F4F4F5]">Нет отмеченных подходов</h3>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              {draftStats.fillableAny > 0
                ? 'Вы ещё не отметили ни одного подхода выполненным. Как поступить с тренировкой?'
                : 'Заполненные подходы отсутствуют. Продолжите запись или удалите пустую тренировку.'}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            {draftStats.fillableAny > 0 && (
              <button type="button" onClick={handleMarkFilledAndFinish} className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#DC2626] px-4 text-sm font-medium text-[#F4F4F5] transition-colors hover:bg-[#B91C1C]">Отметить заполненные и завершить</button>
            )}
            <button type="button" onClick={() => setFinishPromptOpen(false)} className={`${SECONDARY_BTN} w-full`}>Продолжить заполнение</button>
            <button type="button" onClick={handleDiscardDraft} className={`${SECONDARY_BTN} w-full text-[#A1A1AA] hover:border-[#7F1D1D] hover:text-[#F4F4F5]`}>Удалить пустую</button>
          </div>
        </section>
      )}

      {confirmCancelOpen && (
        <section className="space-y-3 rounded-2xl border border-[#7F1D1D] bg-[#16161A] p-4">
          <div>
            <h3 className="text-base font-semibold text-[#F4F4F5]">Отменить текущую тренировку?</h3>
            <p className="mt-1 text-sm text-[#A1A1AA]">Все записанные в этом черновике подходы будут удалены.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={() => setConfirmCancelOpen(false)} className={`${SECONDARY_BTN} flex-1`}>Остаться</button>
            <button type="button" onClick={handleDiscardDraft} className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#991B1B] px-4 text-sm font-medium text-[#F4F4F5] transition-colors hover:bg-[#DC2626]">Удалить черновик</button>
          </div>
        </section>
      )}

      <div className="space-y-2 pb-2 pt-1">
        <button type="button" onClick={handleFinishClick} className={PRIMARY_BTN}>Завершить тренировку</button>
        <button type="button" onClick={() => { setFinishPromptOpen(false); setConfirmCancelOpen(true); }} className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#24242A] bg-[#16161A] px-4 text-sm font-medium text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#F4F4F5]">Отменить</button>
      </div>

      <ExercisePickerModal
        isOpen={isPickerOpen}
        exercises={allExercises}
        onClose={() => setIsPickerOpen(false)}
        onSelect={handleAddExercise}
        onCreateCustomExercise={onCreateCustomExercise}
      />
    </div>
  );
}
