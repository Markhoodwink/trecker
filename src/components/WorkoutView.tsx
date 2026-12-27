import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Play,
  Plus,
  StickyNote,
  Trash2,
  Trophy,
} from 'lucide-react';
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
import {
  getExercisePersonalBests,
  getLastExercisePerformance,
  getWorkoutPersonalRecords,
  isSetPersonalRecord,
  type ExercisePersonalBests,
  type WorkoutPersonalRecordItem,
} from '../lib/analytics';
import { formatDateRu, formatTonnageKg, generateId } from '../lib/format';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { ExerciseIllustration } from './ExerciseIllustration';
import { ExercisePickerModal } from './ExercisePickerModal';
import { SetRow } from './SetRow';
import { TemplateMusclePreview } from './TemplateMusclePreview';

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
  personalRecords: WorkoutPersonalRecordItem[];
}

const CARD = 'card-elevated rounded-2xl p-4';
const CHIP = 'rounded-lg border border-[#26262E] bg-[#1B1B21] px-2.5 py-1 text-xs';
const ICON_BTN =
  'btn-tactile-secondary flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-35';
const SECONDARY_BTN =
  'btn-tactile-secondary flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-medium text-[#F4F4F5]';
const PRIMARY_BTN =
  'btn-tactile-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-[15px] font-semibold';

function pluralizeExercisesRu(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} упражнение`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} упражнения`;
  return `${count} упражнений`;
}

function pluralizeSetsRu(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} подход`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} подхода`;
  return `${count} подходов`;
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

function getTemplateMuscles(
  template: WorkoutTemplate,
  exerciseMap: Map<string, ExerciseDefinition>,
): { primaryMuscles: MuscleGroup[]; secondaryMuscles: MuscleGroup[] } {
  const primarySet = new Set<MuscleGroup>();
  const secondarySet = new Set<MuscleGroup>();

  for (const item of template.items) {
    const def = exerciseMap.get(item.exerciseId);
    if (!def) continue;
    for (const muscle of def.primaryMuscles) primarySet.add(muscle);
    for (const muscle of def.secondaryMuscles) secondarySet.add(muscle);
  }

  const primaryMuscles = Array.from(primarySet);
  const secondaryMuscles = Array.from(secondarySet).filter((m) => !primarySet.has(m));
  return { primaryMuscles, secondaryMuscles };
}

