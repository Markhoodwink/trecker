import type { ExerciseInputMode, WorkoutSet } from '../../shared/types';

const ruIntegerFormatter = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 0,
});

const ruShortMonths = [
  'янв.',
  'фев.',
  'мар.',
  'апр.',
  'мая',
  'июн.',
  'июл.',
  'авг.',
  'сен.',
  'окт.',
  'ноя.',
  'дек.',
];

function parseDateValue(isoOrDate: string): Date | null {
  if (!isoOrDate) return null;
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoOrDate.trim());
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const parsed = new Date(year, month - 1, day);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(isoOrDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatWeightKg(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 100) / 100;
  if (Object.is(rounded, -0)) return '0';
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(/\.?0+$/, '');
}

export function formatTonnageKg(value: number): string {
  if (!Number.isFinite(value)) return '0 кг';
  const rounded = Math.round(value);
  const formatted = ruIntegerFormatter
    .format(rounded)
    .replace(/[\u00A0\u202F]/g, ' ');
  return `${formatted} кг`;
}

export function formatDurationMinRu(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0 мин';
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours === 0) return `${mins} мин`;
  if (mins === 0) return `${hours} ч`;
  return `${hours} ч ${mins} мин`;
}

export function formatDateRu(isoOrDate: string): string {
  const date = parseDateValue(isoOrDate);
  if (!date) return isoOrDate;
  const day = date.getDate();
  const month = ruShortMonths[date.getMonth()] ?? '';
  const nowYear = new Date().getFullYear();
  const year = date.getFullYear();
  if (year !== nowYear) {
    return `${day} ${month} ${year}`;
  }
  return `${day} ${month}`;
}

export function formatShortDateRu(isoOrDate: string): string {
  const date = parseDateValue(isoOrDate);
  if (!date) return isoOrDate;
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}`;
}

export function formatDaysAgoRu(days: number | null): string {
  if (days === null || !Number.isFinite(days)) return 'Не было';
  const rounded = Math.max(0, Math.floor(days));
  if (rounded === 0) return 'Сегодня';
  if (rounded === 1) return 'Вчера';
  return `${rounded} дн. назад`;
}

export function formatSetBriefRu(
  set: Pick<WorkoutSet, 'weightKg' | 'reps' | 'rir' | 'isWarmup'>,
  inputMode: ExerciseInputMode,
): string {
  const rirLabel = set.rir === 4 ? 'RIR 4+' : `RIR ${set.rir}`;
  const reps = Math.max(0, Math.round(set.reps));
  const weight = formatWeightKg(Math.abs(set.weightKg));

  if (inputMode === 'bodyweight') {
    if (set.weightKg > 0) {
      return `+${weight} кг × ${reps} · ${rirLabel}`;
    }
    return `${reps} повт · ${rirLabel}`;
  }

  if (inputMode === 'assisted') {
    return `−${weight} кг × ${reps} · ${rirLabel}`;
  }

  return `${weight} × ${reps} · ${rirLabel}`;
}

export function getTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function generateId(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  const rand = Math.random().toString(16).slice(2, 10);
  const time = Date.now().toString(16);
  return `id-${time}-${rand}`;
}
