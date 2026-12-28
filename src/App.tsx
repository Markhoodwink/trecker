import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Database,
  Dumbbell,
  Flame,
  History,
  WifiOff,
} from 'lucide-react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  ALL_MUSCLE_GROUPS,
  SYNC_CODE_HEADER,
  type ActiveWorkoutDraft,
  type CustomExercise,
  type DailyCheckIn,
  type FavoriteExercisesState,
  type SyncRuntimeState,
  type SyncSettings,
  type TrainingFocusGoal,
  type TreckerDatabaseSnapshot,
  type WorkoutExerciseLog,
  type WorkoutFeedback,
  type WorkoutSession,
  type WorkoutTemplate,
} from '../shared/types';
import { getAllExercises } from './data/exercises';
import {
  computeSmartOverview,
  getLastExercisePerformance,
  getWeeklyOverviewMetrics,
} from './lib/analytics';
import { generateId, getTodayDateKey } from './lib/format';
import {
  analyzePeriodization,
  applyFeelingsToMuscleStates,
} from './lib/periodization';
import {
  buildEffectiveApiUrl,
  checkRemoteProfile,
  countPendingMutations,
  createFreshProfile,
  enqueueFavorites,
  enqueueFocusGoal,
  enqueueMutation,
  isValidSyncCode,
  loadActiveDraft,
  loadLastSyncedAt,
  loadLocalSnapshot,
  loadPendingMutations,
  loadSyncCode,
  loadSyncSettings,
  mergeSnapshots,
  resolveDefaultApiBaseUrl,
  saveActiveDraft,
  saveLocalSnapshot,
  saveSyncSettings,
  switchSyncCode,
  syncWithServer,
} from './lib/syncClient';
import { OverviewView } from './components/OverviewView';
import { WorkoutView } from './components/WorkoutView';
import { HistoryView, type HistorySubTab } from './components/HistoryView';
import { LibraryView } from './components/LibraryView';
import { WorkoutFeedbackModal } from './components/WorkoutFeedbackModal';
import { DailyCheckInModal } from './components/DailyCheckInModal';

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
  const [historySubTab, setHistorySubTab] = useState<HistorySubTab>('calendar');
  const [feedbackModalWorkoutId, setFeedbackModalWorkoutId] = useState<string | null>(null);
  const [dailyCheckInDate, setDailyCheckInDate] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<TreckerDatabaseSnapshot>(() =>
    loadLocalSnapshot(),
  );
  const [activeDraft, setActiveDraftState] = useState<ActiveWorkoutDraft | null>(
    () => loadActiveDraft(),
  );
  const [syncSettings, setSyncSettingsState] = useState<SyncSettings>(() =>
    loadSyncSettings(),
  );
  const [syncCode, setSyncCode] = useState<string>(() => loadSyncCode());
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
  const syncCodeRef = useRef(syncCode);
  syncCodeRef.current = syncCode;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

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

  const visibleDailyCheckIns = useMemo(
    () => (snapshot.dailyCheckIns ?? []).filter((c) => !c.deletedAt),
    [snapshot.dailyCheckIns],
  );

  const favoriteExerciseIds = useMemo(
    () => snapshot.favorites?.ids ?? [],
    [snapshot.favorites],
  );

  const overview = useMemo(() => {
    const baseOverview = computeSmartOverview(visibleWorkouts, allExercises);
    const adjustedMuscles = applyFeelingsToMuscleStates(
      baseOverview.muscles,
      visibleWorkouts,
      visibleDailyCheckIns,
    );
    const sortedMuscles = ALL_MUSCLE_GROUPS.map((m) => adjustedMuscles[m]).sort(
      (a, b) => {
        if (b.fatigueScore !== a.fatigueScore) {
          return b.fatigueScore - a.fatigueScore;
        }
        const aDays = a.daysSinceLastTrained ?? Number.POSITIVE_INFINITY;
        const bDays = b.daysSinceLastTrained ?? Number.POSITIVE_INFINITY;
        return bDays !== aDays
          ? bDays - aDays
          : a.labelRu.localeCompare(b.labelRu, 'ru');
      },
    );
    return {
      ...baseOverview,
      muscles: adjustedMuscles,
      sortedMuscles,
    };
  }, [visibleWorkouts, allExercises, visibleDailyCheckIns]);

  const periodization = useMemo(
    () =>
      analyzePeriodization(
        visibleWorkouts,
        allExercises,
        visibleDailyCheckIns,
      ),
    [visibleWorkouts, allExercises, visibleDailyCheckIns],
  );

  const feedbackTargetWorkout = useMemo(
    () =>
      feedbackModalWorkoutId
        ? (visibleWorkouts.find((w) => w.id === feedbackModalWorkoutId) ?? null)
        : null,
    [feedbackModalWorkoutId, visibleWorkouts],
  );

  const activeCheckInForModal = useMemo(
    () =>
      dailyCheckInDate
        ? (visibleDailyCheckIns.find((c) => c.date === dailyCheckInDate) ?? null)
        : null,
    [dailyCheckInDate, visibleDailyCheckIns],
  );

  const weeklyMetrics = useMemo(
    () =>
      getWeeklyOverviewMetrics(
        visibleWorkouts,
        new Date(),
        allExercises,
      ),
    [visibleWorkouts, allExercises],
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
      const result = await syncWithServer({
        settings: settingsToUse,
        syncCode: syncCodeRef.current,
      });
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

  // Нативная кнопка «Назад» на Android (закрывает модалку -> возврат на Обзор -> выход)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    let disposed = false;
    let removeListener: (() => Promise<void>) | null = null;

    void CapacitorApp.addListener('backButton', () => {
      const openDialog = document.querySelector('[role="dialog"]');
      if (openDialog) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        return;
      }
      if (activeTabRef.current !== 'overview') {
        setActiveTab('overview');
        return;
      }
      void CapacitorApp.exitApp();
    }).then((handle) => {
      if (disposed) {
        void handle.remove();
      } else {
        removeListener = () => handle.remove();
      }
    });

    return () => {
      disposed = true;
      if (removeListener) {
        void removeListener();
      }
    };
  }, []);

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
        | 'dailyCheckIns',
    >(
      entityType: K,
      entity: NonNullable<TreckerDatabaseSnapshot[K]>[number],
    ) => {
      setSnapshot((prev) => {
        const list = ((prev[entityType] ?? []) as Array<{ id: string }>);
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
      setFeedbackModalWorkoutId(session.id);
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

  const handleSaveWorkoutFeedback = useCallback(
    (workoutId: string, feedback: WorkoutFeedback) => {
      const target = snapshot.workouts.find((w) => w.id === workoutId);
      if (target) {
        upsertSnapshotEntity('workouts', {
          ...target,
          feedback,
          updatedAt: new Date().toISOString(),
        });
      }
      setFeedbackModalWorkoutId(null);
    },
    [snapshot.workouts, upsertSnapshotEntity],
  );

  const handleSaveDailyCheckIn = useCallback(
    (checkIn: DailyCheckIn) => {
      upsertSnapshotEntity('dailyCheckIns', {
        ...checkIn,
        updatedAt: checkIn.updatedAt || new Date().toISOString(),
      });
      setDailyCheckInDate(null);
    },
    [upsertSnapshotEntity],
  );

  const handleDeleteDailyCheckIn = useCallback(
    (id: string) => {
      const target = (snapshot.dailyCheckIns ?? []).find((c) => c.id === id);
      if (!target) {
        setDailyCheckInDate(null);
        return;
      }
      const nowIso = new Date().toISOString();
      upsertSnapshotEntity('dailyCheckIns', {
        ...target,
        updatedAt: nowIso,
        deletedAt: nowIso,
      });
      setDailyCheckInDate(null);
    },
    [snapshot.dailyCheckIns, upsertSnapshotEntity],
  );

  const handleToggleFavorite = useCallback(
    (exerciseId: string) => {
      const nowIso = new Date().toISOString();
      let updatedFavorites: FavoriteExercisesState | null = null;
      setSnapshot((prev) => {
        const currentIds = prev.favorites?.ids ?? [];
        const nextIds = currentIds.includes(exerciseId)
          ? currentIds.filter((id) => id !== exerciseId)
          : [...currentIds, exerciseId];
        updatedFavorites = { ids: nextIds, updatedAt: nowIso };
        const nextSnapshot: TreckerDatabaseSnapshot = {
          ...prev,
          updatedAt: nowIso,
          favorites: updatedFavorites,
        };
        saveLocalSnapshot(nextSnapshot);
        return nextSnapshot;
      });
      if (updatedFavorites) {
        const pending = enqueueFavorites(updatedFavorites);
        setSyncState((prev) => ({
          ...prev,
          pendingCount: countPendingMutations(pending),
        }));
        scheduleSync();
      }
    },
    [scheduleSync],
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

  const handleUpdateFocusGoal = useCallback(
    (goal: TrainingFocusGoal) => {
      setSnapshot((prev) => {
        const nextSnapshot: TreckerDatabaseSnapshot = {
          ...prev,
          updatedAt: goal.updatedAt,
          focusGoal: goal,
        };
        saveLocalSnapshot(nextSnapshot);
        return nextSnapshot;
      });
      const pending = enqueueFocusGoal(goal);
      setSyncState((prev) => ({
        ...prev,
        pendingCount: countPendingMutations(pending),
      }));
      scheduleSync();
    },
    [scheduleSync],
  );

  const handleCheckRemoteProfile = useCallback((code: string) => {
    return checkRemoteProfile(code, { settings: settingsRef.current });
  }, []);

  const handleSwitchSyncCode = useCallback(
    async (code: string, mode: 'replace' | 'merge') => {
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      syncInFlightRef.current = true;
      setSyncState((prev) => ({ ...prev, status: 'syncing', lastError: null }));

      try {
        const result = await switchSyncCode(code, mode, {
          settings: settingsRef.current,
        });
        setSyncCode(result.syncCode);
        syncCodeRef.current = result.syncCode;
        setSnapshot(result.snapshot);
        if (mode === 'replace') {
          setActiveDraftState(null);
        }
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
        return { ok: result.ok, error: result.error };
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [],
  );

  const handleCreateFreshProfile = useCallback(() => {
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    const fresh = createFreshProfile();
    setSyncCode(fresh.syncCode);
    syncCodeRef.current = fresh.syncCode;
    setSnapshot(fresh.snapshot);
    setActiveDraftState(null);
    setSyncState((prev) => ({
      ...prev,
      status: 'idle',
      pendingCount: 0,
      lastSyncedAt: null,
      lastError: null,
    }));
  }, []);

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
              dailyCheckIns: incoming.dailyCheckIns ?? [],
              ...(incoming.favorites ? { favorites: incoming.favorites } : {}),
              ...(incoming.focusGoal ? { focusGoal: incoming.focusGoal } : {}),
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
      for (const c of incoming.dailyCheckIns ?? []) {
        latestPending = enqueueMutation('dailyCheckIns', c);
      }
      if (incoming.favorites) {
        latestPending = enqueueFavorites(incoming.favorites);
      }
      if (incoming.focusGoal) {
        latestPending = enqueueFocusGoal(incoming.focusGoal);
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
        if (isValidSyncCode(syncCodeRef.current)) {
          headers[SYNC_CODE_HEADER] = syncCodeRef.current;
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

  const overallReadinessPct = useMemo(() => {
    const list = overview.sortedMuscles;
    if (list.length === 0) return 100;
    const sum = list.reduce((acc, m) => acc + (100 - m.fatigueScore), 0);
    return Math.max(0, Math.min(100, Math.round(sum / list.length)));
  }, [overview.sortedMuscles]);

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex flex-col overflow-x-clip">
      <header className="sticky top-0 z-30 bg-[#0E0E12]/[0.96] border-b border-[#1A1A21] safe-top">
        <div className="mx-auto flex min-h-[54px] max-w-lg items-center justify-between gap-2 px-3.5 py-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-red-400/30 bg-[#DC2626]"
              aria-hidden="true"
            >
              <span className="flex items-center gap-[2px]">
                <span className="h-2.5 w-[2.5px] rounded-full bg-[#F4F4F5]" />
                <span className="h-[3px] w-2 rounded-full bg-[#F4F4F5]" />
                <span className="h-2.5 w-[2.5px] rounded-full bg-[#F4F4F5]" />
              </span>
            </span>
            <h1 className="text-[20px] font-bold tracking-tight text-[#F4F4F5] truncate leading-none">
              {activeTab === 'overview' ? 'Трекер' : currentTabTitle}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeTab === 'overview' && (
              <>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#26262F] bg-[#18181E] px-2.5 py-1 text-[11px] font-medium text-[#E4E4E7] tabular-nums whitespace-nowrap">
                  {weeklyMetrics.streakWeeks > 0 ? (
                    <>
                      <Flame size={12} strokeWidth={2} className="text-[#EF4444] shrink-0" aria-hidden="true" />
                      {weeklyMetrics.streakWeeks} нед. подряд
                    </>
                  ) : (
                    `${weeklyMetrics.workoutsCount} трен. / 7 дн.`
                  )}
                </span>
                <span className="inline-flex items-center rounded-full border border-[#26262F] bg-[#18181E] px-2.5 py-1 text-[11px] font-medium text-[#E4E4E7] tabular-nums whitespace-nowrap">
                  Готовность {overallReadinessPct}%
                </span>
              </>
            )}

            {activeTab === 'workout' && weeklyMetrics.workoutsCount > 0 && (
              <span className="inline-flex items-center rounded-full border border-[#26262F] bg-[#18181E] px-2.5 py-1 text-[11px] font-medium text-[#E4E4E7] tabular-nums whitespace-nowrap">
                {weeklyMetrics.workoutsCount}/{weeklyMetrics.weeklyTarget} за 7 дн.
              </span>
            )}

            {syncState.status === 'offline' ? (
              <span
                className="inline-flex items-center gap-1 rounded-full border border-[#26262F] bg-[#18181E] px-2 py-1 text-[11px] text-[#A1A1AA] whitespace-nowrap"
                title="Офлайн"
              >
                <WifiOff size={12} strokeWidth={1.75} aria-hidden="true" />
                {activeTab !== 'overview' && 'Офлайн'}
              </span>
            ) : syncState.pendingCount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#26262F] bg-[#18181E] px-2 py-1 text-[11px] text-[#A1A1AA] tabular-nums whitespace-nowrap">
                Очередь: {syncState.pendingCount}
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-lg flex-1 px-3 pt-3.5 pb-24">
        {activeTab === 'overview' && (
          <OverviewView
            overview={overview}
            weeklyMetrics={weeklyMetrics}
            templates={visibleTemplates}
            allExercises={allExercises}
            workouts={visibleWorkouts}
            dailyCheckIns={visibleDailyCheckIns}
            periodization={periodization}
            focusGoal={snapshot.focusGoal}
            hasActiveDraft={activeDraft !== null}
            onStartFromTemplate={handleStartFromTemplate}
            onStartEmptyWorkout={handleStartEmptyWorkout}
            onResumeWorkout={() => setActiveTab('workout')}
            onOpenWorkouts={() => setActiveTab('workout')}
            onOpenDailyCheckIn={(dateKey) =>
              setDailyCheckInDate(dateKey ?? getTodayDateKey())
            }
            onOpenPeriodization={() => {
              setHistorySubTab('analysis');
              setActiveTab('history');
            }}
            onUpdateFocusGoal={handleUpdateFocusGoal}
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
            focusGoal={snapshot.focusGoal}
            muscles={overview.muscles}
            favoriteExerciseIds={favoriteExerciseIds}
            onToggleFavorite={handleToggleFavorite}
            onOpenFeedbackForWorkout={(id) => setFeedbackModalWorkoutId(id)}
            onCreateCustomExercise={() => setActiveTab('library')}
            onOpenOverview={() => setActiveTab('overview')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            workouts={visibleWorkouts}
            allExercises={allExercises}
            dailyCheckIns={visibleDailyCheckIns}
            periodization={periodization}
            activeSubTab={historySubTab}
            onChangeSubTab={setHistorySubTab}
            onUpdateWorkout={handleUpdateWorkout}
            onDeleteWorkout={handleDeleteWorkout}
            onOpenFeedbackModal={(id) => setFeedbackModalWorkoutId(id)}
            onOpenCheckInModal={(dateKey) => setDailyCheckInDate(dateKey)}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            allExercises={allExercises}
            customExercises={visibleCustomExercises}
            templates={visibleTemplates}
            workouts={visibleWorkouts}
            favoriteExerciseIds={favoriteExerciseIds}
            onToggleFavorite={handleToggleFavorite}
            syncCode={syncCode}
            syncSettings={syncSettings}
            syncState={syncState}
            resolvedApiBaseUrl={resolvedApiBaseUrl}
            onSaveCustomExercise={handleSaveCustomExercise}
            onDeleteCustomExercise={handleDeleteCustomExercise}
            onSaveTemplate={handleSaveTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onStartFromTemplate={handleStartFromTemplate}
            onChangeSyncSettings={handleChangeSyncSettings}
            onCheckRemoteProfile={handleCheckRemoteProfile}
            onSwitchSyncCode={handleSwitchSyncCode}
            onCreateFreshProfile={handleCreateFreshProfile}
            onSyncNow={() => void performSync()}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      <WorkoutFeedbackModal
        isOpen={feedbackTargetWorkout !== null}
        workoutTitle={feedbackTargetWorkout?.title ?? 'Тренировка'}
        initialFeedback={feedbackTargetWorkout?.feedback}
        onSave={(feedback) => {
          if (feedbackTargetWorkout) {
            handleSaveWorkoutFeedback(feedbackTargetWorkout.id, feedback);
          } else {
            setFeedbackModalWorkoutId(null);
          }
        }}
        onSkip={() => setFeedbackModalWorkoutId(null)}
        onClose={() => setFeedbackModalWorkoutId(null)}
      />

      <DailyCheckInModal
        isOpen={dailyCheckInDate !== null}
        dateKey={dailyCheckInDate ?? getTodayDateKey()}
        existingCheckIn={activeCheckInForModal}
        onSave={handleSaveDailyCheckIn}
        onDelete={handleDeleteDailyCheckIn}
        onClose={() => setDailyCheckInDate(null)}
      />

      <nav
        aria-label="Основная навигация"
        className="fixed bottom-0 inset-x-0 z-30 bg-[#0E0E12]/[0.96] border-t border-[#202028] safe-bottom"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-1">
          {TAB_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            const showDraftDot = id === 'workout' && activeDraft !== null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-[#EF4444]'
                    : 'text-[#71717A] hover:text-[#A1A1AA]'
                }`}
              >
                {isActive && (
                  <span
                    className="nav-tab-active-glow pointer-events-none absolute inset-x-1 inset-y-0.5 rounded-2xl"
                    aria-hidden="true"
                  />
                )}
                <span className="relative flex h-7 w-12 items-center justify-center rounded-xl">
                  <Icon
                    size={20}
                    strokeWidth={isActive ? 2.1 : 1.7}
                  />
                  {showDraftDot && (
                    <span
                      className="absolute right-2 top-0.5 h-2 w-2 rounded-full bg-[#EF4444]"
                      aria-label="Активная тренировка"
                    />
                  )}
                </span>
                <span className="relative truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
