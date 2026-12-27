import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Database,
  Dumbbell,
  History,
  WifiOff,
} from 'lucide-react';
import type {
  ActiveWorkoutDraft,
  CustomExercise,
  SleepEntry,
  SyncRuntimeState,
  SyncSettings,
  TreckerDatabaseSnapshot,
  WorkoutExerciseLog,
  WorkoutSession,
  WorkoutTemplate,
} from '../shared/types';
import { getAllExercises } from './data/exercises';
import {
  computeSmartOverview,
  getLastExercisePerformance,
} from './lib/analytics';
import { generateId } from './lib/format';
import {
  buildEffectiveApiUrl,
  countPendingMutations,
  enqueueMutation,
  loadActiveDraft,
  loadLastSyncedAt,
  loadLocalSnapshot,
  loadPendingMutations,
  loadSyncSettings,
  mergeSnapshots,
  resolveDefaultApiBaseUrl,
  saveActiveDraft,
  saveLocalSnapshot,
  saveSyncSettings,
  syncWithServer,
} from './lib/syncClient';
import { OverviewView } from './components/OverviewView';
import { WorkoutView } from './components/WorkoutView';
import { HistoryView } from './components/HistoryView';
import { LibraryView } from './components/LibraryView';

type AppTab = 'overview' | 'workout' | 'history' | 'library';

