import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Info, Pencil, Play, Plus, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react';
import {
  ALL_MUSCLE_GROUPS,
  EXERCISE_INPUT_MODE_LABELS_RU,
  MUSCLE_LABELS_RU,
  type CustomExercise,
  type ExerciseDefinition,
  type MuscleGroup,
  type SyncRuntimeState,
  type SyncSettings,
  type TreckerDatabaseSnapshot,
  type WorkoutTemplate,
} from '../../shared/types';
import { APP_VERSION, CHANGELOG } from '../data/changelog';
import { formatDateRu } from '../lib/format';
import { CustomExerciseModal } from './CustomExerciseModal';
import { ExerciseIllustration } from './ExerciseIllustration';
import { TemplateEditorModal } from './TemplateEditorModal';

export interface LibraryViewProps {
  allExercises: ExerciseDefinition[];
  customExercises: CustomExercise[];
  templates: WorkoutTemplate[];
  syncSettings: SyncSettings;
  syncState: SyncRuntimeState;
  resolvedApiBaseUrl: string;
  onSaveCustomExercise: (exercise: CustomExercise) => void;
  onDeleteCustomExercise: (id: string) => void;
  onSaveTemplate: (template: WorkoutTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onStartFromTemplate: (template: WorkoutTemplate) => void;
  onChangeSyncSettings: (settings: SyncSettings) => void;
  onSyncNow: () => void;
  onExportBackup: () => void;
  onImportBackup: (snapshot: TreckerDatabaseSnapshot, mode: 'merge' | 'replace') => void;
}

type LibraryTab = 'exercises' | 'templates' | 'settings';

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
  if (!isEntityArray(raw.workouts) || !isEntityArray(raw.customExercises) || !isEntityArray(raw.templates) || !isEntityArray(raw.sleepEntries)) {
    return null;
  }
  return raw as unknown as TreckerDatabaseSnapshot;
}

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return 'Ещё не выполнялась';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${formatDateRu(iso)}, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function LibraryView({
  allExercises,
  customExercises,
  templates,
  syncSettings,
  syncState,
  resolvedApiBaseUrl,
  onSaveCustomExercise,
  onDeleteCustomExercise,
  onSaveTemplate,
  onDeleteTemplate,
  onStartFromTemplate,
  onChangeSyncSettings,
  onSyncNow,
  onExportBackup,
  onImportBackup,
}: LibraryViewProps) {
  const [activeTab, setActiveTab] = useState<LibraryTab>('exercises');
  const [searchQuery, setSearchQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'all'>('all');
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<CustomExercise | null>(null);
  const [confirmDeleteExId, setConfirmDeleteExId] = useState<string | null>(null);
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<WorkoutTemplate | null>(null);
  const [confirmDeleteTplId, setConfirmDeleteTplId] = useState<string | null>(null);
  const [apiBaseUrlInput, setApiBaseUrlInput] = useState(syncSettings.apiBaseUrl);
  const [apiKeyInput, setApiKeyInput] = useState(syncSettings.apiKey);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<TreckerDatabaseSnapshot | null>(null);
  const [importFeedback, setImportFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setApiBaseUrlInput(syncSettings.apiBaseUrl);
    setApiKeyInput(syncSettings.apiKey);
  }, [syncSettings.apiBaseUrl, syncSettings.apiKey]);

  useEffect(() => {
    if (!changelogOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setChangelogOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [changelogOpen]);

  const exerciseMap = useMemo(() => new Map(allExercises.map((ex) => [ex.id, ex])), [allExercises]);
  const customExerciseMap = useMemo(() => new Map(customExercises.map((ex) => [ex.id, ex])), [customExercises]);

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allExercises
      .filter((ex) => {
        if (ex.deletedAt) return false;
        if (muscleFilter !== 'all' && !ex.primaryMuscles.includes(muscleFilter) && !ex.secondaryMuscles.includes(muscleFilter)) return false;
        if (!q) return true;
        return (
          ex.name.toLowerCase().includes(q) ||
          ex.equipmentLabel.toLowerCase().includes(q) ||
          ex.primaryMuscles.some((m) => MUSCLE_LABELS_RU[m].toLowerCase().includes(q))
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [allExercises, searchQuery, muscleFilter]);

  const activeTemplates = useMemo(() => templates.filter((t) => !t.deletedAt), [templates]);

  const handleSaveSettings = (event: React.FormEvent) => {
    event.preventDefault();
    onChangeSyncSettings({ apiBaseUrl: apiBaseUrlInput.trim(), apiKey: apiKeyInput.trim() });
    setSettingsSavedMsg('Параметры подключения сохранены.');
    window.setTimeout(() => setSettingsSavedMsg(null), 3000);
  };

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
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#111114] border border-[#24242A]">
        {([{ id: 'exercises', label: 'Упражнения' }, { id: 'templates', label: 'Шаблоны' }, { id: 'settings', label: 'Настройки' }] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[44px] px-1 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
              activeTab === tab.id ? 'bg-[#DC2626] text-[#F4F4F5]' : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'exercises' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <Search size={16} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A] pointer-events-none" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по базе"
                aria-label="Поиск по упражнениям"
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#16161A] border border-[#24242A] text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626]"
              />
            </div>
            <button
              type="button"
              onClick={() => { setEditingExercise(null); setCustomModalOpen(true); }}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#DC2626] hover:bg-[#EF4444] text-xs font-semibold text-[#F4F4F5] flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Своё упражнение</span>
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              aria-pressed={muscleFilter === 'all'}
              onClick={() => setMuscleFilter('all')}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium shrink-0 transition-colors ${
                muscleFilter === 'all' ? 'bg-[#DC2626] border-[#DC2626] text-[#F4F4F5]' : 'bg-[#16161A] border-[#24242A] text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Все
            </button>
            {ALL_MUSCLE_GROUPS.map((muscle) => (
              <button
                key={muscle}
                type="button"
                aria-pressed={muscleFilter === muscle}
                onClick={() => setMuscleFilter(muscle)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium shrink-0 transition-colors ${
                  muscleFilter === muscle ? 'bg-[#DC2626] border-[#DC2626] text-[#F4F4F5]' : 'bg-[#16161A] border-[#24242A] text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {MUSCLE_LABELS_RU[muscle]}
              </button>
            ))}
          </div>

          <div className="text-xs text-[#71717A] tabular-nums px-1">Найдено: {filteredExercises.length}</div>

          {filteredExercises.length === 0 ? (
            <div className="bg-[#16161A] border border-[#24242A] rounded-2xl p-6 text-center text-sm text-[#71717A]">
              Упражнения не найдены. Попробуйте изменить запрос или фильтр.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredExercises.map((ex) => {
                const isCustom = Boolean(ex.isCustom);
                const isConfirmDelete = confirmDeleteExId === ex.id;
                const customObj = isCustom ? customExerciseMap.get(ex.id) : null;
                return (
                  <div key={ex.id} className="bg-[#16161A] border border-[#24242A] rounded-2xl p-3 space-y-2.5">
                    <div className="flex items-start gap-3">
                      <ExerciseIllustration pose={ex.pose} primaryMuscles={ex.primaryMuscles} secondaryMuscles={ex.secondaryMuscles} size="sm" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="text-sm font-medium text-[#F4F4F5] truncate">{ex.name}</div>
                          {isCustom && (
                            <span className="px-1.5 py-0.5 rounded bg-[#7F1D1D]/40 border border-[#991B1B] text-[10px] font-medium text-[#F4F4F5] shrink-0">Своё</span>
                          )}
                        </div>
                        <div className="text-xs text-[#A1A1AA]">
                          {ex.primaryMuscles.map((m) => MUSCLE_LABELS_RU[m]).join(', ')}
                          {ex.secondaryMuscles.length > 0 && (
                            <span className="text-[#71717A]"> · {ex.secondaryMuscles.map((m) => MUSCLE_LABELS_RU[m]).join(', ')}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          <span className="px-2 py-0.5 rounded-lg bg-[#0C0C0F] border border-[#24242A] text-[11px] text-[#A1A1AA]">{ex.equipmentLabel}</span>
                          <span className="px-2 py-0.5 rounded-lg bg-[#0C0C0F] border border-[#24242A] text-[11px] text-[#A1A1AA]">{EXERCISE_INPUT_MODE_LABELS_RU[ex.inputMode]}</span>
                        </div>
                      </div>
                      {isCustom && !isConfirmDelete && (
                        <div className="flex items-center gap-0.5 shrink-0 -mr-1">
                          <button type="button" aria-label="Изменить упражнение" onClick={() => { if (customObj) { setEditingExercise(customObj); setCustomModalOpen(true); } }} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1C1C22]">
                            <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button type="button" aria-label="Удалить упражнение" onClick={() => setConfirmDeleteExId(ex.id)} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#EF4444] hover:bg-[#1C1C22]">
                            <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                    {isConfirmDelete && (
                      <div className="bg-[#7F1D1D]/20 border border-[#991B1B] rounded-xl p-2.5 flex items-center justify-between gap-2">
                        <span className="text-xs text-[#F4F4F5]">Удалить упражнение?</span>
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => setConfirmDeleteExId(null)} className="min-h-[44px] px-3 rounded-lg bg-[#0C0C0F] border border-[#24242A] text-xs text-[#A1A1AA]">Отмена</button>
                          <button type="button" onClick={() => { onDeleteCustomExercise(ex.id); setConfirmDeleteExId(null); }} className="min-h-[44px] px-3 rounded-lg bg-[#DC2626] text-xs font-semibold text-[#F4F4F5]">Удалить</button>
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
            className="w-full min-h-[48px] rounded-xl bg-[#DC2626] hover:bg-[#EF4444] text-sm font-semibold text-[#F4F4F5] flex items-center justify-center gap-2 transition-colors"
          >
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            Новый шаблон
          </button>

          {activeTemplates.length === 0 ? (
            <div className="bg-[#16161A] border border-[#24242A] rounded-2xl p-6 text-center text-sm text-[#71717A]">
              Шаблонов пока нет. Создайте свой первый сплит.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeTemplates.map((tpl) => {
                const isConfirmDelete = confirmDeleteTplId === tpl.id;
                const previewNames = tpl.items.slice(0, 4).map((i) => exerciseMap.get(i.exerciseId)?.name).filter(Boolean).join(', ');
                const extraCount = Math.max(0, tpl.items.length - 4);
                return (
                  <article key={tpl.id} className="bg-[#16161A] border border-[#24242A] rounded-2xl p-4 space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#F4F4F5]">{tpl.name}</h3>
                        <span className="text-xs text-[#71717A] tabular-nums shrink-0">{tpl.items.length} упр.</span>
                      </div>
                      {tpl.description && <p className="text-xs text-[#A1A1AA]">{tpl.description}</p>}
                      {previewNames && <p className="text-xs text-[#71717A] pt-0.5">{previewNames}{extraCount > 0 ? ` и ещё ${extraCount}` : ''}</p>}
                    </div>
                    {isConfirmDelete ? (
                      <div className="bg-[#7F1D1D]/20 border border-[#991B1B] rounded-xl p-2.5 flex items-center justify-between gap-2">
                        <span className="text-xs text-[#F4F4F5]">Удалить шаблон?</span>
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => setConfirmDeleteTplId(null)} className="min-h-[44px] px-3 rounded-lg bg-[#0C0C0F] border border-[#24242A] text-xs text-[#A1A1AA]">Отмена</button>
                          <button type="button" onClick={() => { onDeleteTemplate(tpl.id); setConfirmDeleteTplId(null); }} className="min-h-[44px] px-3 rounded-lg bg-[#DC2626] text-xs font-semibold text-[#F4F4F5]">Удалить</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => onStartFromTemplate(tpl)} className="flex-1 min-h-[44px] rounded-xl bg-[#DC2626] hover:bg-[#EF4444] text-xs font-semibold text-[#F4F4F5] flex items-center justify-center gap-1.5 transition-colors">
                          <Play size={14} strokeWidth={1.75} aria-hidden="true" />
                          Начать
                        </button>
                        <button type="button" onClick={() => { setEditingTemplate(tpl); setTplModalOpen(true); }} className="min-h-[44px] px-3.5 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-xs font-medium text-[#F4F4F5] hover:bg-[#1C1C22] flex items-center justify-center gap-1.5">
                          <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                          Изменить
                        </button>
                        {!tpl.isBuiltIn && (
                          <button type="button" aria-label="Удалить шаблон" onClick={() => setConfirmDeleteTplId(tpl.id)} className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#24242A] text-[#A1A1AA] hover:text-[#EF4444] flex items-center justify-center">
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
          <section className="bg-[#16161A] border border-[#24242A] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#F4F4F5]">Синхронизация</h3>
              <span className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${syncState.status === 'error' ? 'bg-[#7F1D1D]/25 border-[#991B1B] text-[#EF4444]' : syncState.status === 'synced' ? 'bg-[#0C0C0F] border-[#24242A] text-[#F4F4F5]' : 'bg-[#0C0C0F] border-[#24242A] text-[#A1A1AA]'}`}>
                {SYNC_STATUS_LABELS[syncState.status]}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-[#0C0C0F] border border-[#24242A] rounded-xl p-2.5">
                <div className="text-[#71717A]">В очереди</div>
                <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums mt-0.5">{syncState.pendingCount}</div>
              </div>
              <div className="bg-[#0C0C0F] border border-[#24242A] rounded-xl p-2.5">
                <div className="text-[#71717A]">Последняя</div>
                <div className="text-xs font-medium text-[#F4F4F5] tabular-nums mt-1">{formatSyncTimestamp(syncState.lastSyncedAt)}</div>
              </div>
            </div>
            {syncState.lastError && <div className="px-3 py-2 rounded-xl bg-[#7F1D1D]/20 border border-[#991B1B] text-xs text-[#F4F4F5]">{syncState.lastError}</div>}
            <button type="button" onClick={onSyncNow} disabled={syncState.status === 'syncing'} className="w-full min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#24242A] hover:bg-[#1C1C22] disabled:opacity-50 text-xs font-medium text-[#F4F4F5] flex items-center justify-center gap-2 transition-colors">
              <RefreshCw size={15} strokeWidth={1.75} className={syncState.status === 'syncing' ? 'animate-spin' : ''} aria-hidden="true" />
              Синхронизировать сейчас
            </button>
          </section>

          <section className="bg-[#16161A] border border-[#24242A] rounded-2xl p-4">
            <form onSubmit={handleSaveSettings} className="space-y-3">
              <h3 className="text-sm font-semibold text-[#F4F4F5]">Подключение к серверу</h3>
              <div className="space-y-1">
                <label htmlFor="settings-api-url" className="block text-xs font-medium text-[#A1A1AA]">Адрес API</label>
                <input id="settings-api-url" type="url" value={apiBaseUrlInput} onChange={(e) => setApiBaseUrlInput(e.target.value)} placeholder={resolvedApiBaseUrl || 'http://localhost:3002'} className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626]" />
                <p className="text-[11px] text-[#71717A]">Пустое поле — автоматический выбор ({resolvedApiBaseUrl}).</p>
              </div>
              <div className="space-y-1">
                <label htmlFor="settings-api-key" className="block text-xs font-medium text-[#A1A1AA]">Ключ доступа (необязательно)</label>
                <input id="settings-api-key" type="password" value={apiKeyInput} onChange={(e) => setApiKeyInput(e.target.value)} placeholder="Необязательный ключ TRECKER_API_KEY" autoComplete="off" className="w-full min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] text-base text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#DC2626]" />
                <p className="text-[11px] text-[#71717A]">По умолчанию сервер открыт без экрана входа и пароля. Ключ нужен, только если на сервере задана переменная окружения.</p>
              </div>
              {settingsSavedMsg && <div className="text-xs text-[#F4F4F5] bg-[#0C0C0F] border border-[#24242A] rounded-xl px-3 py-2">{settingsSavedMsg}</div>}
              <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#DC2626] hover:bg-[#EF4444] text-xs font-semibold text-[#F4F4F5] transition-colors">Сохранить параметры</button>
            </form>
          </section>

          <section className="bg-[#16161A] border border-[#24242A] rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Резервная копия JSON</h3>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={onExportBackup} className="min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] hover:bg-[#1C1C22] text-xs font-medium text-[#F4F4F5] flex items-center justify-center gap-1.5">
                <Download size={15} strokeWidth={1.75} aria-hidden="true" />
                Экспорт JSON
              </button>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="min-h-[44px] px-3 rounded-xl bg-[#0C0C0F] border border-[#24242A] hover:bg-[#1C1C22] text-xs font-medium text-[#F4F4F5] flex items-center justify-center gap-1.5">
                <Upload size={15} strokeWidth={1.75} aria-hidden="true" />
                Импорт JSON
              </button>
            </div>
            <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={handleFileChange} className="sr-only" aria-label="Выбрать файл резервной копии JSON" />
            {pendingImport && (
              <div className="bg-[#0C0C0F] border border-[#24242A] rounded-xl p-3 space-y-2.5">
                <div className="text-xs font-medium text-[#F4F4F5]">Файл проверен. Как импортировать?</div>
                <div className="text-[11px] text-[#A1A1AA] tabular-nums">
                  Тренировок: {pendingImport.workouts.length} · Своих упражнений: {pendingImport.customExercises.length} · Шаблонов: {pendingImport.templates.length} · Записей сна: {pendingImport.sleepEntries.length}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => handleApplyImport('merge')} className="min-h-[44px] rounded-xl bg-[#DC2626] hover:bg-[#EF4444] text-xs font-semibold text-[#F4F4F5]">Объединить</button>
                  <button type="button" onClick={() => handleApplyImport('replace')} className="min-h-[44px] rounded-xl bg-[#7F1D1D] hover:bg-[#991B1B] text-xs font-semibold text-[#F4F4F5]">Заменить</button>
                </div>
                <button type="button" onClick={() => setPendingImport(null)} className="w-full min-h-[44px] rounded-xl bg-[#16161A] border border-[#24242A] text-xs text-[#A1A1AA]">Отмена</button>
              </div>
            )}
            {importFeedback && (
              <div className={`px-3 py-2 rounded-xl border text-xs ${importFeedback.kind === 'error' ? 'bg-[#7F1D1D]/20 border-[#991B1B] text-[#F4F4F5]' : 'bg-[#0C0C0F] border-[#24242A] text-[#F4F4F5]'}`}>
                {importFeedback.text}
              </div>
            )}
          </section>

          <section className="bg-[#16161A] border border-[#24242A] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums">Трекер v{APP_VERSION}</div>
              <div className="text-xs text-[#71717A]">Дневник силовых тренировок и восстановления</div>
            </div>
            <button type="button" onClick={() => setChangelogOpen(true)} className="min-h-[44px] px-3.5 rounded-xl bg-[#0C0C0F] border border-[#24242A] hover:bg-[#1C1C22] text-xs font-medium text-[#F4F4F5] flex items-center gap-1.5 shrink-0">
              <Info size={15} strokeWidth={1.75} aria-hidden="true" />
              Что нового
            </button>
          </section>
        </div>
      )}

      <CustomExerciseModal isOpen={customModalOpen} editingExercise={editingExercise} onClose={() => setCustomModalOpen(false)} onSave={onSaveCustomExercise} />
      <TemplateEditorModal isOpen={tplModalOpen} editingTemplate={editingTemplate} allExercises={allExercises} onClose={() => setTplModalOpen(false)} onSave={onSaveTemplate} />

      {changelogOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#09090B]/85" role="dialog" aria-modal="true" aria-labelledby="changelog-sheet-title" onClick={() => setChangelogOpen(false)}>
          <div className="w-full sm:max-w-lg max-h-[85vh] bg-[#111114] border-t sm:border border-[#24242A] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-3 border-b border-[#24242A] flex items-center justify-between gap-2 shrink-0">
              <h2 id="changelog-sheet-title" className="text-base font-semibold text-[#F4F4F5]">Что нового</h2>
              <button type="button" onClick={() => setChangelogOpen(false)} aria-label="Закрыть" className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1C1C22]">
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 safe-bottom">
              {CHANGELOG.map((entry) => (
                <div key={entry.version} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-[#F4F4F5] tabular-nums">Версия {entry.version}</div>
                    <div className="text-xs text-[#71717A] tabular-nums">{formatDateRu(entry.date)}</div>
                  </div>
                  <div className="text-xs text-[#A1A1AA]">{entry.title}</div>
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