function StatsStrip({ workingSets, tonnageKg }: { workingSets: number; tonnageKg: number }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <div className="card-inset rounded-xl px-3 py-2.5">
        <p className="text-xs text-[#A1A1AA]">Рабочих подходов</p>
        <p className="mt-0.5 text-lg font-semibold tabular-nums text-[#F4F4F5]">{workingSets}</p>
      </div>
      <div className="card-inset rounded-xl px-3 py-2.5">
        <p className="text-xs text-[#A1A1AA]">Рабочий тоннаж</p>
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
  const [detailExercise, setDetailExercise] = useState<ExerciseDefinition | null>(null);
  const [lastCompletedSummary, setLastCompletedSummary] =
    useState<CompletedWorkoutSummary | null>(null);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, ExerciseDefinition>();
    for (const ex of allExercises) map.set(ex.id, ex);
    return map;
  }, [allExercises]);

  const priorBestsByExercise = useMemo(() => {
    const map = new Map<string, ExercisePersonalBests>();
    if (!activeDraft) return map;
    for (const log of activeDraft.exercises) {
      if (!map.has(log.exerciseId)) {
        map.set(log.exerciseId, getExercisePersonalBests(log.exerciseId, workouts, activeDraft.id));
      }
    }
    return map;
  }, [activeDraft, workouts]);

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
    return {
      workingSets: summary.workingSets,
      tonnageKg: summary.tonnageKg,
      completedAny,
      fillableAny,
    };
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
    const personalRecords = getWorkoutPersonalRecords(
      { id: activeDraft.id, exercises },
      workouts,
      allExercises,
    );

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
    setLastCompletedSummary({ title, ...summary, personalRecords });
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
                <h2 className="mt-0.5 text-lg font-semibold leading-snug text-[#F4F4F5]">
                  {lastCompletedSummary.title}
                </h2>
              </div>
            </div>
            <StatsStrip
              workingSets={lastCompletedSummary.workingSets}
              tonnageKg={lastCompletedSummary.tonnageKg}
            />
            {lastCompletedSummary.personalRecords.length > 0 && (
              <div className="card-inset rounded-xl p-3 space-y-2 border-[#F59E0B]/40">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FDE68A]">
                  <Trophy className="h-3.5 w-3.5 text-[#F59E0B]" strokeWidth={2} />
                  <span>Новые рекорды</span>
                </div>
                <ul className="space-y-1">
                  {lastCompletedSummary.personalRecords.map((pr) => (
                    <li
                      key={pr.exerciseId}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate text-[#F4F4F5]">{pr.exerciseName}</span>
                      <span className="shrink-0 font-medium tabular-nums text-[#FDE68A]">
                        {pr.setLabel}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {lastCompletedSummary.muscles.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs text-[#A1A1AA]">Задействованные мышцы</p>
                <div className="flex flex-wrap gap-1.5">
                  {lastCompletedSummary.muscles.map((muscle) => (
                    <span key={muscle} className={`${CHIP} font-medium text-[#D4D4D8]`}>
                      {MUSCLE_LABELS_RU[muscle]}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              {onOpenOverview && (
                <button
                  type="button"
                  onClick={onOpenOverview}
                  className="btn-tactile-primary flex min-h-[44px] flex-1 items-center justify-center rounded-xl px-4 text-sm font-semibold"
                >
                  К обзору
                </button>
              )}
              <button
                type="button"
                onClick={handleStartEmpty}
                className={
                  onOpenOverview
                    ? `${SECONDARY_BTN} flex-1`
                    : 'btn-tactile-primary flex min-h-[44px] flex-1 items-center justify-center rounded-xl px-4 text-sm font-semibold'
                }
              >
                Новая тренировка
              </button>
            </div>
          </section>
        )}

        <button
          type="button"
          onClick={handleStartEmpty}
          className="hero-workout-card flex w-full items-center gap-3.5 rounded-2xl p-4 text-left transition-transform active:scale-[0.99]"
        >
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-md"
            style={{
              background: 'linear-gradient(135deg, #F87171 0%, #EF4444 48%, #B91C1C 100%)',
            }}
          >
            <Dumbbell className="h-6 w-6 text-white" strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold leading-snug text-[#F4F4F5]">
              Пустая тренировка
            </span>
            <span className="mt-0.5 block text-xs leading-snug text-[#D4D4D8]/85">
              Начни с чистого листа или выбери готовый шаблон
            </span>
          </span>
        </button>

        <section className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[15px] font-semibold text-[#F4F4F5]">Шаблоны тренировок</h2>
            <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full border border-[#2C2C36] bg-[#18181F] px-2 text-xs font-medium tabular-nums text-[#A1A1AA]">
              {activeTemplates.length}
            </span>
          </div>
          {activeTemplates.length === 0 ? (
            <div className={`${CARD} text-sm text-[#A1A1AA]`}>
              Шаблонов пока нет. Можешь начать пустую тренировку выше.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeTemplates.map((template) => {
                const { primaryMuscles, secondaryMuscles } = getTemplateMuscles(
                  template,
                  exerciseMap,
                );
                const totalSets = template.items.reduce(
                  (sum, item) => sum + (item.targetSets || 0),
                  0,
                );
                const lastSession = workouts
                  .filter((w) => !w.deletedAt && w.templateId === template.id)
                  .sort(
                    (a, b) =>
                      Date.parse(b.finishedAt || b.startedAt) -
                      Date.parse(a.finishedAt || a.startedAt),
                  )[0];

                return (
                  <article
                    key={template.id}
                    className="bg-[#15151A] border border-[#26262F] rounded-2xl p-4 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_4px_16px_rgba(0,0,0,0.32)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold leading-snug text-[#F4F4F5] min-w-0 truncate">
                        {template.name}
                      </h3>
                      <span className="rounded-full bg-[#1F1F28] border border-[#2D2D38] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[#D4D4D8] shrink-0 whitespace-nowrap">
                        {pluralizeExercisesRu(template.items.length)}
                      </span>
                    </div>

                    {primaryMuscles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {primaryMuscles.slice(0, 3).map((muscle) => (
                          <span
                            key={muscle}
                            className="rounded-lg bg-[#1F1F27] border border-[#2D2D38] px-2.5 py-0.5 text-[11px] text-[#D4D4D8]"
                          >
                            {MUSCLE_LABELS_RU[muscle]}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-3">
                      <p className="min-w-0 flex-1 text-xs leading-relaxed text-[#A1A1AA] line-clamp-3">
                        {template.description || 'Готовый план упражнений на выбранные группы мышц.'}
                      </p>
                      <TemplateMusclePreview
                        primaryMuscles={primaryMuscles}
                        secondaryMuscles={secondaryMuscles}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-[#71717A] tabular-nums truncate">
                        {lastSession
                          ? `Последний раз: ${formatDateRu(lastSession.finishedAt || lastSession.startedAt)}`
                          : pluralizeSetsRu(totalSets)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStartTemplate(template)}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#2E2E3A] bg-[#1D1D25] px-4 text-xs font-semibold text-[#F4F4F5] transition-colors hover:border-[#EF4444]/60 hover:bg-[#252530] active:scale-[0.98]"
                      >
                        <Play className="h-3.5 w-3.5" strokeWidth={2} />
                        Начать
                      </button>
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
          <label
            htmlFor="workout-title-input"
            className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
          >
            Название тренировки
          </label>
          <input
            id="workout-title-input"
            type="text"
            value={activeDraft.title}
            onChange={(e) => updateDraft((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="Например: Верх тела"
            className="min-h-[44px] w-full rounded-xl border border-[#26262E] bg-[#09090B] px-3 text-base font-semibold text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:border-[#EF4444] focus:outline-none"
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
            {isNotesOpen
              ? 'Скрыть заметку'
              : activeDraft.notes.trim()
                ? 'Показать заметку'
                : 'Заметка к тренировке'}
          </button>
          {isNotesOpen && (
            <textarea
              value={activeDraft.notes}
              onChange={(e) => updateDraft((prev) => ({ ...prev, notes: e.target.value }))}
              rows={3}
              placeholder="Самочувствие, техника, особенности зала"
              aria-label="Заметка к тренировке"
              className="mt-2 w-full rounded-xl border border-[#26262E] bg-[#09090B] p-3 text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:border-[#EF4444] focus:outline-none"
            />
          )}
        </div>
      </section>

      {activeDraft.exercises.length === 0 ? (
        <div className={`${CARD} py-6 text-center`}>
          <p className="text-sm font-medium text-[#F4F4F5]">В тренировке пока нет упражнений</p>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            Добавь первое упражнение из каталога, чтобы начать запись подходов.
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
              <article key={log.id} className="card-elevated rounded-2xl p-3.5">
                <div className="flex items-start gap-3">
                  {def ? (
                    <button
                      type="button"
                      onClick={() => setDetailExercise(def)}
                      aria-label={`Техника упражнения: ${def.name}`}
                      className="shrink-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444]"
                    >
                      <ExerciseIllustration
                        pose={def.pose}
                        exerciseId={def.id}
                        imageUrl={def.imageUrl}
                        primaryMuscles={def.primaryMuscles}
                        secondaryMuscles={def.secondaryMuscles}
                        size="lg"
                      />
                    </button>
                  ) : (
                    <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-xl border border-[#26262F] bg-[#1B1B21] text-xs text-[#A1A1AA]">
                      —
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    {def ? (
                      <button
                        type="button"
                        onClick={() => setDetailExercise(def)}
                        className="text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EF4444] rounded"
                      >
                        <h3 className="text-base font-semibold leading-snug text-[#F4F4F5] hover:text-[#EF4444] transition-colors">
                          {def.name}
                        </h3>
                      </button>
                    ) : (
                      <h3 className="text-base font-semibold leading-snug text-[#F4F4F5]">
                        Упражнение
                      </h3>
                    )}
                    {def?.equipmentLabel && (
                      <p className="mt-0.5 text-xs text-[#A1A1AA]">{def.equipmentLabel}</p>
                    )}
                    {hint.lastSessionLabel && (
                      <p className="mt-1.5 inline-block rounded-lg border border-[#26262E] bg-[#1B1B21] px-2 py-0.5 text-xs font-medium tabular-nums text-[#D4D4D8]">
                        {hint.lastSessionLabel}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-b border-[#26262E] pb-2.5">
                  <p className="min-w-0 flex-1 text-xs leading-snug text-[#A1A1AA]">
                    {hint.targetHint}
                  </p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleMoveExercise(exIndex, -1)}
                      disabled={exIndex === 0}
                      aria-label="Переместить упражнение выше"
                      className={ICON_BTN}
                    >
                      <ChevronUp className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveExercise(exIndex, 1)}
                      disabled={exIndex === activeDraft.exercises.length - 1}
                      aria-label="Переместить упражнение ниже"
                      className={ICON_BTN}
                    >
                      <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveExercise(log)}
                      aria-label="Удалить упражнение"
                      className={
                        awaitingDelete
                          ? 'btn-tactile-primary flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl'
                          : ICON_BTN
                      }
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>

                {awaitingDelete && (
                  <div className="card-inset mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border-[#EF4444]/60 p-3">
                    <span className="text-xs text-[#F4F4F5]">
                      Удалить упражнение вместе с отмеченными подходами?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingDeleteExerciseId(null)}
                        className="btn-tactile-secondary min-h-[44px] rounded-xl px-3 text-xs font-medium text-[#D4D4D8]"
                      >
                        Отмена
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveExercise(log)}
                        className="btn-tactile-primary min-h-[44px] rounded-xl px-3 text-xs font-semibold"
                      >
                        Удалить
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-2.5 space-y-2.5">
                  {log.sets.map((set, setIndex) => {
                    const priorBests = priorBestsByExercise.get(log.exerciseId);
                    const prStatus =
                      def && priorBests
                        ? isSetPersonalRecord(set, def, priorBests)
                        : undefined;
                    return (
                      <SetRow
                        key={set.id}
                        index={setIndex}
                        set={set}
                        inputMode={inputMode}
                        weightStep={weightStep}
                        prStatus={prStatus}
                        onChange={(updated) => handleUpdateSet(log.id, set.id, updated)}
                        onRemove={() => handleRemoveSet(log.id, set.id)}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handleAddSet(log.id, log.exerciseId, inputMode)}
                  className={`${SECONDARY_BTN} mt-3 w-full gap-1.5`}
                >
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
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#3F3F46] bg-[#131317] px-4 text-[15px] font-medium text-[#F4F4F5] transition-colors hover:border-[#EF4444]"
      >
        <Plus className="h-5 w-5" strokeWidth={1.75} />
        Добавить упражнение
      </button>

      {finishPromptOpen && (
        <section className="card-elevated space-y-3 rounded-2xl border-[#EF4444]/60 p-4">
          <div>
            <h3 className="text-base font-semibold text-[#F4F4F5]">Нет отмеченных подходов</h3>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              {draftStats.fillableAny > 0
                ? 'Ты ещё не отметил ни одного подхода выполненным. Как поступить с тренировкой?'
                : 'Заполненные подходы отсутствуют. Продолжи запись или удали пустую тренировку.'}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            {draftStats.fillableAny > 0 && (
              <button
                type="button"
                onClick={handleMarkFilledAndFinish}
                className="btn-tactile-primary flex min-h-[44px] w-full items-center justify-center rounded-xl px-4 text-sm font-semibold"
              >
                Отметить заполненные и завершить
              </button>
            )}
            <button
              type="button"
              onClick={() => setFinishPromptOpen(false)}
              className={`${SECONDARY_BTN} w-full`}
            >
              Продолжить заполнение
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className={`${SECONDARY_BTN} w-full text-[#A1A1AA] hover:border-[#EF4444]/60 hover:text-[#F4F4F5]`}
            >
              Удалить пустую
            </button>
          </div>
        </section>
      )}

      {confirmCancelOpen && (
        <section className="card-elevated space-y-3 rounded-2xl border-[#EF4444]/60 p-4">
          <div>
            <h3 className="text-base font-semibold text-[#F4F4F5]">Отменить текущую тренировку?</h3>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Все записанные в этом черновике подходы будут удалены.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => setConfirmCancelOpen(false)}
              className={`${SECONDARY_BTN} flex-1`}
            >
              Остаться
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="btn-tactile-primary flex min-h-[44px] flex-1 items-center justify-center rounded-xl px-4 text-sm font-semibold"
            >
              Удалить черновик
            </button>
          </div>
        </section>
      )}

      <div className="space-y-2 pb-2 pt-1">
        <button type="button" onClick={handleFinishClick} className={PRIMARY_BTN}>
          Завершить тренировку
        </button>
        <button
          type="button"
          onClick={() => {
            setFinishPromptOpen(false);
            setConfirmCancelOpen(true);
          }}
          className={`${SECONDARY_BTN} w-full text-[#A1A1AA] hover:text-[#F4F4F5]`}
        >
          Отменить
        </button>
      </div>

      <ExercisePickerModal
        isOpen={isPickerOpen}
        exercises={allExercises}
        onClose={() => setIsPickerOpen(false)}
        onSelect={handleAddExercise}
        onCreateCustomExercise={onCreateCustomExercise}
      />

      <ExerciseDetailModal
        exercise={detailExercise}
        workouts={workouts}
        onClose={() => setDetailExercise(null)}
      />
    </div>
  );
}