const TAB_ITEMS: Array<{
  id: AppTab;
  label: string;
  Icon: typeof Activity;
}> = [
  { id: 'overview', label: 'Обзор', Icon: Activity },
  { id: 'workout', label: 'Тренировка', Icon: Dumbbell },
  { id: 'history', label: 'История', Icon: History },
  { id: 'library', label: 'База', Icon: Database },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [snapshot, setSnapshot] = useState<TreckerDatabaseSnapshot>(() =>
    loadLocalSnapshot(),
  );
  const [activeDraft, setActiveDraftState] = useState<ActiveWorkoutDraft | null>(
    () => loadActiveDraft(),
  );
  const [syncSettings, setSyncSettingsState] = useState<SyncSettings>(() =>
    loadSyncSettings(),
  );
  const [syncState, setSyncState] = useState<SyncRuntimeState>(() => ({
    status:
      typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'offline'
        : 'idle',
    pendingCount: countPendingMutations(loadPendingMutations()),
    lastSyncedAt: loadLastSyncedAt(),
    lastError: null,
  }));

  const pushTimerRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);
  const settingsRef = useRef(syncSettings);
  settingsRef.current = syncSettings;

  const resolvedApiBaseUrl = useMemo(() => resolveDefaultApiBaseUrl(), []);

  const allExercises = useMemo(
    () => getAllExercises(snapshot.customExercises),
    [snapshot.customExercises],
  );

  const visibleWorkouts = useMemo(
    () => snapshot.workouts.filter((w) => !w.deletedAt),
    [snapshot.workouts],
  );

  const visibleTemplates = useMemo(
    () => snapshot.templates.filter((t) => !t.deletedAt),
    [snapshot.templates],
  );

  const visibleCustomExercises = useMemo(
    () => snapshot.customExercises.filter((e) => !e.deletedAt),
    [snapshot.customExercises],
  );

  const visibleSleepEntries = useMemo(
    () => snapshot.sleepEntries.filter((e) => !e.deletedAt),
    [snapshot.sleepEntries],
  );

  const overview = useMemo(
    () =>
      computeSmartOverview(
        visibleWorkouts,
        allExercises,
        visibleSleepEntries,
      ),
    [visibleWorkouts, allExercises, visibleSleepEntries],
  );

  const performSync = useCallback(async (overrideSettings?: SyncSettings) => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    const settingsToUse = overrideSettings ?? settingsRef.current;

    setSyncState((prev) => ({
      ...prev,
      status: 'syncing',
      lastError: null,
    }));

    try {
      const result = await syncWithServer({ settings: settingsToUse });
      setSnapshot(result.snapshot);
      setSyncState({
        status: result.offline
          ? 'offline'
          : result.ok
            ? 'synced'
            : 'error',
        pendingCount: result.pendingCount,
        lastSyncedAt: result.lastSyncedAt,
        lastError: result.error,
      });
    } finally {
      syncInFlightRef.current = false;
    }
  }, []);

  const scheduleSync = useCallback(() => {
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
    }
    pushTimerRef.current = window.setTimeout(() => {
      pushTimerRef.current = null;
      void performSync();
    }, 900);
  }, [performSync]);

  useEffect(() => {
    void performSync();

    const handleOnline = () => {
      void performSync();
    };
    const handleOffline = () => {
      setSyncState((prev) => ({
        ...prev,
        status: 'offline',
      }));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
    };
  }, [performSync]);

  const handleChangeDraft = useCallback((draft: ActiveWorkoutDraft | null) => {
    setActiveDraftState(draft);
    saveActiveDraft(draft);
  }, []);

  const handleStartEmptyWorkout = useCallback(() => {
    const nowIso = new Date().toISOString();
    const draft: ActiveWorkoutDraft = {
      id: generateId(),
      title: 'Тренировка',
      startedAt: nowIso,
      notes: '',
      exercises: [],
    };
    handleChangeDraft(draft);
    setActiveTab('workout');
  }, [handleChangeDraft]);

  const handleStartFromTemplate = useCallback(
    (template: WorkoutTemplate) => {
      const nowIso = new Date().toISOString();
      const exercises: WorkoutExerciseLog[] = [];

      for (const item of template.items) {
        const def = allExercises.find((ex) => ex.id === item.exerciseId);
        if (!def) continue;

        const hint = getLastExercisePerformance(
          visibleWorkouts,
          def.id,
          def.inputMode,
        );
        const setCount = Math.max(1, Math.min(10, item.targetSets || 3));
        const sets = Array.from({ length: setCount }, () => ({
          id: generateId(),
          weightKg: hint.prefillWeightKg,
          reps: hint.prefillReps,
          rir: item.targetRir ?? hint.prefillRir,
          isWarmup: false,
          completed: false,
        }));

        exercises.push({
          id: generateId(),
          exerciseId: def.id,
          sets,
        });
      }

      const draft: ActiveWorkoutDraft = {
        id: generateId(),
        title: template.name,
        templateId: template.id,
        startedAt: nowIso,
        notes: '',
        exercises,
      };
      handleChangeDraft(draft);
      setActiveTab('workout');
    },
    [allExercises, handleChangeDraft, visibleWorkouts],
  );

  const upsertSnapshotEntity = useCallback(
    <
      K extends
        | 'workouts'
        | 'customExercises'
        | 'templates'
        | 'sleepEntries',
    >(
      entityType: K,
      entity: TreckerDatabaseSnapshot[K][number],
    ) => {
      setSnapshot((prev) => {
        const list = prev[entityType] as Array<{ id: string }>;
        const idx = list.findIndex((item) => item.id === entity.id);
        const nextList = [...list];
        if (idx >= 0) {
          nextList[idx] = entity;
        } else {
          nextList.push(entity);
        }
        const nextSnapshot: TreckerDatabaseSnapshot = {
          ...prev,
          updatedAt: new Date().toISOString(),
          [entityType]: nextList,
        };
        saveLocalSnapshot(nextSnapshot);
        return nextSnapshot;
      });

      const pending = enqueueMutation(
        entityType,
        entity as never,
      );
      setSyncState((prev) => ({
        ...prev,
        pendingCount: countPendingMutations(pending),
      }));
      scheduleSync();
    },
    [scheduleSync],
  );

  const handleFinishWorkout = useCallback(
    (session: WorkoutSession) => {
      upsertSnapshotEntity('workouts', session);
    },
    [upsertSnapshotEntity],
  );

  const handleUpdateWorkout = useCallback(
    (session: WorkoutSession) => {
      upsertSnapshotEntity('workouts', {
        ...session,
        updatedAt: new Date().toISOString(),
      });
    },
    [upsertSnapshotEntity],
  );

  const handleDeleteWorkout = useCallback(
    (id: string) => {
      const target = snapshot.workouts.find((w) => w.id === id);
      if (!target) return;
      const nowIso = new Date().toISOString();
      upsertSnapshotEntity('workouts', {
        ...target,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
    },
    [snapshot.workouts, upsertSnapshotEntity],
  );

  const handleSaveSleepEntries = useCallback(
    (entries: SleepEntry[]) => {
      if (entries.length === 0) return;
      const nowIso = new Date().toISOString();
      setSnapshot((prev) => {
        const byId = new Map<string, SleepEntry>(
          prev.sleepEntries.map((item) => [item.id, item]),
        );
        for (const entry of entries) {
          byId.set(entry.id, {
            ...entry,
            updatedAt: entry.updatedAt || nowIso,
          });
        }
        const nextSnapshot: TreckerDatabaseSnapshot = {
          ...prev,
          updatedAt: nowIso,
          sleepEntries: Array.from(byId.values()),
        };
        saveLocalSnapshot(nextSnapshot);
        return nextSnapshot;
      });

      let latestPending = loadPendingMutations();
      for (const entry of entries) {
        latestPending = enqueueMutation('sleepEntries', {
          ...entry,
          updatedAt: entry.updatedAt || nowIso,
        });
      }
      setSyncState((prev) => ({
        ...prev,
        pendingCount: countPendingMutations(latestPending),
      }));
      scheduleSync();
    },
    [scheduleSync],
  );

  const handleDeleteSleepEntry = useCallback(
    (id: string) => {
      const target = snapshot.sleepEntries.find((e) => e.id === id);
      if (!target) return;
      const nowIso = new Date().toISOString();
      upsertSnapshotEntity('sleepEntries', {
        ...target,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
    },
    [snapshot.sleepEntries, upsertSnapshotEntity],
  );

  const handleSaveCustomExercise = useCallback(
    (exercise: CustomExercise) => {
      upsertSnapshotEntity('customExercises', {
        ...exercise,
        isCustom: true,
        updatedAt: new Date().toISOString(),
      });
    },
    [upsertSnapshotEntity],
  );

  const handleDeleteCustomExercise = useCallback(
    (id: string) => {
      const target = snapshot.customExercises.find((e) => e.id === id);
      if (!target) return;
      const nowIso = new Date().toISOString();
      upsertSnapshotEntity('customExercises', {
        ...target,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
    },
    [snapshot.customExercises, upsertSnapshotEntity],
  );

  const handleSaveTemplate = useCallback(
    (template: WorkoutTemplate) => {
      upsertSnapshotEntity('templates', {
        ...template,
        updatedAt: new Date().toISOString(),
      });
    },
    [upsertSnapshotEntity],
  );

  const handleDeleteTemplate = useCallback(
    (id: string) => {
      const target = snapshot.templates.find((t) => t.id === id);
      if (!target || target.isBuiltIn) return;
      const nowIso = new Date().toISOString();
      upsertSnapshotEntity('templates', {
        ...target,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
    },
    [snapshot.templates, upsertSnapshotEntity],
  );

  const handleChangeSyncSettings = useCallback(
    (settings: SyncSettings) => {
      setSyncSettingsState(settings);
      saveSyncSettings(settings);
      void performSync(settings);
    },
    [performSync],
  );

  const handleExportBackup = useCallback(() => {
    const json = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const datePart = new Date().toISOString().slice(0, 10);
    anchor.href = url;
    anchor.download = `trecker-backup-${datePart}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [snapshot]);

  const handleImportBackup = useCallback(
    (incoming: TreckerDatabaseSnapshot, mode: 'merge' | 'replace') => {
      const nowIso = new Date().toISOString();
      const nextSnapshot: TreckerDatabaseSnapshot =
        mode === 'replace'
          ? {
              version: incoming.version || 1,
              updatedAt: nowIso,
              workouts: incoming.workouts ?? [],
              customExercises: incoming.customExercises ?? [],
              templates:
                incoming.templates && incoming.templates.length > 0
                  ? incoming.templates
                  : snapshot.templates.filter((t) => t.isBuiltIn),
              sleepEntries: incoming.sleepEntries ?? [],
            }
          : mergeSnapshots(snapshot, incoming);

      setSnapshot(nextSnapshot);
      saveLocalSnapshot(nextSnapshot);

      let latestPending = loadPendingMutations();
      for (const w of incoming.workouts ?? []) {
        latestPending = enqueueMutation('workouts', w);
      }
      for (const e of incoming.customExercises ?? []) {
        latestPending = enqueueMutation('customExercises', e);
      }
      for (const t of incoming.templates ?? []) {
        latestPending = enqueueMutation('templates', t);
      }
      for (const s of incoming.sleepEntries ?? []) {
        latestPending = enqueueMutation('sleepEntries', s);
      }
      setSyncState((prev) => ({
        ...prev,
        pendingCount: countPendingMutations(latestPending),
      }));

      if (mode === 'replace') {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (settingsRef.current.apiKey.trim()) {
          headers['X-API-Key'] = settingsRef.current.apiKey.trim();
        }
        void fetch(buildEffectiveApiUrl(settingsRef.current, '/api/import'), {
          method: 'POST',
          headers,
          body: JSON.stringify({ mode: 'replace', snapshot: nextSnapshot }),
        }).catch(() => {
          // Офлайн — локальные данные сохранены
        });
      } else {
        scheduleSync();
      }
    },
    [scheduleSync, snapshot],
  );

  const currentTabTitle =
    TAB_ITEMS.find((t) => t.id === activeTab)?.label ?? 'Трекер';

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex flex-col overflow-x-hidden">
      <header className="sticky top-0 z-30 bg-[#111114] border-b border-[#24242A] safe-top">
        <div className="mx-auto flex h-12 max-w-lg items-center justify-between px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="h-2.5 w-2.5 rounded-sm bg-[#DC2626] shrink-0"
              aria-hidden="true"
            />
            <h1 className="text-[15px] font-semibold tracking-tight text-[#F4F4F5] truncate">
              {activeTab === 'overview' ? 'Трекер' : currentTabTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {syncState.status === 'offline' ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#24242A] bg-[#16161A] px-2 py-1 text-xs text-[#A1A1AA]">
                <WifiOff size={13} strokeWidth={1.75} aria-hidden="true" />
                Офлайн
              </span>
            ) : syncState.pendingCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#24242A] bg-[#16161A] px-2 py-1 text-xs text-[#A1A1AA] tabular-nums">
                В очереди: {syncState.pendingCount}
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-lg flex-1 px-3 pt-3 pb-24">
        {activeTab === 'overview' && (
          <OverviewView
            overview={overview}
            templates={visibleTemplates}
            sleepEntries={visibleSleepEntries}
            hasActiveDraft={activeDraft !== null}
            onStartFromTemplate={handleStartFromTemplate}
            onStartEmptyWorkout={handleStartEmptyWorkout}
            onResumeWorkout={() => setActiveTab('workout')}
            onSaveSleepEntries={handleSaveSleepEntries}
            onDeleteSleepEntry={handleDeleteSleepEntry}
          />
        )}

        {activeTab === 'workout' && (
          <WorkoutView
            activeDraft={activeDraft}
            onChangeDraft={handleChangeDraft}
            onFinishWorkout={handleFinishWorkout}
            onStartFromTemplate={handleStartFromTemplate}
            onStartEmptyWorkout={handleStartEmptyWorkout}
            allExercises={allExercises}
            templates={visibleTemplates}
            workouts={visibleWorkouts}
            onCreateCustomExercise={() => setActiveTab('library')}
            onOpenOverview={() => setActiveTab('overview')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            workouts={visibleWorkouts}
            allExercises={allExercises}
            onUpdateWorkout={handleUpdateWorkout}
            onDeleteWorkout={handleDeleteWorkout}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            allExercises={allExercises}
            customExercises={visibleCustomExercises}
            templates={visibleTemplates}
            syncSettings={syncSettings}
            syncState={syncState}
            resolvedApiBaseUrl={resolvedApiBaseUrl}
            onSaveCustomExercise={handleSaveCustomExercise}
            onDeleteCustomExercise={handleDeleteCustomExercise}
            onSaveTemplate={handleSaveTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onStartFromTemplate={handleStartFromTemplate}
            onChangeSyncSettings={handleChangeSyncSettings}
            onSyncNow={() => void performSync()}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      <nav
        aria-label="Основная навигация"
        className="fixed bottom-0 inset-x-0 z-30 bg-[#111114] border-t border-[#24242A] safe-bottom"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {TAB_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            const showDraftDot = id === 'workout' && activeDraft !== null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-[#F4F4F5]'
                    : 'text-[#71717A] hover:text-[#A1A1AA]'
                }`}
              >
                {isActive && (
                  <span
                    className="absolute top-0 inset-x-5 h-0.5 rounded-b-sm bg-[#DC2626]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative">
                  <Icon size={20} strokeWidth={isActive ? 2 : 1.6} />
                  {showDraftDot && (
                    <span
                      className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[#EF4444]"
                      aria-label="Активная тренировка"
                    />
                  )}
                </span>
                <span className="truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
