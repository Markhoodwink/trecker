import type { SleepEntry, SleepSource } from '../../shared/types';

export type ParsedSleepEntry = Omit<SleepEntry, 'id' | 'updatedAt'>;

export interface SleepParseResult {
  entries: ParsedSleepEntry[];
  warnings: string[];
  error: string | null;
}

const MIN_DURATION_MIN = 30;
const MAX_DURATION_MIN = 1440;

function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(',', '.');
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

function normalizeDateKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value) return null;

  // YYYY-MM-DD or ISO prefix
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    return isValidCalendarDate(y, m, d) ? `${y}-${pad2(m)}-${pad2(d)}` : null;
  }

  // DD.MM.YYYY or DD/MM/YYYY
  const ruMatch = /^(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(value);
  if (ruMatch) {
    const d = Number(ruMatch[1]);
    const m = Number(ruMatch[2]);
    const y = Number(ruMatch[3]);
    return isValidCalendarDate(y, m, d) ? `${y}-${pad2(m)}-${pad2(d)}` : null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const y = parsed.getUTCFullYear();
  const m = parsed.getUTCMonth() + 1;
  const d = parsed.getUTCDate();
  return isValidCalendarDate(y, m, d) ? `${y}-${pad2(m)}-${pad2(d)}` : null;
}

function parseDurationToMinutes(
  raw: unknown,
  hint: 'auto' | 'hours' | 'seconds' | 'ms' = 'auto',
): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw <= 0) return null;
    if (hint === 'ms' || (hint === 'auto' && raw > 10_000)) {
      return Math.round(raw / 60_000);
    }
    if (hint === 'seconds') {
      return Math.round(raw / 60);
    }
    if (hint === 'hours' || (hint === 'auto' && raw < 24 && !Number.isInteger(raw))) {
      return Math.round(raw * 60);
    }
    return Math.round(raw);
  }

  if (typeof raw !== 'string') return null;
  const text = raw.trim().toLowerCase();
  if (!text) return null;

  // HH:MM or HH:MM:SS
  const colonMatch = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text);
  if (colonMatch) {
    const hours = Number(colonMatch[1]);
    const mins = Number(colonMatch[2]);
    const secs = colonMatch[3] ? Number(colonMatch[3]) : 0;
    return Math.round(hours * 60 + mins + secs / 60);
  }

  // "7ч 30м", "7 ч 30 мин", "7h 30m"
  const hmMatch =
    /^(?:(\d+(?:[.,]\d+)?)\s*(?:ч|час\w*|h|hr\w*))?\s*(?:(\d+(?:[.,]\d+)?)\s*(?:м|мин\w*|m|min\w*))?$/.exec(
      text,
    );
  if (hmMatch && (hmMatch[1] || hmMatch[2])) {
    const h = hmMatch[1] ? Number(hmMatch[1].replace(',', '.')) : 0;
    const m = hmMatch[2] ? Number(hmMatch[2].replace(',', '.')) : 0;
    return Math.round(h * 60 + m);
  }

  const num = toFiniteNumber(text);
  if (num === null) return null;
  return parseDurationToMinutes(num, hint);
}

function parseStageDurationMinutes(
  startRaw: unknown,
  endRaw: unknown,
): number | null {
  if (typeof startRaw !== 'string' || typeof endRaw !== 'string') return null;
  const startMs = Date.parse(startRaw);
  const endMs = Date.parse(endRaw);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return null;
  }
  return (endMs - startMs) / 60_000;
}

function roundOptionalPositive(value: number | null | undefined): number | undefined {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return undefined;
  }
  const rounded = Math.round(value);
  return rounded >= 0 ? rounded : undefined;
}

function roundOptionalScore(value: number | null | undefined): number | undefined {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return undefined;
  }
  const rounded = Math.round(value);
  if (rounded < 0 || rounded > 100) return undefined;
  return rounded;
}

