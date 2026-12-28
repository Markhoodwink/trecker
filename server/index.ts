import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import cors from 'cors';
import express, {
  type ErrorRequestHandler,
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import {
  SYNC_CODE_HEADER,
  type DailyCheckIn,
  type HealthResponse,
  type ProfileCheckResponse,
  type SyncPushResponse,
  type TreckerDatabaseSnapshot,
} from '../shared/types.js';
import {
  JsonStorageRepository,
  normalizeAndValidateSyncCode,
} from './storage.js';
import {
  isValidSnapshot,
  mergeDatabaseWithPayload,
  sanitizeDailyCheckIn,
  sanitizeFavorites,
  sanitizeWorkout,
  validateSyncPayload,
} from './sync.js';

export interface CreateAppOptions {
  dbFilePath?: string;
  apiKey?: string;
  distDir?: string;
  version?: string;
}

export interface CreateAppResult {
  app: Express;
  repo: JsonStorageRepository;
}

function readPackageVersion(): string {
  try {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    const raw = fs.readFileSync(pkgPath, 'utf-8');
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'version' in parsed &&
      typeof parsed.version === 'string' &&
      parsed.version.trim().length > 0
    ) {
      return parsed.version;
    }
  } catch {
    // Используем значение по умолчанию
  }
  return '1.6.1';
}

function safeEquals(left: string, right: string): boolean {
  const bufLeft = Buffer.from(left, 'utf-8');
  const bufRight = Buffer.from(right, 'utf-8');
  if (bufLeft.length !== bufRight.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufLeft, bufRight);
}

function extractRequestApiKey(req: Request): string | null {
  const headerKey = req.header('x-api-key');
  if (headerKey && headerKey.trim().length > 0) {
    return headerKey.trim();
  }

  const authHeader = req.header('authorization');
  if (authHeader) {
    const match = /^bearer\s+(.+)$/i.exec(authHeader.trim());
    if (match?.[1]) {
      return match[1].trim();
    }
  }

  return null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveRequestSyncCode(
  req: Request,
  allowQuery = false,
): { ok: true; syncCode?: string } | { ok: false; error: string } {
  const headerValue = req.header(SYNC_CODE_HEADER);
  let raw: string | undefined;

  if (typeof headerValue === 'string' && headerValue.trim().length > 0) {
    raw = headerValue;
  } else if (allowQuery && typeof req.query.syncCode === 'string') {
    const queryVal = req.query.syncCode;
    if (queryVal.trim().length > 0) {
      raw = queryVal;
    }
  }

  if (raw === undefined) {
    return { ok: true, syncCode: undefined };
  }

  const normalized = normalizeAndValidateSyncCode(raw);
  if (!normalized) {
    return {
      ok: false,
      error: 'Некорректный код синхронизации. Используй формат TRK-XXXX-XXXX.',
    };
  }

  return { ok: true, syncCode: normalized };
}

function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res, next).catch(next);
  };
}

