import { useEffect, useMemo } from 'react';
import { Calendar, Star, Trophy, X } from 'lucide-react';
import {
  EXERCISE_INPUT_MODE_LABELS_RU,
  MUSCLE_LABELS_RU,
  type ExerciseDefinition,
  type ExerciseProgressPoint,
  type WorkoutSession,
} from '../../shared/types';
import {
  getExerciseLastSession,
  getExercisePersonalBests,
  getExerciseProgressSeries,
} from '../lib/analytics';
import { formatDateRu, formatWeightKg } from '../lib/format';
import { ExerciseIllustration } from './ExerciseIllustration';

export interface ExerciseDetailModalProps {
  exercise: ExerciseDefinition | null;
  workouts: WorkoutSession[];
  onClose: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: (exerciseId: string) => void;
}

function ProgressSparkline({
  points,
  inputMode,
}: {
  points: ExerciseProgressPoint[];
  inputMode: ExerciseDefinition['inputMode'];
}) {
  const values = useMemo(
    () =>
      points.map((pt) => {
        if (inputMode === 'weighted') return pt.bestE1RmKg ?? pt.maxWeightKg;
        if (inputMode === 'bodyweight') return pt.maxWeightKg > 0 ? pt.maxWeightKg : pt.maxReps;
        return pt.maxReps;
      }),
    [points, inputMode],
  );

  if (values.length < 2) return null;

  const width = 280;
  const height = 74;
  const padX = 8;
  const padY = 10;
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(1, maxVal - minVal);

  const coords = values.map((val, idx) => {
    const x = padX + (idx / Math.max(1, values.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (val - minVal) / span) * (height - padY * 2);
    return { x, y, val };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const last = coords[coords.length - 1];
  const first = coords[0];
  const unitLabel =
    inputMode === 'weighted'
      ? 'кг (1ПМ)'
      : inputMode === 'bodyweight' && points.some((pt) => pt.maxWeightKg > 0)
        ? 'кг'
        : 'повт.';

  return (
    <div className="rounded-xl border border-[#26262F] bg-[#0C0C0F] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[#A1A1AA]">Динамика прогресса</span>
        <span className="text-[#D4D4D8] tabular-nums">{unitLabel}</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[74px] block"
        role="img"
        aria-label="График прогресса по упражнению"
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#24242A"
          strokeWidth="1"
        />
        <path
          d={linePath}
          fill="none"
          stroke="#EF4444"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, idx) => (
          <circle
            key={idx}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 4 : 2.5}
            fill={idx === coords.length - 1 ? '#EF4444' : '#F4F4F5'}
          />
        ))}
      </svg>
      <div className="flex items-center justify-between text-[11px] text-[#A1A1AA] tabular-nums">
        <span>
          {points[0]?.label}: {formatWeightKg(first.val)}
        </span>
        <span className="text-[#F4F4F5] font-medium">
          {points[points.length - 1]?.label}: {formatWeightKg(last.val)}
        </span>
      </div>
    </div>
  );
}