function deduplicateByDate(entries: ParsedSleepEntry[]): {
  deduped: ParsedSleepEntry[];
  droppedDuplicates: number;
} {
  const byDate = new Map<string, ParsedSleepEntry>();
  let droppedDuplicates = 0;

  for (const entry of entries) {
    const existing = byDate.get(entry.date);
    if (!existing) {
      byDate.set(entry.date, entry);
      continue;
    }
    droppedDuplicates += 1;
    if (entry.durationMin > existing.durationMin) {
      byDate.set(entry.date, entry);
    }
  }

  const deduped = Array.from(byDate.values()).sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  return { deduped, droppedDuplicates };
}

function extractJsonArray(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) return parsed;
  const obj = asRecord(parsed);
  if (!obj) return null;

  const candidateKeys = [
    'sleep',
    'sleepLogs',
    'data',
    'entries',
    'records',
    'items',
    'logs',
  ];

  for (const key of candidateKeys) {
    const val = obj[key];
    if (Array.isArray(val)) return val;
    const nested = asRecord(val);
    if (nested) {
      for (const innerKey of candidateKeys) {
        if (Array.isArray(nested[innerKey])) {
          return nested[innerKey] as unknown[];
        }
      }
    }
  }

  // Single sleep record object
  if (
    'dateOfSleep' in obj ||
    'date' in obj ||
    'startTime' in obj ||
    'durationMin' in obj ||
    'minutesAsleep' in obj
  ) {
    return [obj];
  }

  return null;
}

function detectJsonSource(obj: Record<string, unknown>): SleepSource {
  if ('dateOfSleep' in obj || 'minutesAsleep' in obj || 'levels' in obj) {
    return 'fitbit';
  }
  if ('sleepStages' in obj || 'dataOrigin' in obj || 'healthConnect' in obj) {
    return 'health_connect';
  }
  if ('totalSleepMinutes' in obj || 'stages' in obj || 'startTime' in obj) {
    return 'google_health';
  }
  return 'json';
}

