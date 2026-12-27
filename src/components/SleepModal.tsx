import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, Trash2, Upload, X } from 'lucide-react';
import type { SleepEntry, SleepSource } from '../../shared/types';
import {
  formatDateRu,
  formatDurationMinRu,
  generateId,
  getTodayDateKey,
} from '../lib/format';
import { parseSleepImportText, type ParsedSleepEntry } from '../lib/sleepParser';

export interface SleepModalProps {
  isOpen: boolean;
  sleepEntries: SleepEntry[];
  onClose: () => void;
  onSaveEntries: (entries: SleepEntry[]) => void;
  onDeleteEntry: (id: string) => void;
}

type ModalTab = 'manual' | 'import';

const SOURCE_LABELS_RU: Record<SleepSource, string> = {
  manual: 'Вручную',
  fitbit: 'Fitbit',
  google_health: 'Google Health',
  health_connect: 'Health Connect',
  csv: 'CSV',
  json: 'JSON',
};

function parseOptionalInt(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.round(num);
}

function formatStagesBrief(entry: ParsedSleepEntry): string {
  const parts: string[] = [];
  if (entry.deepMin !== undefined) parts.push(`Г ${entry.deepMin}`);
  if (entry.remMin !== undefined) parts.push(`Б ${entry.remMin}`);
  if (entry.lightMin !== undefined) parts.push(`Л ${entry.lightMin}`);
  if (entry.awakeMin !== undefined) parts.push(`Бд ${entry.awakeMin}`);
  return parts.length > 0 ? parts.join(' / ') : '—';
}

