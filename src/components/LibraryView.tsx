import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Info, Pencil, Play, Plus, RefreshCw, Search, Star, Trash2, Upload, X } from 'lucide-react';
import {
  EXERCISE_INPUT_MODE_LABELS_RU,
  MUSCLE_LABELS_RU,
  type CustomExercise,
  type ExerciseDefinition,
  type MuscleGroup,
  type SyncRuntimeState,
  type SyncSettings,
  type TreckerDatabaseSnapshot,
  type WorkoutSession,
  type WorkoutTemplate,
} from '../../shared/types';
import { APP_VERSION, CHANGELOG } from '../data/changelog';
import { formatDateRu } from '../lib/format';
import {
  MUSCLE_FILTER_OPTIONS,
  matchesMuscleFilter,
  type MuscleFilterValue,
} from '../lib/muscleFilters';
import type { CheckRemoteProfileResult } from '../lib/syncClient';
import { CustomExerciseModal } from './CustomExerciseModal';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { ExerciseIllustration } from './ExerciseIllustration';
import { HorizontalChipBar } from './HorizontalChipBar';
import { SyncProfileCard } from './SyncProfileCard';
import { TemplateEditorModal } from './TemplateEditorModal';
import { TemplateMusclePreview } from './TemplateMusclePreview';