function parseJsonRecord(raw: unknown): ParsedSleepEntry | null {
  const obj = asRecord(raw);
  if (!obj) return null;

  const source = detectJsonSource(obj);

  const date =
    normalizeDateKey(obj.dateOfSleep) ??
    normalizeDateKey(obj.date) ??
    normalizeDateKey(obj.day) ??
    normalizeDateKey(obj.endTime) ??
    normalizeDateKey(obj.startTime) ??
    normalizeDateKey(obj.start);

  if (!date) return null;

  let durationMin: number | null = null;

  if (obj.minutesAsleep !== undefined) {
    durationMin = parseDurationToMinutes(obj.minutesAsleep, 'auto');
  } else if (obj.durationMin !== undefined) {
    durationMin = parseDurationToMinutes(obj.durationMin, 'auto');
  } else if (obj.totalSleepMinutes !== undefined) {
    durationMin = parseDurationToMinutes(obj.totalSleepMinutes, 'auto');
  } else if (obj.sleepMinutes !== undefined) {
    durationMin = parseDurationToMinutes(obj.sleepMinutes, 'auto');
  } else if (obj.durationSeconds !== undefined) {
    durationMin = parseDurationToMinutes(obj.durationSeconds, 'seconds');
  } else if (obj.duration !== undefined) {
    durationMin = parseDurationToMinutes(obj.duration, 'auto');
  } else if (obj.minutes !== undefined) {
    durationMin = parseDurationToMinutes(obj.minutes, 'auto');
  }

  // Extract stages (Fitbit levels.summary or Google Health / Health Connect stages)
  let deepMin: number | undefined;
  let remMin: number | undefined;
  let lightMin: number | undefined;
  let awakeMin: number | undefined;

  const levels = asRecord(obj.levels);
  const summary = levels ? asRecord(levels.summary) : null;
  if (summary) {
    const deep = asRecord(summary.deep);
    const rem = asRecord(summary.rem);
    const light = asRecord(summary.light);
    const wake = asRecord(summary.wake);
    deepMin = roundOptionalPositive(toFiniteNumber(deep?.minutes));
    remMin = roundOptionalPositive(toFiniteNumber(rem?.minutes));
    lightMin = roundOptionalPositive(toFiniteNumber(light?.minutes));
    awakeMin = roundOptionalPositive(toFiniteNumber(wake?.minutes));
  }

  const stageList = Array.isArray(obj.stages)
    ? obj.stages
    : Array.isArray(obj.sleepStages)
      ? obj.sleepStages
      : null;

  if (stageList && stageList.length > 0) {
    let deepAcc = 0;
    let remAcc = 0;
    let lightAcc = 0;
    let awakeAcc = 0;
    let hasAnyStage = false;

    for (const item of stageList) {
      const stageObj = asRecord(item);
      if (!stageObj) continue;
      const stageName = String(stageObj.stage ?? stageObj.type ?? stageObj.level ?? '')
        .trim()
        .toLowerCase();
      let mins =
        toFiniteNumber(stageObj.minutes) ??
        toFiniteNumber(stageObj.durationMin) ??
        null;
      if (mins === null && stageObj.durationSeconds !== undefined) {
        const secs = toFiniteNumber(stageObj.durationSeconds);
        mins = secs !== null ? secs / 60 : null;
      }
      if (mins === null) {
        mins = parseStageDurationMinutes(
          stageObj.startTime ?? stageObj.start,
          stageObj.endTime ?? stageObj.end,
        );
      }
      if (mins === null || mins < 0) continue;

      if (stageName.includes('deep')) {
        deepAcc += mins;
        hasAnyStage = true;
      } else if (stageName.includes('rem')) {
        remAcc += mins;
        hasAnyStage = true;
      } else if (stageName.includes('light') || stageName === 'core') {
        lightAcc += mins;
        hasAnyStage = true;
      } else if (stageName.includes('awake') || stageName.includes('wake')) {
        awakeAcc += mins;
        hasAnyStage = true;
      }
    }

    if (hasAnyStage) {
      if (deepMin === undefined && deepAcc > 0) deepMin = Math.round(deepAcc);
      if (remMin === undefined && remAcc > 0) remMin = Math.round(remAcc);
      if (lightMin === undefined && lightAcc > 0) lightMin = Math.round(lightAcc);
      if (awakeMin === undefined && awakeAcc > 0) awakeMin = Math.round(awakeAcc);
    }
  }

  if (deepMin === undefined) {
    deepMin = roundOptionalPositive(
      toFiniteNumber(obj.deepMinutes ?? obj.deepMin ?? obj.minutesDeep),
    );
  }
  if (remMin === undefined) {
    remMin = roundOptionalPositive(
      toFiniteNumber(obj.remMinutes ?? obj.remMin ?? obj.minutesRem),
    );
  }
  if (lightMin === undefined) {
    lightMin = roundOptionalPositive(
      toFiniteNumber(obj.lightMinutes ?? obj.lightMin ?? obj.minutesLight),
    );
  }
  if (awakeMin === undefined) {
    awakeMin = roundOptionalPositive(
      toFiniteNumber(obj.awakeMinutes ?? obj.awakeMin ?? obj.minutesAwake),
    );
  }

  // Fallback duration from startTime/endTime minus awakeMin
  if (durationMin === null && obj.startTime && obj.endTime) {
    const span = parseStageDurationMinutes(obj.startTime, obj.endTime);
    if (span !== null) {
      durationMin = Math.round(span - (awakeMin ?? 0));
    }
  }

  if (
    durationMin === null ||
    durationMin < MIN_DURATION_MIN ||
    durationMin > MAX_DURATION_MIN
  ) {
    return null;
  }

  const score = roundOptionalScore(
    toFiniteNumber(obj.overall_score ?? obj.score ?? obj.sleepScore ?? obj.efficiency),
  );

  const entry: ParsedSleepEntry = {
    date,
    durationMin,
    source,
  };
  if (deepMin !== undefined) entry.deepMin = deepMin;
  if (remMin !== undefined) entry.remMin = remMin;
  if (lightMin !== undefined) entry.lightMin = lightMin;
  if (awakeMin !== undefined) entry.awakeMin = awakeMin;
  if (score !== undefined) entry.score = score;

  return entry;
}