export function SleepModal({
  isOpen,
  sleepEntries,
  onClose,
  onSaveEntries,
  onDeleteEntry,
}: SleepModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('manual');

  // Manual form state
  const [date, setDate] = useState<string>(() => getTodayDateKey());
  const [hours, setHours] = useState<string>('7');
  const [minutes, setMinutes] = useState<string>('30');
  const [showStages, setShowStages] = useState<boolean>(false);
  const [deepMin, setDeepMin] = useState<string>('');
  const [remMin, setRemMin] = useState<string>('');
  const [lightMin, setLightMin] = useState<string>('');
  const [awakeMin, setAwakeMin] = useState<string>('');
  const [score, setScore] = useState<string>('');
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualNotice, setManualNotice] = useState<string | null>(null);

  // Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [importPreview, setImportPreview] = useState<ParsedSleepEntry[]>([]);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const activeEntries = useMemo(
    () =>
      sleepEntries
        .filter((entry) => !entry.deletedAt)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [sleepEntries],
  );

  const entryIdByDate = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of activeEntries) {
      map.set(entry.date, entry.id);
    }
    return map;
  }, [activeEntries]);

  if (!isOpen) return null;

  const handleManualSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setManualError(null);
    setManualNotice(null);

    if (!date.trim()) {
      setManualError('Выберите дату записи');
      return;
    }

    const parsedHours = hours.trim() === '' ? 0 : Number(hours.trim());
    const parsedMinutes = minutes.trim() === '' ? 0 : Number(minutes.trim());

    if (
      !Number.isFinite(parsedHours) ||
      !Number.isFinite(parsedMinutes) ||
      parsedHours < 0 ||
      parsedMinutes < 0
    ) {
      setManualError('Укажите корректное число часов и минут');
      return;
    }

    const totalMin = Math.round(parsedHours * 60 + parsedMinutes);
    if (totalMin < 30 || totalMin > 1440) {
      setManualError('Длительность сна должна быть от 30 минут до 24 часов');
      return;
    }

    const rawScore = score.trim();
    let parsedScore: number | undefined;
    if (rawScore !== '') {
      const numScore = Number(rawScore);
      if (!Number.isFinite(numScore) || numScore < 0 || numScore > 100) {
        setManualError('Оценка сна должна быть в диапазоне от 0 до 100');
        return;
      }
      parsedScore = Math.round(numScore);
    }

    const existingId = entryIdByDate.get(date.trim());
    const entry: SleepEntry = {
      id: existingId ?? generateId(),
      date: date.trim(),
      durationMin: totalMin,
      source: 'manual',
      updatedAt: new Date().toISOString(),
    };

    const parsedDeep = parseOptionalInt(deepMin);
    const parsedRem = parseOptionalInt(remMin);
    const parsedLight = parseOptionalInt(lightMin);
    const parsedAwake = parseOptionalInt(awakeMin);

    if (parsedDeep !== undefined) entry.deepMin = parsedDeep;
    if (parsedRem !== undefined) entry.remMin = parsedRem;
    if (parsedLight !== undefined) entry.lightMin = parsedLight;
    if (parsedAwake !== undefined) entry.awakeMin = parsedAwake;
    if (parsedScore !== undefined) entry.score = parsedScore;

    onSaveEntries([entry]);
    setManualNotice(
      existingId
        ? `Запись за ${formatDateRu(entry.date)} обновлена`
        : `Запись за ${formatDateRu(entry.date)} сохранена`,
    );
    setDeepMin('');
    setRemMin('');
    setLightMin('');
    setAwakeMin('');
    setScore('');
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setImportError(null);
    setImportWarnings([]);
    setImportNotice(null);
    setImportPreview([]);
    setImportFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseSleepImportText(text, file.name);
      if (result.error) {
        setImportError(result.error);
        setImportWarnings(result.warnings);
        return;
      }
      setImportWarnings(result.warnings);
      setImportPreview(result.entries);
    };
    reader.onerror = () => {
      setImportError('Не удалось прочитать выбранный файл');
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (importPreview.length === 0) return;
    const nowIso = new Date().toISOString();
    const mapped: SleepEntry[] = importPreview.map((row) => ({
      ...row,
      id: entryIdByDate.get(row.date) ?? generateId(),
      updatedAt: nowIso,
    }));

    onSaveEntries(mapped);
    setImportNotice(`Импортировано записей: ${mapped.length}`);
    setImportPreview([]);
    setImportWarnings([]);
    setImportFileName(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sleep-modal-title"
    >
      <div
        className="bg-[#111114] border-t sm:border border-[#24242A] rounded-t-2xl sm:rounded-2xl max-h-[90vh] w-full max-w-lg flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#24242A] flex items-center justify-between gap-3 shrink-0">
          <h2 id="sleep-modal-title" className="text-base font-semibold text-[#F4F4F5]">
            Сон и восстановление
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#16161A] transition-colors shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-4 pt-3 shrink-0">
          <div
            className="grid grid-cols-2 gap-1 p-1 bg-[#0C0C0F] border border-[#24242A] rounded-xl"
            role="tablist"
            aria-label="Способ добавления сна"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'manual'}
              onClick={() => setActiveTab('manual')}
              className={`min-h-[44px] px-3 rounded-lg text-sm font-medium transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5] ${
                activeTab === 'manual'
                  ? 'bg-[#16161A] text-[#F4F4F5] border border-[#24242A]'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5] border border-transparent'
              }`}
            >
              Вручную
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'import'}
              onClick={() => setActiveTab('import')}
              className={`min-h-[44px] px-3 rounded-lg text-sm font-medium transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5] ${
                activeTab === 'import'
                  ? 'bg-[#16161A] text-[#F4F4F5] border border-[#24242A]'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5] border border-transparent'
              }`}
            >
              Импорт CSV/JSON
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 overflow-y-auto overscroll-contain">
          {activeTab === 'manual' ? (
            <>
              <form onSubmit={handleManualSubmit} className="space-y-3" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="sleep-date" className="block text-xs font-medium text-[#A1A1AA]">
                    Дата
                  </label>
                  <input
                    id="sleep-date"
                    type="date"
                    value={date}
                    onChange={(event) => {
                      setDate(event.target.value);
                      setManualError(null);
                      setManualNotice(null);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] tabular-nums focus:outline-none focus:border-[#52525B]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="sleep-hours"
                      className="block text-xs font-medium text-[#A1A1AA]"
                    >
                      Часы
                    </label>
                    <input
                      id="sleep-hours"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={hours}
                      onChange={(event) => {
                        setHours(event.target.value);
                        setManualError(null);
                        setManualNotice(null);
                      }}
                      placeholder="7"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] tabular-nums placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="sleep-minutes"
                      className="block text-xs font-medium text-[#A1A1AA]"
                    >
                      Минуты
                    </label>
                    <input
                      id="sleep-minutes"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={minutes}
                      onChange={(event) => {
                        setMinutes(event.target.value);
                        setManualError(null);
                        setManualNotice(null);
                      }}
                      placeholder="30"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] tabular-nums placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B]"
                    />
                  </div>
                </div>

                {/* Collapsible optional stages */}
                <div className="bg-[#16161A] border border-[#24242A] rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowStages((prev) => !prev)}
                    aria-expanded={showStages}
                    className="w-full min-h-[44px] px-3.5 flex items-center justify-between gap-2 text-sm text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#F4F4F5]"
                  >
                    <span>Фазы и оценка (необязательно)</span>
                    {showStages ? (
                      <ChevronUp size={16} strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>

                  {showStages && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-[#24242A] grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label
                          htmlFor="sleep-deep"
                          className="block text-xs text-[#71717A]"
                        >
                          Глубокий (мин)
                        </label>
                        <input
                          id="sleep-deep"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={deepMin}
                          onChange={(event) => setDeepMin(event.target.value)}
                          placeholder="—"
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] tabular-nums placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="sleep-rem"
                          className="block text-xs text-[#71717A]"
                        >
                          REM / быстрый (мин)
                        </label>
                        <input
                          id="sleep-rem"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={remMin}
                          onChange={(event) => setRemMin(event.target.value)}
                          placeholder="—"
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] tabular-nums placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="sleep-light"
                          className="block text-xs text-[#71717A]"
                        >
                          Лёгкий (мин)
                        </label>
                        <input
                          id="sleep-light"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={lightMin}
                          onChange={(event) => setLightMin(event.target.value)}
                          placeholder="—"
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] tabular-nums placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="sleep-awake"
                          className="block text-xs text-[#71717A]"
                        >
                          Бодрствование (мин)
                        </label>
                        <input
                          id="sleep-awake"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={awakeMin}
                          onChange={(event) => setAwakeMin(event.target.value)}
                          placeholder="—"
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] tabular-nums placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B]"
                        />
                      </div>
                      <div className="col-span-2 space-y-1">
                        <label
                          htmlFor="sleep-score"
                          className="block text-xs text-[#71717A]"
                        >
                          Оценка (0–100)
                        </label>
                        <input
                          id="sleep-score"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={score}
                          onChange={(event) => setScore(event.target.value)}
                          placeholder="—"
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] tabular-nums placeholder:text-[#52525B] focus:outline-none focus:border-[#52525B]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {manualError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#991B1B] bg-[#7F1D1D]/20 px-3.5 py-2.5 text-sm text-[#F4F4F5]"
                  >
                    {manualError}
                  </div>
                )}

                {manualNotice && (
                  <div className="rounded-xl border border-[#24242A] bg-[#16161A] px-3.5 py-2.5 text-sm text-[#D4D4D8]">
                    {manualNotice}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] active:bg-[#991B1B] text-sm font-semibold text-[#F4F4F5] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5]"
                >
                  Сохранить запись
                </button>
              </form>

              {/* Recent sleep entries */}
              <div className="pt-2 border-t border-[#24242A]">
                <h3 className="text-sm font-medium text-[#F4F4F5] mb-2">
                  Последние записи
                </h3>
                {activeEntries.length === 0 ? (
                  <div className="bg-[#16161A] border border-[#24242A] rounded-xl px-3.5 py-4 text-sm text-[#71717A]">
                    Записей о сне пока нет
                  </div>
                ) : (
                  <div className="bg-[#16161A] border border-[#24242A] rounded-xl divide-y divide-[#24242A] overflow-hidden">
                    {activeEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className="pl-3.5 pr-1.5 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="text-sm font-medium text-[#F4F4F5] tabular-nums">
                              {formatDurationMinRu(entry.durationMin)}
                            </span>
                            <span className="text-xs text-[#A1A1AA]">
                              {formatDateRu(entry.date)}
                            </span>
                            {entry.score !== undefined && (
                              <span className="text-xs text-[#D4D4D8] tabular-nums">
                                Оценка {entry.score}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#0C0C0F] border border-[#24242A] text-[11px] text-[#A1A1AA]">
                              {SOURCE_LABELS_RU[entry.source]}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label={`Удалить запись за ${formatDateRu(entry.date)}`}
                          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#71717A] hover:text-[#EF4444] hover:bg-[#1C1C22] transition-colors shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
                        >
                          <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="bg-[#16161A] border border-[#24242A] rounded-xl p-3.5 space-y-1.5 text-sm text-[#A1A1AA] leading-relaxed">
                <div className="font-medium text-[#F4F4F5]">Поддерживаемые форматы</div>
                <p className="text-xs text-[#A1A1AA]">
                  Fitbit JSON/CSV, Google Health / Health Connect JSON/CSV, а также таблицы
                  CSV с разделителем «,», «;» или табуляцией.
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json,.txt"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Выбрать файл со сном"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#16161A] hover:bg-[#1C1C22] border border-[#24242A] text-sm font-medium text-[#F4F4F5] flex items-center justify-center gap-2 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F4F5]"
              >
                <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{importFileName ? `Файл: ${importFileName}` : 'Выбрать файл CSV или JSON'}</span>
              </button>

              {importError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#991B1B] bg-[#7F1D1D]/20 px-3.5 py-2.5 text-sm text-[#F4F4F5]"
                >
                  {importError}
                </div>
              )}

              {importWarnings.length > 0 && (
                <div className="rounded-xl border border-[#24242A] bg-[#16161A] px-3.5 py-2.5 space-y-1 text-xs text-[#A1A1AA]">
                  {importWarnings.map((warning) => (
                    <div key={warning}>{warning}</div>
                  ))}
                </div>
              )}

              {importNotice && (
                <div className="rounded-xl border border-[#24242A] bg-[#16161A] px-3.5 py-2.5 text-sm text-[#D4D4D8]">
                  {importNotice}
                </div>
              )}

              {importPreview.length > 0 && (
                <div className="space-y-3">
                  <div className="bg-[#16161A] border border-[#24242A] rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[#24242A] text-[#71717A] font-medium">
                            <th className="py-2 px-2.5 whitespace-nowrap">Дата</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Сон</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Фазы</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Оценка</th>
                            <th className="py-2 px-2.5 whitespace-nowrap">Источник</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#24242A] text-[#D4D4D8]">
                          {importPreview.map((row) => (
                            <tr key={row.date}>
                              <td className="py-2 px-2.5 whitespace-nowrap tabular-nums">
                                {formatDateRu(row.date)}
                              </td>
                              <td className="py-2 px-2.5 whitespace-nowrap font-medium text-[#F4F4F5] tabular-nums">
                                {formatDurationMinRu(row.durationMin)}
                              </td>
                              <td className="py-2 px-2.5 whitespace-nowrap text-[#A1A1AA] tabular-nums">
                                {formatStagesBrief(row)}
                              </td>
                              <td className="py-2 px-2.5 whitespace-nowrap tabular-nums">
                                {row.score !== undefined ? row.score : '—'}
                              </td>
                              <td className="py-2 px-2.5 whitespace-nowrap text-[#A1A1AA]">
                                {SOURCE_LABELS_RU[row.source]}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] active:bg-[#991B1B] text-sm font-semibold text-[#F4F4F5] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5]"
                  >
                    Импортировать {importPreview.length} зап.
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
