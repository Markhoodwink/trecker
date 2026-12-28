import { promises as fs } from 'node:fs';
import path from 'node:path';
import type {
  DailyCheckIn,
  TrainingFocusGoal,
  TreckerDatabaseSnapshot,
  WorkoutSession,
} from '../shared/types.js';
import {
  sanitizeDailyCheckIn,
  sanitizeFavorites,
  sanitizeWorkout,
} from './sync.js';

const SYNC_CODE_PATTERN =
  /^(?:[A-Z0-9]{2,6}(?:-[A-Z0-9]{2,8}){1,3}|[A-Z0-9]{6,24})$/;

export function normalizeAndValidateSyncCode(raw: string): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const normalized = raw.trim().toUpperCase();
  if (normalized.length === 0) {
    return null;
  }
  if (
    normalized.includes('.') ||
    normalized.includes('/') ||
    normalized.includes('\\') ||
    /\s/.test(normalized)
  ) {
    return null;
  }
  return SYNC_CODE_PATTERN.test(normalized) ? normalized : null;
}

export function createEmptySnapshot(): TreckerDatabaseSnapshot {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    workouts: [],
    customExercises: [],
    templates: [],
    sleepEntries: [],
    dailyCheckIns: [],
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTransientRenameError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const code = (error as NodeJS.ErrnoException).code;
  return code === 'EPERM' || code === 'EBUSY' || code === 'EACCES';
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function normalizeFocusGoal(raw: unknown): TrainingFocusGoal | undefined {
  if (!isPlainObject(raw)) {
    return undefined;
  }
  if (
    typeof raw.target !== 'string' ||
    raw.target.trim().length === 0 ||
    typeof raw.startedAt !== 'string' ||
    raw.startedAt.trim().length === 0 ||
    typeof raw.updatedAt !== 'string' ||
    raw.updatedAt.trim().length === 0
  ) {
    return undefined;
  }
  const periodWeeks =
    raw.periodWeeks === null ||
    (typeof raw.periodWeeks === 'number' &&
      Number.isFinite(raw.periodWeeks) &&
      raw.periodWeeks > 0)
      ? raw.periodWeeks
      : null;

  const result: TrainingFocusGoal = {
    target: raw.target as TrainingFocusGoal['target'],
    periodWeeks,
    startedAt: raw.startedAt,
    updatedAt: raw.updatedAt,
  };

  if (raw.endsAt === null || typeof raw.endsAt === 'string') {
    result.endsAt = raw.endsAt;
  }
  if (
    typeof raw.weeklySetTarget === 'number' &&
    Number.isFinite(raw.weeklySetTarget) &&
    raw.weeklySetTarget > 0
  ) {
    result.weeklySetTarget = raw.weeklySetTarget;
  }

  return result;
}

function normalizeSnapshot(raw: unknown): TreckerDatabaseSnapshot {
  if (!isPlainObject(raw)) {
    throw new Error('Ошибка чтения базы данных: ожидался JSON-объект.');
  }

  const fallback = createEmptySnapshot();
  const focusGoal = normalizeFocusGoal(raw.focusGoal);
  const favorites = sanitizeFavorites(raw.favorites) ?? undefined;
  const workouts = Array.isArray(raw.workouts)
    ? (raw.workouts as WorkoutSession[]).map((w) =>
        isPlainObject(w) ? sanitizeWorkout(w) : w,
      )
    : fallback.workouts;
  const dailyCheckIns = Array.isArray(raw.dailyCheckIns)
    ? raw.dailyCheckIns
        .map((item) => sanitizeDailyCheckIn(item))
        .filter((item): item is DailyCheckIn => item !== null)
    : (fallback.dailyCheckIns ?? []);

  return {
    version:
      typeof raw.version === 'number' && Number.isFinite(raw.version) && raw.version >= 1
        ? raw.version
        : fallback.version,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt.trim().length > 0
        ? raw.updatedAt
        : fallback.updatedAt,
    workouts,
    customExercises: Array.isArray(raw.customExercises)
      ? (raw.customExercises as TreckerDatabaseSnapshot['customExercises'])
      : fallback.customExercises,
    templates: Array.isArray(raw.templates)
      ? (raw.templates as TreckerDatabaseSnapshot['templates'])
      : fallback.templates,
    sleepEntries: Array.isArray(raw.sleepEntries)
      ? (raw.sleepEntries as TreckerDatabaseSnapshot['sleepEntries'])
      : fallback.sleepEntries,
    dailyCheckIns,
    ...(favorites ? { favorites } : {}),
    ...(focusGoal ? { focusGoal } : {}),
  };
}

export class JsonStorageRepository {
  public readonly filePath: string;
  private readonly queues = new Map<string, Promise<unknown>>();

  constructor(
    filePath: string = path.resolve(process.cwd(), 'data/runtime/trecker-db.json'),
  ) {
    this.filePath = path.resolve(filePath);
  }

  public resolveTargetPath(syncCode?: string): string {
    if (!syncCode) {
      return this.filePath;
    }
    const normalized = normalizeAndValidateSyncCode(syncCode);
    if (!normalized) {
      throw new Error(
        'Некорректный код синхронизации. Используй формат TRK-XXXX-XXXX.',
      );
    }
    return path.join(path.dirname(this.filePath), 'profiles', `${normalized}.json`);
  }

  private runExclusive<T>(targetPath: string, task: () => Promise<T>): Promise<T> {
    const prev = this.queues.get(targetPath) ?? Promise.resolve();
    const operation = prev.then(task, task);
    this.queues.set(
      targetPath,
      operation.catch(() => undefined),
    );
    return operation;
  }

  private async ensureParentDir(targetPath: string): Promise<void> {
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
  }

  private async readUnlocked(targetPath: string): Promise<TreckerDatabaseSnapshot> {
    await this.ensureParentDir(targetPath);

    try {
      const content = await fs.readFile(targetPath, 'utf-8');
      const parsed: unknown = JSON.parse(content);
      return normalizeSnapshot(parsed);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | undefined)?.code;
      if (code === 'ENOENT') {
        return createEmptySnapshot();
      }
      throw error;
    }
  }

  private async renameWithRetry(tmpPath: string, targetPath: string): Promise<void> {
    const maxAttempts = 6;
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await fs.rename(tmpPath, targetPath);
        return;
      } catch (error) {
        lastError = error;
        if (!isTransientRenameError(error) || attempt === maxAttempts) {
          throw error;
        }
        await delay(15 * attempt);
      }
    }

    throw lastError;
  }

  private async writeUnlocked(
    targetPath: string,
    snapshot: TreckerDatabaseSnapshot,
  ): Promise<void> {
    await this.ensureParentDir(targetPath);

    const suffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}`;
    const tmpPath = `${targetPath}.${suffix}.tmp`;
    const serialized = `${JSON.stringify(snapshot, null, 2)}\n`;

    try {
      await fs.writeFile(tmpPath, serialized, 'utf-8');
      await this.renameWithRetry(tmpPath, targetPath);
    } catch (error) {
      await fs.unlink(tmpPath).catch(() => undefined);
      throw error;
    }
  }

  public read(syncCode?: string): Promise<TreckerDatabaseSnapshot> {
    const targetPath = this.resolveTargetPath(syncCode);
    return this.runExclusive(targetPath, () => this.readUnlocked(targetPath));
  }

  public write(snapshot: TreckerDatabaseSnapshot, syncCode?: string): Promise<void> {
    const targetPath = this.resolveTargetPath(syncCode);
    return this.runExclusive(targetPath, () =>
      this.writeUnlocked(targetPath, snapshot),
    );
  }

  public update<T>(
    mutator: (
      current: TreckerDatabaseSnapshot,
    ) =>
      | { next: TreckerDatabaseSnapshot; result: T }
      | Promise<{ next: TreckerDatabaseSnapshot; result: T }>,
    syncCode?: string,
  ): Promise<T> {
    const targetPath = this.resolveTargetPath(syncCode);
    return this.runExclusive(targetPath, async () => {
      const current = await this.readUnlocked(targetPath);
      const { next, result } = await mutator(current);
      await this.writeUnlocked(targetPath, next);
      return result;
    });
  }

  public checkProfile(
    syncCode: string,
  ): Promise<{ exists: boolean; workoutsCount: number }> {
    const targetPath = this.resolveTargetPath(syncCode);
    return this.runExclusive(targetPath, async () => {
      try {
        await fs.access(targetPath);
      } catch {
        return { exists: false, workoutsCount: 0 };
      }
      const snapshot = await this.readUnlocked(targetPath);
      const workoutsCount = snapshot.workouts.filter((w) => !w.deletedAt).length;
      return { exists: true, workoutsCount };
    });
  }
}