function detectDelimiter(headerLine: string): string {
  const counts: Array<{ delimiter: string; count: number }> = [
    { delimiter: ';', count: (headerLine.match(/;/g) ?? []).length },
    { delimiter: '\t', count: (headerLine.match(/\t/g) ?? []).length },
    { delimiter: ',', count: (headerLine.match(/,/g) ?? []).length },
  ];
  counts.sort((a, b) => b.count - a.count);
  return counts[0].count > 0 ? counts[0].delimiter : ',';
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      fields.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  fields.push(current.trim());
  return fields;
}

function normalizeHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '')
    .replace(/ё/g, 'е');
}

function findColumnIndex(headers: string[], aliases: string[]): number {
  const normalizedAliases = aliases.map(normalizeHeader);
  return headers.findIndex((h) => normalizedAliases.includes(h));
}

function parseCsvText(text: string): SleepParseResult {
  const warnings: string[] = [];
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      entries: [],
      warnings,
      error:
        'В таблице не найдены строки с данными. Поддерживаются JSON (Fitbit, Google Health, Health Connect) и CSV/TSV с датой и длительностью сна.',
    };
  }

  const delimiter = detectDelimiter(lines[0]);
  const rawHeaders = parseDelimitedLine(lines[0], delimiter);
  const headers = rawHeaders.map(normalizeHeader);

  const dateIdx = findColumnIndex(headers, [
    'date',
    'dateofsleep',
    'day',
    'start',
    'starttime',
    'дата',
    'день',
  ]);
  const durationIdx = findColumnIndex(headers, [
    'durationmin',
    'minutesasleep',
    'totalsleepminutes',
    'sleepminutes',
    'duration',
    'minutes',
    'длительность',
    'сон',
    'минут',
    'часы',
  ]);
  const deepIdx = findColumnIndex(headers, [
    'deep',
    'deepmin',
    'deepminutes',
    'minutesdeep',
    'глубокий',
  ]);
  const remIdx = findColumnIndex(headers, [
    'rem',
    'remmin',
    'remminutes',
    'minutesrem',
    'быстрый',
  ]);
  const lightIdx = findColumnIndex(headers, [
    'light',
    'lightmin',
    'lightminutes',
    'minuteslight',
    'легкий',
    'лёгкий',
  ]);
  const awakeIdx = findColumnIndex(headers, [
    'awake',
    'awakemin',
    'minutesawake',
    'wake',
    'бодрствование',
  ]);
  const scoreIdx = findColumnIndex(headers, [
    'score',
    'sleepscore',
    'overall_score',
    'efficiency',
    'оценка',
    'качество',
  ]);

  if (dateIdx < 0 || durationIdx < 0) {
    return {
      entries: [],
      warnings,
      error:
        'Не удалось распознать столбцы даты и длительности сна. Ожидаются заголовки вроде «Дата», «Длительность» или date, durationMin, minutesAsleep.',
    };
  }

  const durationHeader = headers[durationIdx];
  const durationHint: 'auto' | 'hours' =
    durationHeader === 'часы' || durationHeader === 'hours' ? 'hours' : 'auto';

  const parsed: ParsedSleepEntry[] = [];
  let skippedRows = 0;

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseDelimitedLine(lines[i], delimiter);
    const date = normalizeDateKey(cols[dateIdx] ?? '');
    const durationMin = parseDurationToMinutes(
      cols[durationIdx] ?? '',
      durationHint,
    );

    if (
      !date ||
      durationMin === null ||
      durationMin < MIN_DURATION_MIN ||
      durationMin > MAX_DURATION_MIN
    ) {
      skippedRows += 1;
      continue;
    }

    const entry: ParsedSleepEntry = {
      date,
      durationMin,
      source: 'csv',
    };

    if (deepIdx >= 0) {
      const val = roundOptionalPositive(toFiniteNumber(cols[deepIdx]));
      if (val !== undefined) entry.deepMin = val;
    }
    if (remIdx >= 0) {
      const val = roundOptionalPositive(toFiniteNumber(cols[remIdx]));
      if (val !== undefined) entry.remMin = val;
    }
    if (lightIdx >= 0) {
      const val = roundOptionalPositive(toFiniteNumber(cols[lightIdx]));
      if (val !== undefined) entry.lightMin = val;
    }
    if (awakeIdx >= 0) {
      const val = roundOptionalPositive(toFiniteNumber(cols[awakeIdx]));
      if (val !== undefined) entry.awakeMin = val;
    }
    if (scoreIdx >= 0) {
      const val = roundOptionalScore(toFiniteNumber(cols[scoreIdx]));
      if (val !== undefined) entry.score = val;
    }

    parsed.push(entry);
  }

  if (parsed.length === 0) {
    return {
      entries: [],
      warnings,
      error:
        'Не найдено ни одной корректной записи о сне (длительность должна быть от 30 до 1440 минут, формат даты — ГГГГ-ММ-ДД или ДД.ММ.ГГГГ).',
    };
  }

  const { deduped, droppedDuplicates } = deduplicateByDate(parsed);
  if (skippedRows > 0) {
    warnings.push(`Пропущено строк с некорректными данными: ${skippedRows}.`);
  }
  if (droppedDuplicates > 0) {
    warnings.push(
      `Объединено дублей за одну дату (выбран основной сон): ${droppedDuplicates}.`,
    );
  }

  return { entries: deduped, warnings, error: null };
}