export function createApp(options: CreateAppOptions = {}): CreateAppResult {
  const app = express();
  const repo = new JsonStorageRepository(options.dbFilePath);
  const version = options.version ?? readPackageVersion();
  const expectedKey = (options.apiKey ?? process.env.TRECKER_API_KEY ?? '').trim();
  const distDir = options.distDir ?? path.resolve(process.cwd(), 'dist');

  app.use(
    cors({
      origin: true,
      allowedHeaders: ['Content-Type', 'X-API-Key', 'Authorization', SYNC_CODE_HEADER],
    }),
  );
  app.use(express.json({ limit: '10mb' }));

  const bodyParseErrorHandler: ErrorRequestHandler = (err, _req, res, next) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ ok: false, error: 'Некорректный формат JSON' });
      return;
    }
    if (
      typeof err === 'object' &&
      err !== null &&
      'type' in err &&
      err.type === 'entity.too.large'
    ) {
      res.status(413).json({
        ok: false,
        error: 'Размер запроса превышает допустимый лимит',
      });
      return;
    }
    next(err);
  };
  app.use(bodyParseErrorHandler);

  app.get('/api/health', (_req, res) => {
    const body: HealthResponse = {
      ok: true,
      version,
      now: new Date().toISOString(),
    };
    res.json(body);
  });

  app.use('/api', (req, res, next) => {
    if (expectedKey.length === 0) {
      next();
      return;
    }
    const providedKey = extractRequestApiKey(req);
    if (!providedKey || !safeEquals(providedKey, expectedKey)) {
      res.status(401).json({ ok: false, error: 'Неверный ключ доступа API' });
      return;
    }
    next();
  });

  app.get(
    '/api/profile/check',
    asyncHandler(async (req, res) => {
      const codeRes = resolveRequestSyncCode(req, true);
      if (!codeRes.ok) {
        res.status(400).json({ ok: false, error: codeRes.error });
        return;
      }
      if (!codeRes.syncCode) {
        res.status(400).json({
          ok: false,
          error: 'Не передан код синхронизации в заголовке X-Sync-Code.',
        });
        return;
      }
      const status = await repo.checkProfile(codeRes.syncCode);
      const body: ProfileCheckResponse = {
        ok: true,
        exists: status.exists,
        workoutsCount: status.workoutsCount,
      };
      res.json(body);
    }),
  );

  app.get(
    '/api/sync/bootstrap',
    asyncHandler(async (req, res) => {
      const codeRes = resolveRequestSyncCode(req, false);
      if (!codeRes.ok) {
        res.status(400).json({ ok: false, error: codeRes.error });
        return;
      }
      const snapshot = await repo.read(codeRes.syncCode);
      res.json(snapshot);
    }),
  );

  app.post(
    '/api/sync/push',
    asyncHandler(async (req, res) => {
      const codeRes = resolveRequestSyncCode(req, false);
      if (!codeRes.ok) {
        res.status(400).json({ ok: false, error: codeRes.error });
        return;
      }

      const validation = validateSyncPayload(req.body);
      if (!validation.ok) {
        res.status(400).json({ ok: false, error: validation.error });
        return;
      }

      const response = await repo.update<SyncPushResponse>((current) => {
        const { next, applied } = mergeDatabaseWithPayload(current, validation.payload);
        return {
          next,
          result: {
            ok: true,
            applied,
            snapshot: next,
          },
        };
      }, codeRes.syncCode);

      res.json(response);
    }),
  );

  app.get(
    '/api/export',
    asyncHandler(async (req, res) => {
      const codeRes = resolveRequestSyncCode(req, true);
      if (!codeRes.ok) {
        res.status(400).json({ ok: false, error: codeRes.error });
        return;
      }
      const snapshot = await repo.read(codeRes.syncCode);
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="trecker-backup.json"',
      );
      res.json(snapshot);
    }),
  );

  app.post(
    '/api/import',
    asyncHandler(async (req, res) => {
      const codeRes = resolveRequestSyncCode(req, false);
      if (!codeRes.ok) {
        res.status(400).json({ ok: false, error: codeRes.error });
        return;
      }

      const body: unknown = req.body;
      let mode: 'merge' | 'replace' = 'merge';
      let candidate: unknown = body;

      if (isPlainObject(body) && 'snapshot' in body) {
        if (body.mode !== undefined) {
          if (body.mode !== 'merge' && body.mode !== 'replace') {
            res.status(400).json({
              ok: false,
              error: 'Недопустимый режим импорта. Укажите merge или replace.',
            });
            return;
          }
          mode = body.mode;
        }
        candidate = body.snapshot;
      }

      if (!isValidSnapshot(candidate)) {
        res.status(400).json({
          ok: false,
          error: 'Некорректный формат резервной копии.',
        });
        return;
      }

      const sanitizedFavorites =
        candidate.favorites !== undefined
          ? (sanitizeFavorites(candidate.favorites) ?? undefined)
          : undefined;
      const sanitizedDailyCheckIns: DailyCheckIn[] = (candidate.dailyCheckIns ?? [])
        .map((item) => sanitizeDailyCheckIn(item))
        .filter((item): item is DailyCheckIn => item !== null);

      const normalizedIncoming: TreckerDatabaseSnapshot = {
        version: candidate.version,
        updatedAt: candidate.updatedAt,
        workouts: candidate.workouts.map(sanitizeWorkout),
        customExercises: candidate.customExercises,
        templates: candidate.templates,
        sleepEntries: candidate.sleepEntries ?? [],
        dailyCheckIns: sanitizedDailyCheckIns,
        ...(sanitizedFavorites ? { favorites: sanitizedFavorites } : {}),
        ...(candidate.focusGoal ? { focusGoal: candidate.focusGoal } : {}),
      };

      const saved = await repo.update<TreckerDatabaseSnapshot>((current) => {
        if (mode === 'replace') {
          return {
            next: normalizedIncoming,
            result: normalizedIncoming,
          };
        }

        const { next } = mergeDatabaseWithPayload(current, {
          workouts: normalizedIncoming.workouts,
          customExercises: normalizedIncoming.customExercises,
          templates: normalizedIncoming.templates,
          sleepEntries: normalizedIncoming.sleepEntries,
          dailyCheckIns: normalizedIncoming.dailyCheckIns,
          ...(normalizedIncoming.favorites
            ? { favorites: normalizedIncoming.favorites }
            : {}),
          ...(normalizedIncoming.focusGoal
            ? { focusGoal: normalizedIncoming.focusGoal }
            : {}),
        });
        return {
          next,
          result: next,
        };
      }, codeRes.syncCode);

      res.json({ ok: true, snapshot: saved });
    }),
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'Метод API не найден' });
  });

  const indexHtmlPath = path.join(distDir, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  const fallbackErrorHandler: ErrorRequestHandler = (_err, _req, res, _next) => {
    res.status(500).json({ ok: false, error: 'Внутренняя ошибка сервера' });
  };
  app.use(fallbackErrorHandler);

  return { app, repo };
}

export interface ShouldStartServerOptions {
  env?: NodeJS.ProcessEnv;
  argv?: string[];
  moduleUrl?: string;
}

function filePathMatchesModuleUrl(candidatePath: string, moduleUrl: string): boolean {
  try {
    const resolvedPath = path.resolve(candidatePath);
    if (pathToFileURL(resolvedPath).href === moduleUrl) {
      return true;
    }
    const realPath = fs.realpathSync(resolvedPath);
    return pathToFileURL(realPath).href === moduleUrl;
  } catch {
    return false;
  }
}

export function shouldStartServer(options: ShouldStartServerOptions = {}): boolean {
  const env = options.env ?? process.env;
  if (env.VITEST === 'true' || env.NODE_ENV === 'test') {
    return false;
  }

  const argv = options.argv ?? process.argv;
  const moduleUrl = options.moduleUrl ?? import.meta.url;

  const entry = argv[1];
  if (entry && filePathMatchesModuleUrl(entry, moduleUrl)) {
    return true;
  }

  const pmExecPath = env.pm_exec_path?.trim();
  if (pmExecPath && filePathMatchesModuleUrl(pmExecPath, moduleUrl)) {
    return true;
  }

  return false;
}

if (shouldStartServer()) {
  const port = Number(process.env.PORT) || 3010;
  const { app } = createApp();
  app.listen(port, () => {
    console.log(`[trecker-api] Сервер запущен на http://localhost:${port}`);
  });
}
