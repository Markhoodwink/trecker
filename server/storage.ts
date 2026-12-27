import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { TreckerDatabaseSnapshot } from '../shared/types.js';

export function createEmptySnapshot(): TreckerDatabaseSnapshot {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    workouts: [],
    customExercises: [],
    templates: [],
    sleepEntries: [],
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

function normalizeSnapshot(raw: unknown): TreckerDatabaseSnapshot {
  if (!isPlainObject(raw)) {
    throw new Error('Ошибка чтения базы данных: ожидался JSON-объект.');
  }

  const fallback = createEmptySnapshot();

  return {
    version:
      typeof raw.version === 'number' && Number.isFinite(raw.version) && raw.version >= 1
        ? raw.version
        : fallback.version,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt.trim().length > 0
        ? raw.updatedAt
        : fallback.updatedAt,
    workouts: Array.isArray(raw.workouts)
      ? (raw.workouts as TreckerDatabaseSnapshot['workouts'])
      : fallback.workouts,
    customExercises: Array.isArray(raw.customExercises)
      ? (raw.customExercises as TreckerDatabaseSnapshot['customExercises'])
      : fallback.customExercises,
    templates: Array.isArray(raw.templates)
      ? (raw.templates as TreckerDatabaseSnapshot['templates'])
      : fallback.templates,
    sleepEntries: Array.isArray(raw.sleepEntries)
      ? (raw.sleepEntries as TreckerDatabaseSnapshot['sleepEntries'])
      : fallback.sleepEntries,
  };
}

export class JsonStorageRepository {
  public readonly filePath: string;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    filePath: string = path.resolve(process.cwd(), 'data/runtime/trecker-db.json'),
  ) {
    this.filePath = path.resolve(filePath);
  }

  private runExclusive<T>(task: () => Promise<T>): Promise<T> {
    const operation = this.queue.then(task, task);
    this.queue = operation.catch(() => undefined);
    return operation;
  }

  private async ensureParentDir(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
  }

  private async readUnlocked(): Promise<TreckerDatabaseSnapshot> {
    await this.ensureParentDir();

    try {
      const content = await fs.readFile(this.filePath, 'utf-8');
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

  private async renameWithRetry(tmpPath: string): Promise<void> {
    const maxAttempts = 6;
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await fs.rename(tmpPath, this.filePath);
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

  private async writeUnlocked(snapshot: TreckerDatabaseSnapshot): Promise<void> {
    await this.ensureParentDir();

    const suffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}`;
    const tmpPath = `${this.filePath}.${suffix}.tmp`;
    const serialized = `${JSON.stringify(snapshot, null, 2)}\n`;

    try {
      await fs.writeFile(tmpPath, serialized, 'utf-8');
      await this.renameWithRetry(tmpPath);
    } catch (error) {
      await fs.unlink(tmpPath).catch(() => undefined);
      throw error;
    }
  }

  public read(): Promise<TreckerDatabaseSnapshot> {
    return this.runExclusive(() => this.readUnlocked());
  }

  public write(snapshot: TreckerDatabaseSnapshot): Promise<void> {
    return this.runExclusive(() => this.writeUnlocked(snapshot));
  }

  public update<T>(
    mutator: (
      current: TreckerDatabaseSnapshot,
    ) =>
      | { next: TreckerDatabaseSnapshot; result: T }
      | Promise<{ next: TreckerDatabaseSnapshot; result: T }>,
  ): Promise<T> {
    return this.runExclusive(async () => {
      const current = await this.readUnlocked();
      const { next, result } = await mutator(current);
      await this.writeUnlocked(next);
      return result;
    });
  }
}
