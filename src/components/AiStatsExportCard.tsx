import { useMemo, useState } from 'react';
import { Check, Copy, Download, Sparkles } from 'lucide-react';
import type {
  DailyCheckIn,
  ExerciseDefinition,
  MuscleAnalysis,
  MuscleGroup,
  PeriodizationAnalysis,
  TrainingFocusGoal,
  WorkoutSession,
} from '../../shared/types';
import {
  buildAiStatsPayload,
  buildExportFilename,
  copyTextToClipboard,
  downloadTextFile,
  formatAiStatsJson,
  formatAiStatsMarkdown,
  resolveExportDateRange,
  type AiExportFormat,
  type AiExportPeriodPreset,
} from '../lib/aiStatsExport';
import { getTodayDateKey } from '../lib/format';
import { HorizontalChipBar } from './HorizontalChipBar';

export interface AiStatsExportCardProps {
  workouts: WorkoutSession[];
  dailyCheckIns: DailyCheckIn[];
  allExercises: ExerciseDefinition[];
  muscles: Record<MuscleGroup, MuscleAnalysis>;
  periodization: PeriodizationAnalysis;
  focusGoal?: TrainingFocusGoal;
}

const PERIOD_PRESETS: Array<{ id: AiExportPeriodPreset; label: string }> = [
  { id: '7d', label: '7 дн.' },
  { id: '14d', label: '14 дн.' },
  { id: '30d', label: '30 дн.' },
  { id: '90d', label: '90 дн.' },
  { id: 'all', label: 'Всё время' },
  { id: 'custom', label: 'Свой период' },
];

function getDefaultFromDateKey(): string {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
  return getTodayDateKey(prev);
}

export function AiStatsExportCard({
  workouts,
  dailyCheckIns,
  allExercises,
  muscles,
  periodization,
  focusGoal,
}: AiStatsExportCardProps) {
  const [preset, setPreset] = useState<AiExportPeriodPreset>('30d');
  const [customFrom, setCustomFrom] = useState<string>(() => getDefaultFromDateKey());
  const [customTo, setCustomTo] = useState<string>(() => getTodayDateKey());
  const [format, setFormat] = useState<AiExportFormat>('markdown');
  const [copyFeedback, setCopyFeedback] = useState<'idle' | 'copied' | 'error'>('idle');

  const range = useMemo(
    () => resolveExportDateRange(preset, customFrom, customTo),
    [preset, customFrom, customTo],
  );

  const payload = useMemo(
    () =>
      buildAiStatsPayload({
        workouts,
        dailyCheckIns,
        allExercises,
        muscles,
        periodization,
        focusGoal,
        range,
      }),
    [workouts, dailyCheckIns, allExercises, muscles, periodization, focusGoal, range],
  );

  const exportedText = useMemo(
    () =>
      format === 'markdown'
        ? formatAiStatsMarkdown(payload)
        : formatAiStatsJson(payload),
    [format, payload],
  );

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(exportedText);
    setCopyFeedback(ok ? 'copied' : 'error');
    window.setTimeout(() => setCopyFeedback('idle'), 2200);
  };

  const handleDownload = () => {
    const filename = buildExportFilename(range, format);
    const mimeType =
      format === 'markdown'
        ? 'text/markdown;charset=utf-8'
        : 'application/json;charset=utf-8';
    downloadTextFile(exportedText, filename, mimeType);
  };

  return (
    <section className="card-elevated rounded-2xl p-4 space-y-3.5">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Sparkles size={16} strokeWidth={1.85} className="text-[#EF4444] shrink-0" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#F4F4F5]">
            Экспорт статистики для ИИ
          </h2>
        </div>
        <p className="text-xs text-[#A1A1AA] leading-relaxed">
          Сформируй компактный отчёт за выбранный период, чтобы отправить его в нейросеть для разбора прогресса и нагрузки.
        </p>
      </div>

      <HorizontalChipBar ariaLabel="Период экспорта статистики">
        {PERIOD_PRESETS.map((item) => {
          const active = preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => setPreset(item.id)}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium shrink-0 whitespace-nowrap border transition-colors ${
                active
                  ? 'bg-[#D94646] border-[#EF4444]/60 text-[#F4F4F5]'
                  : 'bg-[#16161C] border-[#282832] text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </HorizontalChipBar>

      {preset === 'custom' && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label htmlFor="ai-export-from" className="block text-[11px] font-medium text-[#A1A1AA]">
              С даты
            </label>
            <input
              id="ai-export-from"
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="w-full min-h-[44px] px-2.5 rounded-xl bg-[#131317] border border-[#26262E] text-base text-[#F4F4F5] tabular-nums focus:outline-none focus:border-[#EF4444]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ai-export-to" className="block text-[11px] font-medium text-[#A1A1AA]">
              По дату
            </label>
            <input
              id="ai-export-to"
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="w-full min-h-[44px] px-2.5 rounded-xl bg-[#131317] border border-[#26262E] text-base text-[#F4F4F5] tabular-nums focus:outline-none focus:border-[#EF4444]"
            />
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#131317] border border-[#26262E]">
          {([
            { id: 'markdown', label: 'Markdown' },
            { id: 'json', label: 'JSON' },
          ] as const).map((option) => {
            const active = format === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFormat(option.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#24242D] text-[#F4F4F5]'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-[#A1A1AA] tabular-nums text-right leading-tight">
          В периоде: {payload.summary.workoutsCount} трен. · {payload.summary.workingSets} подх. · {payload.summary.checkInsCount} чек-инов
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="btn-tactile-primary min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          {copyFeedback === 'copied' ? (
            <Check size={15} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>
            {copyFeedback === 'copied'
              ? 'Скопировано'
              : copyFeedback === 'error'
                ? 'Не удалось'
                : 'Скопировать'}
          </span>
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Download size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>{format === 'markdown' ? 'Скачать .md' : 'Скачать .json'}</span>
        </button>
      </div>
    </section>
  );
}
