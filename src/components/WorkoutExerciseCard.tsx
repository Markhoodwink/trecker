import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  ExerciseDefinition,
  ExerciseInputMode,
  WorkoutExerciseLog,
  WorkoutSet,
} from '../../shared/types';
import {
  getLastExercisePerformance,
  isSetPersonalRecord,
  type ExercisePersonalBests,
} from '../lib/analytics';
import { formatWeightKg } from '../lib/format';
import { ExerciseIllustration } from './ExerciseIllustration';
import { SetRow } from './SetRow';

export interface WorkoutExerciseCardProps {
  log: WorkoutExerciseLog;
  definition: ExerciseDefinition | undefined;
  hint: ReturnType<typeof getLastExercisePerformance>;
  priorBests: ExercisePersonalBests | undefined;
  isCollapsed: boolean;
  isFirst: boolean;
  isLast: boolean;
  awaitingDelete: boolean;
  onToggleCollapse: () => void;
  onOpenDetail: (exercise: ExerciseDefinition) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRequestRemove: () => void;
  onCancelRemove: () => void;
  onConfirmRemove: () => void;
  onUpdateSet: (setId: string, updated: WorkoutSet) => void;
  onRemoveSet: (setId: string) => void;
  onAddSet: () => void;
}

const ICON_BTN =
  'btn-tactile-secondary flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-35';
const SECONDARY_BTN =
  'btn-tactile-secondary flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-medium text-[#F4F4F5]';

function formatCompactSetLoad(
  set: WorkoutSet,
  inputMode: ExerciseInputMode,
): string {
  const reps = Math.max(0, Math.round(set.reps));
  const weight = formatWeightKg(Math.abs(set.weightKg));

  if (inputMode === 'bodyweight') {
    if (set.weightKg > 0) {
      return `+${weight} кг × ${reps}`;
    }
    return `${reps} повт.`;
  }

  if (inputMode === 'assisted') {
    return `−${weight} кг × ${reps}`;
  }

  return `${weight} кг × ${reps}`;
}

function buildCollapsedSummary(
  sets: WorkoutSet[],
  inputMode: ExerciseInputMode,
): { text: string; allWorkingDone: boolean } {
  const workingSets = sets.filter((s) => !s.isWarmup);
  const targetSets = workingSets.length > 0 ? workingSets : sets;
  const totalCount = targetSets.length;
  const doneSets = targetSets.filter((s) => s.completed);
  const doneCount = doneSets.length;
  const allWorkingDone = workingSets.length > 0 && doneCount === workingSets.length;

  if (doneCount === 0) {
    return {
      text: `${doneCount}/${totalCount} подх.`,
      allWorkingDone: false,
    };
  }

  const representativeSet = doneSets.reduce<WorkoutSet>((best, current) => {
    if (inputMode === 'assisted') {
      if (current.weightKg !== best.weightKg) {
        return current.weightKg < best.weightKg ? current : best;
      }
      return current.reps >= best.reps ? current : best;
    }
    if (current.weightKg !== best.weightKg) {
      return current.weightKg > best.weightKg ? current : best;
    }
    return current.reps >= best.reps ? current : best;
  }, doneSets[0]);

  const loadLabel =
    representativeSet.reps > 0
      ? ` · ${formatCompactSetLoad(representativeSet, inputMode)}`
      : '';

  return {
    text: `Выполнено ${doneCount}/${totalCount}${loadLabel}`,
    allWorkingDone,
  };
}

