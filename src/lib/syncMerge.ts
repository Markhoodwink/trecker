import type {
  FavoriteExercisesState,
  PendingMutations,
  TrainingFocusGoal,
  TreckerDatabaseSnapshot,
} from '../../shared/types';
import { BUILT_IN_TEMPLATES } from '../data/templates';

const SYNC_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SYNC_CODE_PATTERN =
  /^(?:[A-Z0-9]{2,6}(?:-[A-Z0-9]{2,8}){1,3}|[A-Z0-9]{6,24})$/;

export interface VersionedEntity {
  id: string;
  updatedAt: string;
  deletedAt?: string;
}

export function normalizeSyncCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidSyncCode(raw: string): boolean {
  const normalized = normalizeSyncCode(raw);
  if (!normalized) return false;
  if (
    normalized.includes('.') ||
    normalized.includes('/') ||
    normalized.includes('\\') ||
    /\s/.test(normalized)
  ) {
    return false;
  }
  return SYNC_CODE_PATTERN.test(normalized);
}

function randomByte(index: number): number {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const arr = new Uint8Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0] ?? 0;
  }
  return Math.floor((Math.random() * 256 + index * 37) % 256);
}

export function generateSyncCode(): string {
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i += 1) {
    part1 += SYNC_CODE_ALPHABET[randomByte(i) % SYNC_CODE_ALPHABET.length];
    part2 += SYNC_CODE_ALPHABET[randomByte(i + 4) % SYNC_CODE_ALPHABET.length];
  }
  return `TRK-${part1}-${part2}`;
}

export function parseTimestamp(iso: string | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

export function mergeEntityLists<T extends VersionedEntity>(
  localList: T[],
  remoteList: T[],
): T[] {
  const byId = new Map<string, T>();

  const upsert = (item: T): void => {
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
      return;
    }
    const existingMs = parseTimestamp(existing.updatedAt);
    const candidateMs = parseTimestamp(item.updatedAt);
    if (candidateMs > existingMs) {
      byId.set(item.id, item);
      return;
    }
    if (candidateMs === existingMs && item.deletedAt && !existing.deletedAt) {
      byId.set(item.id, item);
    }
  };

  for (const item of localList) upsert(item);
  for (const item of remoteList) upsert(item);

  return Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id));
}

export function mergeFocusGoalLww(
  localGoal?: TrainingFocusGoal,
  remoteGoal?: TrainingFocusGoal,
): TrainingFocusGoal | undefined {
  if (!localGoal) return remoteGoal;
  if (!remoteGoal) return localGoal;
  return parseTimestamp(remoteGoal.updatedAt) > parseTimestamp(localGoal.updatedAt)
    ? remoteGoal
    : localGoal;
}