export function parseSleepImportText(
  rawText: string,
  fileName?: string,
): SleepParseResult {
  const cleaned = stripBom(rawText).trim();
  if (!cleaned) {
    return {
      entries: [],
      warnings: [],
      error:
        'Файл или текст пуст. Вставьте выгрузку сна в формате JSON (Fitbit, Google Health, Health Connect) или CSV/TSV.',
    };
  }

  const lowerName = (fileName ?? '').toLowerCase();
  const looksLikeJson =
    lowerName.endsWith('.json') ||
    cleaned.startsWith('{') ||
    cleaned.startsWith('[');

  if (looksLikeJson) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleaned);
    } catch {
      return {
        entries: [],
        warnings: [],
        error:
          'Не удалось разобрать JSON. Проверьте синтаксис файла или используйте экспорт Fitbit, Google Health, Health Connect либо CSV/TSV.',
      };
    }

    const records = extractJsonArray(parsedJson);
    if (!records || records.length === 0) {
      return {
        entries: [],
        warnings: [],
        error:
          'В JSON не найден список записей о сне. Поддерживаются выгрузки Fitbit, Google Health и Health Connect.',
      };
    }

    const entries: ParsedSleepEntry[] = [];
    let skipped = 0;
    for (const record of records) {
      const entry = parseJsonRecord(record);
      if (entry) {
        entries.push(entry);
      } else {
        skipped += 1;
      }
    }

    if (entries.length === 0) {
      return {
        entries: [],
        warnings: [],
        error:
          'Не найдено ни одной корректной записи о сне в JSON. Поддерживаются форматы Fitbit, Google Health, Health Connect и CSV/TSV.',
      };
    }

    const { deduped, droppedDuplicates } = deduplicateByDate(entries);
    const warnings: string[] = [];
    if (skipped > 0) {
      warnings.push(`Пропущено некорректных записей: ${skipped}.`);
    }
    if (droppedDuplicates > 0) {
      warnings.push(
        `Объединено дублей за одну дату (выбран основной сон): ${droppedDuplicates}.`,
      );
    }

    return { entries: deduped, warnings, error: null };
  }

  return parseCsvText(cleaned);
}