export function WorkoutExerciseCard({
  log,
  definition,
  hint,
  priorBests,
  isCollapsed,
  isFirst,
  isLast,
  awaitingDelete,
  onToggleCollapse,
  onOpenDetail,
  onMoveUp,
  onMoveDown,
  onRequestRemove,
  onCancelRemove,
  onConfirmRemove,
  onUpdateSet,
  onRemoveSet,
  onAddSet,
}: WorkoutExerciseCardProps) {
  const inputMode: ExerciseInputMode = definition?.inputMode ?? 'weighted';
  const weightStep = definition?.defaultWeightStep ?? 2.5;
  const collapsedSummary = buildCollapsedSummary(log.sets, inputMode);

  if (isCollapsed) {
    return (
      <article className="card-elevated rounded-2xl p-3">
        <div
          onClick={onToggleCollapse}
          className="flex cursor-pointer items-center gap-3"
        >
          {definition ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail(definition);
              }}
              aria-label={`Техника упражнения: ${definition.name}`}
              className="shrink-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444]"
            >
              <ExerciseIllustration
                pose={definition.pose}
                exerciseId={definition.id}
                imageUrl={definition.imageUrl}
                primaryMuscles={definition.primaryMuscles}
                secondaryMuscles={definition.secondaryMuscles}
                size="sm"
                className="!h-[52px] !w-[52px]"
              />
            </button>
          ) : (
            <div className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl border border-[#26262F] bg-[#1B1B21] text-xs text-[#A1A1AA]">
              —
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold leading-snug text-[#F4F4F5] sm:text-base">
              {definition?.name ?? 'Упражнение'}
            </h3>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs tabular-nums">
              {collapsedSummary.allWorkingDone && (
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
              )}
              <span
                className={
                  collapsedSummary.allWorkingDone
                    ? 'truncate font-medium text-[#D4D4D8]'
                    : 'truncate text-[#A1A1AA]'
                }
              >
                {collapsedSummary.text}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse();
            }}
            aria-expanded={false}
            aria-label="Развернуть упражнение"
            className={`${ICON_BTN} shrink-0`}
          >
            <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </article>
    );
  }

  return (
    <article className="card-elevated rounded-2xl p-3.5">
      <div className="flex items-start gap-3">
        {definition ? (
          <button
            type="button"
            onClick={() => onOpenDetail(definition)}
            aria-label={`Техника упражнения: ${definition.name}`}
            className="shrink-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444]"
          >
            <ExerciseIllustration
              pose={definition.pose}
              exerciseId={definition.id}
              imageUrl={definition.imageUrl}
              primaryMuscles={definition.primaryMuscles}
              secondaryMuscles={definition.secondaryMuscles}
              size="lg"
            />
          </button>
        ) : (
          <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-xl border border-[#26262F] bg-[#1B1B21] text-xs text-[#A1A1AA]">
            —
          </div>
        )}

        <div className="min-w-0 flex-1">
          {definition ? (
            <button
              type="button"
              onClick={() => onOpenDetail(definition)}
              className="rounded text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EF4444]"
            >
              <h3 className="text-base font-semibold leading-snug text-[#F4F4F5] transition-colors hover:text-[#EF4444]">
                {definition.name}
              </h3>
            </button>
          ) : (
            <h3 className="text-base font-semibold leading-snug text-[#F4F4F5]">
              Упражнение
            </h3>
          )}
          {definition?.equipmentLabel && (
            <p className="mt-0.5 text-xs text-[#A1A1AA]">{definition.equipmentLabel}</p>
          )}
          {hint.lastSessionLabel && (
            <p className="mt-1.5 inline-block rounded-lg border border-[#26262E] bg-[#1B1B21] px-2 py-0.5 text-xs font-medium tabular-nums text-[#D4D4D8]">
              {hint.lastSessionLabel}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={true}
          aria-label="Свернуть упражнение"
          className={`${ICON_BTN} shrink-0`}
        >
          <ChevronUp className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-b border-[#26262E] pb-2.5">
        <p className="min-w-0 flex-1 text-xs leading-snug text-[#A1A1AA]">
          {hint.targetHint}
        </p>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={isFirst}
            aria-label="Переместить упражнение выше"
            className={ICON_BTN}
          >
            <ChevronUp className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={isLast}
            aria-label="Переместить упражнение ниже"
            className={ICON_BTN}
          >
            <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onRequestRemove}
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
              onClick={onCancelRemove}
              className="btn-tactile-secondary min-h-[44px] rounded-xl px-3 text-xs font-medium text-[#D4D4D8]"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={onConfirmRemove}
              className="btn-tactile-primary min-h-[44px] rounded-xl px-3 text-xs font-semibold"
            >
              Удалить
            </button>
          </div>
        </div>
      )}

      <div className="mt-2.5 space-y-2.5">
        {log.sets.map((set, setIndex) => {
          const prStatus =
            definition && priorBests
              ? isSetPersonalRecord(set, definition, priorBests)
              : undefined;
          return (
            <SetRow
              key={set.id}
              index={setIndex}
              set={set}
              inputMode={inputMode}
              weightStep={weightStep}
              prStatus={prStatus}
              onChange={(updated) => onUpdateSet(set.id, updated)}
              onRemove={() => onRemoveSet(set.id)}
            />
          );
        })}
      </div>

      <button
        type="button"
        onClick={onAddSet}
        className={`${SECONDARY_BTN} mt-3 w-full gap-1.5`}
      >
        <Plus className="h-4 w-4" strokeWidth={1.75} />
        Добавить подход
      </button>
    </article>
  );
}