export function ExerciseDetailModal({
  exercise,
  workouts,
  onClose,
  isFavorite = false,
  onToggleFavorite,
}: ExerciseDetailModalProps) {
  useEffect(() => {
    if (!exercise) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [exercise, onClose]);

  const stats = useMemo(() => {
    if (!exercise) return null;
    const bests = getExercisePersonalBests(exercise.id, workouts);
    const lastSession = getExerciseLastSession(exercise.id, workouts, exercise.inputMode);
    const series = getExerciseProgressSeries(workouts, exercise.id, exercise.inputMode);
    return { bests, lastSession, series };
  }, [exercise, workouts]);

  if (!exercise || !stats) return null;

  const modeLabel = EXERCISE_INPUT_MODE_LABELS_RU[exercise.inputMode];
  const showModeTag =
    exercise.equipmentLabel.trim().toLowerCase() !== modeLabel.trim().toLowerCase();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-detail-title"
    >
      <div
        className="sheet-panel border-t sm:border border-[#26262E] rounded-t-3xl sm:rounded-2xl max-h-[88dvh] w-full max-w-lg flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="w-10 h-1 rounded-full bg-[#3F3F46] mx-auto mt-2.5 mb-1 sm:hidden shrink-0"
          aria-hidden="true"
        />

        <div className="flex items-start justify-between gap-3 border-b border-[#26262F] bg-[#15151A] px-4 py-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="exercise-detail-title"
              className="text-base font-semibold text-[#F4F4F5] leading-snug"
            >
              {exercise.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">Техника и личная статистика</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {onToggleFavorite && (
              <button
                type="button"
                aria-pressed={isFavorite}
                aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(exercise.id);
                }}
                className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-[#1B1B21] transition-colors shrink-0 ${
                  isFavorite ? 'text-[#F59E0B]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                }`}
              >
                <Star
                  size={20}
                  strokeWidth={1.75}
                  fill={isFavorite ? '#F59E0B' : 'none'}
                  aria-hidden="true"
                />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1B1B21] transition-colors shrink-0"
            >
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 safe-bottom">
          <div className="flex justify-center">
            <ExerciseIllustration
              pose={exercise.pose}
              exerciseId={exercise.id}
              imageUrl={exercise.imageUrl}
              primaryMuscles={exercise.primaryMuscles}
              secondaryMuscles={exercise.secondaryMuscles}
              size="2xl"
              animated={true}
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {exercise.primaryMuscles.map((muscle) => (
                <span
                  key={`p-${muscle}`}
                  className="rounded-lg border border-[#991B1B]/70 bg-[#7F1D1D]/25 px-2.5 py-1 text-xs font-medium text-[#F4F4F5]"
                >
                  {MUSCLE_LABELS_RU[muscle]}
                </span>
              ))}
              {exercise.secondaryMuscles
                .filter((m) => !exercise.primaryMuscles.includes(m))
                .map((muscle) => (
                  <span
                    key={`s-${muscle}`}
                    className="rounded-lg border border-[#2A2A34] bg-[#1B1B22] px-2.5 py-1 text-xs text-[#D4D4D8]"
                  >
                    {MUSCLE_LABELS_RU[muscle]}
                  </span>
                ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-lg border border-[#2A2A34] bg-[#1B1B22] px-2.5 py-1 text-xs text-[#D4D4D8]">
                {exercise.equipmentLabel}
              </span>
              {showModeTag && (
                <span className="rounded-lg border border-[#2A2A34] bg-[#1B1B22] px-2.5 py-1 text-xs text-[#A1A1AA]">
                  {modeLabel}
                </span>
              )}
            </div>
          </div>

          {!stats.bests.hasHistory ? (
            <div className="card-inset rounded-xl px-4 py-5 text-center space-y-1">
              <p className="text-sm font-medium text-[#F4F4F5]">
                Ещё нет записей по этому упражнению
              </p>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Добавь упражнение в тренировку и отметь рабочие подходы, чтобы видеть личные рекорды и динамику.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                {exercise.inputMode === 'weighted' && (
                  <>
                    <div className="card-inset rounded-xl p-3">
                      <div className="flex items-center gap-1.5 text-xs text-[#A1A1AA]">
                        <Trophy size={13} strokeWidth={1.75} className="text-[#EF4444]" aria-hidden="true" />
                        <span>Лучший вес</span>
                      </div>
                      <div className="mt-1 text-lg font-semibold text-[#F4F4F5] tabular-nums">
                        {stats.bests.bestWeight !== null
                          ? `${formatWeightKg(stats.bests.bestWeight)} кг`
                          : '—'}
                      </div>
                    </div>
                    <div className="card-inset rounded-xl p-3">
                      <div className="text-xs text-[#A1A1AA]">Лучший 1ПМ</div>
                      <div className="mt-1 text-lg font-semibold text-[#F4F4F5] tabular-nums">
                        {stats.bests.bestE1RM !== null
                          ? `${formatWeightKg(stats.bests.bestE1RM)} кг`
                          : '—'}
                      </div>
                    </div>
                  </>
                )}

                {exercise.inputMode === 'bodyweight' && (
                  <>
                    <div className="card-inset rounded-xl p-3">
                      <div className="flex items-center gap-1.5 text-xs text-[#A1A1AA]">
                        <Trophy size={13} strokeWidth={1.75} className="text-[#EF4444]" aria-hidden="true" />
                        <span>Макс. повторов</span>
                      </div>
                      <div className="mt-1 text-lg font-semibold text-[#F4F4F5] tabular-nums">
                        {stats.bests.bestReps ?? '—'}
                      </div>
                    </div>
                    <div className="card-inset rounded-xl p-3">
                      <div className="text-xs text-[#A1A1AA]">Макс. доп. вес</div>
                      <div className="mt-1 text-lg font-semibold text-[#F4F4F5] tabular-nums">
                        {stats.bests.bestWeight !== null && stats.bests.bestWeight > 0
                          ? `+${formatWeightKg(stats.bests.bestWeight)} кг`
                          : '—'}
                      </div>
                    </div>
                  </>
                )}

                {exercise.inputMode === 'assisted' && (
                  <>
                    <div className="card-inset rounded-xl p-3">
                      <div className="flex items-center gap-1.5 text-xs text-[#A1A1AA]">
                        <Trophy size={13} strokeWidth={1.75} className="text-[#EF4444]" aria-hidden="true" />
                        <span>Макс. повторов</span>
                      </div>
                      <div className="mt-1 text-lg font-semibold text-[#F4F4F5] tabular-nums">
                        {stats.bests.bestReps ?? '—'}
                      </div>
                    </div>
                    <div className="card-inset rounded-xl p-3">
                      <div className="text-xs text-[#A1A1AA]">Мин. противовес</div>
                      <div className="mt-1 text-lg font-semibold text-[#F4F4F5] tabular-nums">
                        {stats.lastSession
                          ? `−${formatWeightKg(stats.lastSession.bestSet.weightKg)} кг`
                          : '—'}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {stats.lastSession && (
                <div className="card-inset rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA]">
                      <Calendar size={13} strokeWidth={1.75} aria-hidden="true" />
                      Последний раз
                    </span>
                    <span className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                      {formatDateRu(stats.lastSession.date)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {stats.lastSession.setLabels.map((label, idx) => (
                      <span
                        key={idx}
                        className="rounded-lg border border-[#26262E] bg-[#131317] px-2 py-1 text-xs text-[#D4D4D8] tabular-nums"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <ProgressSparkline points={stats.series} inputMode={exercise.inputMode} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