export function normalizeFavoriteIds(ids: unknown[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

export function parseValidFavorites(
  value: unknown,
): FavoriteExercisesState | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const candidate = value as Partial<FavoriteExercisesState>;
  if (!Array.isArray(candidate.ids)) return undefined;
  if (typeof candidate.updatedAt !== 'string' || !candidate.updatedAt.trim()) {
    return undefined;
  }
  return {
    ids: normalizeFavoriteIds(candidate.ids),
    updatedAt: candidate.updatedAt,
  };
}

export function mergeFavoritesLww(
  local?: FavoriteExercisesState,
  remote?: FavoriteExercisesState,
): FavoriteExercisesState | undefined {
  if (!local && !remote) return undefined;
  const winner = !local
    ? remote!
    : !remote
      ? local
      : parseTimestamp(remote.updatedAt) > parseTimestamp(local.updatedAt)
        ? remote
        : local;
  return {
    ids: normalizeFavoriteIds(Array.isArray(winner.ids) ? winner.ids : []),
    updatedAt: winner.updatedAt,
  };
}

export function mergeSnapshots(
  local: TreckerDatabaseSnapshot,
  remote: TreckerDatabaseSnapshot,
): TreckerDatabaseSnapshot {
  const localMs = parseTimestamp(local.updatedAt);
  const remoteMs = parseTimestamp(remote.updatedAt);
  const updatedAt = remoteMs >= localMs ? remote.updatedAt : local.updatedAt;
  const focusGoal = mergeFocusGoalLww(local.focusGoal, remote.focusGoal);
  const favorites = mergeFavoritesLww(local.favorites, remote.favorites);

  return {
    version: Math.max(local.version || 1, remote.version || 1),
    updatedAt,
    workouts: mergeEntityLists(local.workouts, remote.workouts),
    customExercises: mergeEntityLists(
      local.customExercises,
      remote.customExercises,
    ),
    templates: mergeEntityLists(local.templates, remote.templates),
    sleepEntries: mergeEntityLists(
      local.sleepEntries ?? [],
      remote.sleepEntries ?? [],
    ),
    dailyCheckIns: mergeEntityLists(
      local.dailyCheckIns ?? [],
      remote.dailyCheckIns ?? [],
    ),
    ...(favorites ? { favorites } : {}),
    ...(focusGoal ? { focusGoal } : {}),
  };
}

export function createInitialSnapshot(): TreckerDatabaseSnapshot {
  return {
    version: 1,
    updatedAt: '2026-01-01T00:00:00.000Z',
    workouts: [],
    customExercises: [],
    templates: BUILT_IN_TEMPLATES.map((tpl) => ({
      ...tpl,
      items: tpl.items.map((item) => ({ ...item })),
    })),
    sleepEntries: [],
    dailyCheckIns: [],
  };
}

export function createEmptyPendingMutations(): PendingMutations {
  return {
    workouts: [],
    customExercises: [],
    templates: [],
    sleepEntries: [],
    dailyCheckIns: [],
  };
}

export function countPendingMutations(pending: PendingMutations): number {
  return (
    pending.workouts.length +
    pending.customExercises.length +
    pending.templates.length +
    (pending.sleepEntries?.length ?? 0) +
    pending.dailyCheckIns.length +
    (pending.favorites ? 1 : 0) +
    (pending.focusGoal ? 1 : 0)
  );
}

export interface SentMutationsSnapshot {
  workouts: Map<string, string>;
  customExercises: Map<string, string>;
  templates: Map<string, string>;
  sleepEntries: Map<string, string>;
  dailyCheckIns: Map<string, string>;
  favoritesUpdatedAt?: string;
  focusGoalUpdatedAt?: string;
}

function buildSentIndex<T extends VersionedEntity>(items: T[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of items) {
    map.set(item.id, item.updatedAt);
  }
  return map;
}

function pruneSentItems<T extends VersionedEntity>(
  current: T[],
  sent: Map<string, string>,
): T[] {
  return current.filter((item) => {
    const sentUpdatedAt = sent.get(item.id);
    return sentUpdatedAt === undefined || item.updatedAt !== sentUpdatedAt;
  });
}

export function snapshotSentMutations(
  pending: PendingMutations,
): SentMutationsSnapshot {
  return {
    workouts: buildSentIndex(pending.workouts),
    customExercises: buildSentIndex(pending.customExercises),
    templates: buildSentIndex(pending.templates),
    sleepEntries: buildSentIndex(pending.sleepEntries ?? []),
    dailyCheckIns: buildSentIndex(pending.dailyCheckIns),
    favoritesUpdatedAt: pending.favorites?.updatedAt,
    focusGoalUpdatedAt: pending.focusGoal?.updatedAt,
  };
}

export function pruneSentMutations(
  current: PendingMutations,
  sent: SentMutationsSnapshot,
): PendingMutations {
  const keepFavorites =
    current.favorites && current.favorites.updatedAt !== sent.favoritesUpdatedAt
      ? current.favorites
      : undefined;
  const keepFocusGoal =
    current.focusGoal && current.focusGoal.updatedAt !== sent.focusGoalUpdatedAt
      ? current.focusGoal
      : undefined;

  return {
    workouts: pruneSentItems(current.workouts, sent.workouts),
    customExercises: pruneSentItems(current.customExercises, sent.customExercises),
    templates: pruneSentItems(current.templates, sent.templates),
    sleepEntries: pruneSentItems(current.sleepEntries ?? [], sent.sleepEntries),
    dailyCheckIns: pruneSentItems(current.dailyCheckIns, sent.dailyCheckIns),
    ...(keepFavorites ? { favorites: keepFavorites } : {}),
    ...(keepFocusGoal ? { focusGoal: keepFocusGoal } : {}),
  };
}

export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes('network') ||
      msg.includes('fetch') ||
      msg.includes('econnrefused') ||
      msg.includes('offline')
    );
  }
  return false;
}