export interface LibraryViewProps {
  allExercises: ExerciseDefinition[];
  customExercises: CustomExercise[];
  templates: WorkoutTemplate[];
  workouts: WorkoutSession[];
  favoriteExerciseIds: string[];
  onToggleFavorite: (exerciseId: string) => void;
  syncCode: string;
  syncSettings: SyncSettings;
  syncState: SyncRuntimeState;
  resolvedApiBaseUrl: string;
  onSaveCustomExercise: (exercise: CustomExercise) => void;
  onDeleteCustomExercise: (id: string) => void;
  onSaveTemplate: (template: WorkoutTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onStartFromTemplate: (template: WorkoutTemplate) => void;
  onChangeSyncSettings: (settings: SyncSettings) => void;
  onCheckRemoteProfile: (code: string) => Promise<CheckRemoteProfileResult>;
  onSwitchSyncCode: (
    code: string,
    mode: 'replace' | 'merge',
  ) => Promise<{ ok: boolean; error: string | null }>;
  onCreateFreshProfile: () => void;
  onSyncNow: () => void;
  onExportBackup: () => void;
  onImportBackup: (snapshot: TreckerDatabaseSnapshot, mode: 'merge' | 'replace') => void;
}

type LibraryTab = 'exercises' | 'templates' | 'settings';
type LibraryFilter = MuscleFilterValue | 'favorites';

const SYNC_STATUS_LABELS: Record<SyncRuntimeState['status'], string> = {
  idle: 'Ожидание',
  syncing: 'Синхронизация…',
  synced: 'Синхронизировано',
  offline: 'Офлайн',
  error: 'Ошибка',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isEntityArray(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => isRecord(item) && typeof item.id === 'string');
}

function validateSnapshot(raw: unknown): TreckerDatabaseSnapshot | null {
  if (!isRecord(raw) || typeof raw.version !== 'number' || typeof raw.updatedAt !== 'string') return null;
  if (!isEntityArray(raw.workouts) || !isEntityArray(raw.customExercises) || !isEntityArray(raw.templates)) {
    return null;
  }
  if (raw.sleepEntries !== undefined && !isEntityArray(raw.sleepEntries)) return null;
  if (raw.dailyCheckIns !== undefined && !isEntityArray(raw.dailyCheckIns)) return null;
  return raw as unknown as TreckerDatabaseSnapshot;
}

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return 'Ещё не выполнялась';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${formatDateRu(iso)}, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function collectTemplateMuscles(
  template: WorkoutTemplate,
  exerciseMap: Map<string, ExerciseDefinition>,
): { primaryMuscles: MuscleGroup[]; secondaryMuscles: MuscleGroup[] } {
  const primarySet = new Set<MuscleGroup>();
  const secondarySet = new Set<MuscleGroup>();

  for (const item of template.items) {
    const def = exerciseMap.get(item.exerciseId);
    if (!def) continue;
    for (const m of def.primaryMuscles) primarySet.add(m);
    for (const m of def.secondaryMuscles) secondarySet.add(m);
  }

  for (const m of primarySet) {
    secondarySet.delete(m);
  }

  return {
    primaryMuscles: Array.from(primarySet),
    secondaryMuscles: Array.from(secondarySet),
  };
}

export function LibraryView({
  allExercises,
  customExercises,
  templates,
  workouts,
  favoriteExerciseIds,
  onToggleFavorite,
  syncCode,
  syncSettings,
  syncState,
  resolvedApiBaseUrl,
  onSaveCustomExercise,
  onDeleteCustomExercise,
  onSaveTemplate,
  onDeleteTemplate,
  onStartFromTemplate,
  onChangeSyncSettings,
  onCheckRemoteProfile,
  onSwitchSyncCode,
  onCreateFreshProfile,
  onSyncNow,
  onExportBackup,
  onImportBackup,
}: LibraryViewProps) {
  const [activeTab, setActiveTab] = useState<LibraryTab>('exercises');
  const [searchQuery, setSearchQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<LibraryFilter>('all');
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<CustomExercise | null>(null);
  const [confirmDeleteExId, setConfirmDeleteExId] = useState<string | null>(null);
  const [selectedExerciseDetail, setSelectedExerciseDetail] = useState<ExerciseDefinition | null>(null);
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<WorkoutTemplate | null>(null);
  const [confirmDeleteTplId, setConfirmDeleteTplId] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<TreckerDatabaseSnapshot | null>(null);
  const [importFeedback, setImportFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!changelogOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setChangelogOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [changelogOpen]);

  const exerciseMap = useMemo(() => new Map(allExercises.map((ex) => [ex.id, ex])), [allExercises]);
  const customExerciseMap = useMemo(() => new Map(customExercises.map((ex) => [ex.id, ex])), [customExercises]);
  const favoriteSet = useMemo(() => new Set(favoriteExerciseIds), [favoriteExerciseIds]);
  const favoriteCount = useMemo(
    () => allExercises.filter((ex) => !ex.deletedAt && favoriteSet.has(ex.id)).length,
    [allExercises, favoriteSet],
  );

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allExercises
      .filter((ex) => {
        if (ex.deletedAt) return false;
        if (muscleFilter === 'favorites') {
          if (!favoriteSet.has(ex.id)) return false;
        } else if (!matchesMuscleFilter(ex, muscleFilter)) {
          return false;
        }
        if (!q) return true;
        return (
          ex.name.toLowerCase().includes(q) ||
          ex.equipmentLabel.toLowerCase().includes(q) ||
          ex.primaryMuscles.some((m) => MUSCLE_LABELS_RU[m].toLowerCase().includes(q))
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [allExercises, searchQuery, muscleFilter, favoriteSet]);

  const activeTemplates = useMemo(() => templates.filter((t) => !t.deletedAt), [templates]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImportFeedback(null);
    try {
      const snapshot = validateSnapshot(JSON.parse(await file.text()));
      if (!snapshot) {
        setPendingImport(null);
        setImportFeedback({ kind: 'error', text: 'Неверный формат файла резервной копии JSON.' });
        return;
      }
      setPendingImport(snapshot);
    } catch {
      setPendingImport(null);
      setImportFeedback({ kind: 'error', text: 'Не удалось прочитать JSON-файл.' });
    }
  };

  const handleApplyImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    onImportBackup(pendingImport, mode);
    setPendingImport(null);
    setImportFeedback({
      kind: 'ok',
      text: mode === 'merge' ? 'Резервная копия объединена с текущими данными.' : 'Данные заменены содержимым резервной копии.',
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#141419] border border-[#24242D]">
        {([{ id: 'exercises', label: 'Упражнения' }, { id: 'templates', label: 'Шаблоны' }, { id: 'settings', label: 'Настройки' }] as const).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] px-1 rounded-lg text-xs sm:text-sm transition-colors ${
                active
                  ? 'bg-[#D94646] font-semibold text-[#F4F4F5]'
                  : 'font-medium text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'exercises' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search size={16} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A] pointer-events-none" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по базе"
                aria-label="Поиск по упражнениям"
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#16161C] border border-[#26262F] text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#EF4444]"
              />
            </div>
            <button
              type="button"
              onClick={() => { setEditingExercise(null); setCustomModalOpen(true); }}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#1B1B22] hover:bg-[#23232C] border border-[#2E2E38] text-xs font-semibold text-[#F4F4F5] flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
            >
              <Plus size={15} strokeWidth={2} aria-hidden="true" />
              <span>Своё</span>
            </button>
          </div>

          <HorizontalChipBar ariaLabel="Фильтр по группам мышц">
            {MUSCLE_FILTER_OPTIONS.flatMap((option) => {
              const chip = (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={muscleFilter === option.value}
                  onClick={() => setMuscleFilter(option.value)}
                  className={`h-8 px-3.5 rounded-full text-xs font-medium shrink-0 whitespace-nowrap border transition-colors ${
                    muscleFilter === option.value
                      ? 'bg-[#D94646] text-[#F4F4F5] border-[#EF4444]/60'
                      : 'bg-[#16161C] border-[#282832] text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  {option.label}
                </button>
              );
              if (option.value === 'all') {
                const favChip = (
                  <button
                    key="favorites"
                    type="button"
                    aria-pressed={muscleFilter === 'favorites'}
                    onClick={() => setMuscleFilter('favorites')}
                    className={`h-8 px-3.5 rounded-full text-xs font-medium shrink-0 whitespace-nowrap border transition-colors tabular-nums ${
                      muscleFilter === 'favorites'
                        ? 'bg-[#D94646] text-[#F4F4F5] border-[#EF4444]/60'
                        : 'bg-[#16161C] border-[#282832] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {favoriteCount > 0 ? `Избранное (${favoriteCount})` : 'Избранное'}
                  </button>
                );
                return [chip, favChip];
              }
              return [chip];
            })}
          </HorizontalChipBar>

          <div className="text-xs text-[#A1A1AA] tabular-nums px-1">Найдено: {filteredExercises.length}</div>

          {filteredExercises.length === 0 ? (
            <div className="card-elevated rounded-2xl p-6 text-center text-sm text-[#A1A1AA]">
              {muscleFilter === 'favorites'
                ? 'Пока нет избранных упражнений — нажми на звёздочку рядом с нужным'
                : 'Упражнения не найдены. Попробуй изменить запрос или фильтр.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredExercises.map((ex) => {
                const isCustom = Boolean(ex.isCustom);
                const isFavorite = favoriteSet.has(ex.id);
                const isConfirmDelete = confirmDeleteExId === ex.id;
                const customObj = isCustom ? customExerciseMap.get(ex.id) : null;
                const modeLabel = EXERCISE_INPUT_MODE_LABELS_RU[ex.inputMode];
                const showModeTag =
                  ex.equipmentLabel.trim().toLowerCase() !== modeLabel.trim().toLowerCase();
                return (
                  <div
                    key={ex.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedExerciseDetail(ex)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedExerciseDetail(ex);
                      }
                    }}
                    className="list-card-virtual cursor-pointer bg-[#15151A] hover:border-[#3A3A46] border border-[#26262F] rounded-2xl p-3 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_4px_16px_rgba(0,0,0,0.32)] transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <ExerciseIllustration
                        pose={ex.pose}
                        exerciseId={ex.id}
                        imageUrl={ex.imageUrl}
                        primaryMuscles={ex.primaryMuscles}
                        secondaryMuscles={ex.secondaryMuscles}
                        size="lg"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-semibold text-[#F4F4F5] line-clamp-2 leading-snug">{ex.name}</div>
                          {isCustom && (
                            <span className="px-1.5 py-0.5 rounded bg-[#7F1D1D]/45 border border-[#991B1B] text-[10px] font-semibold text-[#F4F4F5] shrink-0">
                              Своё
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#D4D4D8] leading-snug">
                          {ex.primaryMuscles.map((m) => MUSCLE_LABELS_RU[m]).join(', ')}
                          {ex.secondaryMuscles.length > 0 && (
                            <span className="text-[#A1A1AA]"> · {ex.secondaryMuscles.map((m) => MUSCLE_LABELS_RU[m]).join(', ')}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          <span className="px-2 py-0.5 rounded-lg bg-[#1B1B22] border border-[#2A2A34] text-[11px] text-[#D4D4D8]">
                            {ex.equipmentLabel}
                          </span>
                          {showModeTag && (
                            <span className="px-2 py-0.5 rounded-lg bg-[#1B1B22] border border-[#2A2A34] text-[11px] text-[#A1A1AA]">
                              {modeLabel}
                            </span>
                          )}
                        </div>
                      </div>
                      {!isConfirmDelete && (
                        <div className="flex items-center gap-1 shrink-0 -mr-0.5">
                          <button
                            type="button"
                            aria-pressed={isFavorite}
                            aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavorite(ex.id);
                            }}
                            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                              isFavorite ? 'text-[#F59E0B]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                            }`}
                          >
                            <Star
                              size={18}
                              strokeWidth={1.75}
                              fill={isFavorite ? '#F59E0B' : 'none'}
                              aria-hidden="true"
                            />
                          </button>
                          {isCustom && (
                            <>
                              <button
                                type="button"
                                aria-label="Изменить упражнение"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (customObj) { setEditingExercise(customObj); setCustomModalOpen(true); }
                                }}
                                className="btn-tactile-secondary min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#D4D4D8]"
                              >
                                <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label="Удалить упражнение"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteExId(ex.id);
                                }}
                                className="btn-tactile-secondary min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#EF4444]"
                              >
                                <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    {isConfirmDelete && (
                      <div
                        className="card-inset border-[#991B1B] bg-[#7F1D1D]/20 rounded-xl p-2.5 flex items-center justify-between gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-xs font-medium text-[#F4F4F5]">Удалить упражнение?</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setConfirmDeleteExId(null); }}
                            className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#D4D4D8]"
                          >
                            Отмена
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onDeleteCustomExercise(ex.id); setConfirmDeleteExId(null); }}
                            className="btn-tactile-primary min-h-[44px] px-3 rounded-xl text-xs font-semibold"
                          >
                            Удалить
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'templates' && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => { setEditingTemplate(null); setTplModalOpen(true); }}
            className="btn-tactile-primary w-full min-h-[48px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
          >
            <Plus size={18} strokeWidth={2} aria-hidden="true" />
            Новый шаблон
          </button>

          {activeTemplates.length === 0 ? (
            <div className="card-elevated rounded-2xl p-6 text-center text-sm text-[#A1A1AA]">
              Шаблонов пока нет. Создай свой первый сплит.
            </div>
          ) : (
            <div className="space-y-3">
              {activeTemplates.map((tpl) => {
                const isConfirmDelete = confirmDeleteTplId === tpl.id;
                const previewNames = tpl.items.slice(0, 4).map((i) => exerciseMap.get(i.exerciseId)?.name).filter(Boolean).join(', ');
                const extraCount = Math.max(0, tpl.items.length - 4);
                const { primaryMuscles, secondaryMuscles } = collectTemplateMuscles(tpl, exerciseMap);
                return (
                  <article key={tpl.id} className="card-elevated rounded-2xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#F4F4F5] leading-snug">{tpl.name}</h3>
                          <span className="px-2 py-0.5 rounded-lg bg-[#1B1B21] border border-[#26262E] text-[11px] text-[#D4D4D8] tabular-nums shrink-0">
                            {tpl.items.length} упр.
                          </span>
                        </div>
                        {tpl.description && <p className="text-xs text-[#A1A1AA] leading-snug">{tpl.description}</p>}
                        {previewNames && (
                          <p className="text-xs text-[#D4D4D8]/80 leading-relaxed pt-0.5 line-clamp-2">
                            {previewNames}{extraCount > 0 ? ` и ещё ${extraCount}` : ''}
                          </p>
                        )}
                      </div>
                      <TemplateMusclePreview
                        primaryMuscles={primaryMuscles}
                        secondaryMuscles={secondaryMuscles}
                      />
                    </div>
                    {isConfirmDelete ? (
                      <div className="card-inset border-[#991B1B] bg-[#7F1D1D]/20 rounded-xl p-2.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#F4F4F5]">Удалить шаблон?</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTplId(null)}
                            className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#D4D4D8]"
                          >
                            Отмена
                          </button>
                          <button
                            type="button"
                            onClick={() => { onDeleteTemplate(tpl.id); setConfirmDeleteTplId(null); }}
                            className="btn-tactile-primary min-h-[44px] px-3 rounded-xl text-xs font-semibold"
                          >
                            Удалить
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onStartFromTemplate(tpl)}
                          className="btn-tactile-primary flex-1 min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <Play size={14} strokeWidth={2} aria-hidden="true" />
                          Начать
                        </button>
                        <button
                          type="button"
                          onClick={() => { setEditingTemplate(tpl); setTplModalOpen(true); }}
                          className="btn-tactile-secondary min-h-[44px] px-3.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
                        >
                          <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                          Изменить
                        </button>
                        {!tpl.isBuiltIn && (
                          <button
                            type="button"
                            aria-label="Удалить шаблон"
                            onClick={() => setConfirmDeleteTplId(tpl.id)}
                            className="btn-tactile-secondary min-w-[44px] min-h-[44px] rounded-xl text-[#A1A1AA] hover:text-[#EF4444] flex items-center justify-center"
                          >
                            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="space-y-4">
          <SyncProfileCard
            syncCode={syncCode}
            syncSettings={syncSettings}
            resolvedApiBaseUrl={resolvedApiBaseUrl}
            onChangeSyncSettings={onChangeSyncSettings}
            onCheckRemoteProfile={onCheckRemoteProfile}
            onSwitchSyncCode={onSwitchSyncCode}
            onCreateFreshProfile={onCreateFreshProfile}
          />

          <section className="card-elevated rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#F4F4F5]">Синхронизация</h3>
              <span
                className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                  syncState.status === 'error'
                    ? 'bg-[#7F1D1D]/25 border-[#991B1B] text-[#EF4444]'
                    : syncState.status === 'synced'
                      ? 'bg-[#1B1B21] border-[#26262E] text-[#F4F4F5]'
                      : 'bg-[#1B1B21] border-[#26262E] text-[#A1A1AA]'
                }`}
              >
                {SYNC_STATUS_LABELS[syncState.status]}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="card-inset rounded-xl p-2.5">
                <div className="text-[#A1A1AA]">В очереди</div>
                <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums mt-0.5">{syncState.pendingCount}</div>
              </div>
              <div className="card-inset rounded-xl p-2.5">
                <div className="text-[#A1A1AA]">Последняя</div>
                <div className="text-xs font-medium text-[#F4F4F5] tabular-nums mt-1">{formatSyncTimestamp(syncState.lastSyncedAt)}</div>
              </div>
            </div>
            {syncState.lastError && (
              <div className="px-3 py-2 rounded-xl bg-[#7F1D1D]/20 border border-[#991B1B] text-xs text-[#F4F4F5]">
                {syncState.lastError}
              </div>
            )}
            <button
              type="button"
              onClick={onSyncNow}
              disabled={syncState.status === 'syncing'}
              className="btn-tactile-secondary w-full min-h-[44px] rounded-xl disabled:opacity-50 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <RefreshCw size={15} strokeWidth={1.75} className={syncState.status === 'syncing' ? 'animate-spin' : ''} aria-hidden="true" />
              Синхронизировать сейчас
            </button>
          </section>

          <section className="card-elevated rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Резервная копия JSON</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Download size={15} strokeWidth={1.75} aria-hidden="true" />
                Экспорт JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-tactile-secondary min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Upload size={15} strokeWidth={1.75} aria-hidden="true" />
                Импорт JSON
              </button>
            </div>
            <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={handleFileChange} className="sr-only" aria-label="Выбрать файл резервной копии JSON" />
            {pendingImport && (
              <div className="card-inset rounded-xl p-3 space-y-2.5">
                <div className="text-xs font-medium text-[#F4F4F5]">Файл проверен. Как импортировать?</div>
                <div className="text-[11px] text-[#A1A1AA] tabular-nums">
                  Тренировок: {pendingImport.workouts.length} · Своих упражнений: {pendingImport.customExercises.length} · Шаблонов: {pendingImport.templates.length}
                  {pendingImport.dailyCheckIns && pendingImport.dailyCheckIns.length > 0
                    ? ` · Самочувствие: ${pendingImport.dailyCheckIns.length}`
                    : ''}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyImport('merge')}
                    className="btn-tactile-primary min-h-[44px] rounded-xl text-xs font-semibold"
                  >
                    Объединить
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyImport('replace')}
                    className="min-h-[44px] rounded-xl bg-[#7F1D1D] border-t border-t-[#EF4444]/20 border-b-[3px] border-b-[#450A0A] hover:bg-[#991B1B] active:translate-y-[2px] active:border-b text-xs font-semibold text-[#F4F4F5] transition-transform"
                  >
                    Заменить
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="btn-tactile-secondary w-full min-h-[44px] rounded-xl text-xs font-medium text-[#A1A1AA]"
                >
                  Отмена
                </button>
              </div>
            )}
            {importFeedback && (
              <div
                className={`px-3 py-2 rounded-xl border text-xs ${
                  importFeedback.kind === 'error'
                    ? 'bg-[#7F1D1D]/20 border-[#991B1B] text-[#F4F4F5]'
                    : 'bg-[#1B1B21] border-[#26262E] text-[#F4F4F5]'
                }`}
              >
                {importFeedback.text}
              </div>
            )}
          </section>

          <section className="card-elevated rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums">Трекер v{APP_VERSION}</div>
              <div className="text-xs text-[#A1A1AA]">Дневник силовых тренировок и восстановления</div>
            </div>
            <button
              type="button"
              onClick={() => setChangelogOpen(true)}
              className="btn-tactile-secondary min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Info size={15} strokeWidth={1.75} aria-hidden="true" />
              Что нового
            </button>
          </section>
        </div>
      )}

      <ExerciseDetailModal
        exercise={selectedExerciseDetail}
        workouts={workouts}
        onClose={() => setSelectedExerciseDetail(null)}
        isFavorite={selectedExerciseDetail ? favoriteSet.has(selectedExerciseDetail.id) : false}
        onToggleFavorite={onToggleFavorite}
      />
      <CustomExerciseModal isOpen={customModalOpen} editingExercise={editingExercise} onClose={() => setCustomModalOpen(false)} onSave={onSaveCustomExercise} />
      <TemplateEditorModal isOpen={tplModalOpen} editingTemplate={editingTemplate} allExercises={allExercises} onClose={() => setTplModalOpen(false)} onSave={onSaveTemplate} />

      {changelogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#09090B]/85"
          role="dialog"
          aria-modal="true"
          aria-labelledby="changelog-sheet-title"
          onClick={() => setChangelogOpen(false)}
        >
          <div
            className="sheet-panel w-full sm:max-w-lg max-h-[85vh] border-t sm:border border-[#26262E] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
              <div className="w-10 h-1 rounded-full bg-[#3F3F46]" />
            </div>
            <div className="px-4 py-3 border-b border-[#26262E] flex items-center justify-between gap-2 shrink-0">
              <h2 id="changelog-sheet-title" className="text-base font-semibold text-[#F4F4F5]">Что нового</h2>
              <button
                type="button"
                onClick={() => setChangelogOpen(false)}
                aria-label="Закрыть"
                className="btn-tactile-secondary min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#D4D4D8]"
              >
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 safe-bottom">
              {CHANGELOG.map((entry) => (
                <div key={entry.version} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums">Версия {entry.version}</div>
                    <div className="text-xs text-[#A1A1AA] tabular-nums">{formatDateRu(entry.date)}</div>
                  </div>
                  <div className="text-xs text-[#D4D4D8]">{entry.title}</div>
                  <ul className="space-y-1.5 text-xs text-[#F4F4F5] list-disc pl-4">
                    {entry.items.map((item, idx) => <li key={idx} className="leading-relaxed">{item}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
