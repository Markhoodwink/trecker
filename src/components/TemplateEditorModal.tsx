import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_MUSCLE_GROUPS,
  MUSCLE_LABELS_RU,
  type ExerciseDefinition,
  type MuscleGroup,
  type RirValue,
  type TemplateExerciseItem,
  type WorkoutTemplate,
} from '../../shared/types';
import { generateId } from '../lib/format';
import { ExerciseIllustration } from './ExerciseIllustration';

export interface TemplateEditorModalProps {
  isOpen: boolean;
  editingTemplate?: WorkoutTemplate | null;
  allExercises: ExerciseDefinition[];
  onClose: () => void;
  onSave: (template: WorkoutTemplate) => void;
}

const RIR_VALUES: RirValue[] = [0, 1, 2, 3, 4];

export function TemplateEditorModal({
  isOpen,
  editingTemplate = null,
  allExercises,
  onClose,
  onSave,
}: TemplateEditorModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [items, setItems] = useState<TemplateExerciseItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'all'>('all');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTemplate) {
      setName(
        editingTemplate.isBuiltIn
          ? `${editingTemplate.name} (копия)`
          : editingTemplate.name,
      );
      setDescription(editingTemplate.description);
      setItems(editingTemplate.items.map((item) => ({ ...item })));
    } else {
      setName('');
      setDescription('');
      setItems([]);
    }
    setPickerOpen(false);
    setSearchQuery('');
    setMuscleFilter('all');
    setError(null);
  }, [isOpen, editingTemplate]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, ExerciseDefinition>();
    for (const ex of allExercises) {
      map.set(ex.id, ex);
    }
    return map;
  }, [allExercises]);

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allExercises.filter((ex) => {
      if (ex.deletedAt) return false;
      if (
        muscleFilter !== 'all' &&
        !ex.primaryMuscles.includes(muscleFilter) &&
        !ex.secondaryMuscles.includes(muscleFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.equipmentLabel.toLowerCase().includes(q)
      );
    });
  }, [allExercises, searchQuery, muscleFilter]);

  if (!isOpen) return null;

  const isBuiltInSource = Boolean(editingTemplate?.isBuiltIn);

  const countInTemplate = (exerciseId: string): number =>
    items.filter((i) => i.exerciseId === exerciseId).length;

  const handleAddExercise = (exerciseId: string) => {
    setError(null);
    setItems((prev) => [
      ...prev,
      {
        exerciseId,
        targetSets: 3,
        targetRepsHint: '8–12',
        targetRir: 2,
      },
    ]);
  };

  const handleUpdateItem = (
    index: number,
    patch: Partial<TemplateExerciseItem>,
  ) => {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[nextIndex];
      copy[nextIndex] = temp;
      return copy;
    });
  };

  const handleRemove = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Укажи название шаблона.');
      return;
    }
    if (items.length === 0) {
      setError('Добавь хотя бы одно упражнение в шаблон.');
      return;
    }

    const template: WorkoutTemplate = {
      id:
        editingTemplate && !editingTemplate.isBuiltIn
          ? editingTemplate.id
          : generateId(),
      name: trimmedName,
      description: description.trim(),
      items: items.map((item) => ({
        ...item,
        targetSets: Math.min(10, Math.max(1, Math.round(item.targetSets))),
        targetRepsHint: item.targetRepsHint.trim() || '8–12',
      })),
      isBuiltIn: false,
      updatedAt: new Date().toISOString(),
    };

    onSave(template);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#09090B]/85"
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-editor-modal-title"
      onClick={onClose}
    >
      <div
        className="sheet-panel w-full sm:max-w-lg max-h-[92vh] border-t sm:border border-[#26262E] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-[#3F3F46]" />
        </div>
        <div className="px-4 py-3 border-b border-[#26262E] flex items-center justify-between gap-2 shrink-0">
          <h2
            id="template-editor-modal-title"
            className="text-base font-semibold text-[#F4F4F5] truncate"
          >
            {editingTemplate
              ? isBuiltInSource
                ? 'Копия шаблона'
                : 'Редактировать шаблон'
              : 'Новый шаблон'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="btn-tactile-secondary min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#D4D4D8]"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
        >
          {isBuiltInSource && (
            <div className="card-inset px-3.5 py-2.5 rounded-xl text-xs text-[#D4D4D8]">
              Базовый шаблон останется без изменений — сохранение создаст твою личную копию.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-[#7F1D1D]/25 border border-[#991B1B] text-sm text-[#F4F4F5]"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="tpl-name" className="block text-sm font-semibold text-[#F4F4F5]">
              Название
            </label>
            <input
              id="tpl-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Например: Верх — силовой день"
              className="card-inset w-full min-h-[44px] px-3.5 rounded-xl text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#EF4444]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tpl-desc" className="block text-sm font-semibold text-[#F4F4F5]">
              Описание
            </label>
            <textarea
              id="tpl-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Короткая заметка о цели или акценте тренировки"
              className="card-inset w-full px-3.5 py-2.5 rounded-xl text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#EF4444] resize-none"
            />
          </div>

          {/* Список упражнений в шаблоне */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#F4F4F5]">
                Упражнения{' '}
                <span className="text-[#A1A1AA] tabular-nums">({items.length})</span>
              </span>
              <button
                type="button"
                onClick={() => setPickerOpen((prev) => !prev)}
                className="btn-tactile-secondary min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                {pickerOpen ? (
                  <>
                    <ChevronUp size={16} strokeWidth={1.75} aria-hidden="true" />
                    Скрыть подбор
                  </>
                ) : (
                  <>
                    <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                    Добавить
                    <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
                  </>
                )}
              </button>
            </div>

            {/* Встроенный подбор упражнений */}
            {pickerOpen && (
              <div className="card-inset rounded-2xl p-3 space-y-3">
                <div className="relative">
                  <Search
                    size={16}
                    strokeWidth={1.75}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Поиск упражнения"
                    aria-label="Поиск упражнения для шаблона"
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#131317] border border-[#26262E] text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#EF4444]"
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  <button
                    type="button"
                    aria-pressed={muscleFilter === 'all'}
                    onClick={() => setMuscleFilter('all')}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold shrink-0 whitespace-nowrap ${
                      muscleFilter === 'all' ? 'btn-tactile-primary' : 'btn-tactile-secondary text-[#A1A1AA]'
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
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold shrink-0 whitespace-nowrap ${
                        muscleFilter === muscle ? 'btn-tactile-primary' : 'btn-tactile-secondary text-[#A1A1AA]'
                      }`}
                    >
                      {MUSCLE_LABELS_RU[muscle]}
                    </button>
                  ))}
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-[#26262E] border border-[#26262E] rounded-xl bg-[#131317]">
                  {filteredExercises.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#A1A1AA]">
                      Ничего не найдено
                    </div>
                  ) : (
                    filteredExercises.map((ex) => {
                      const addedCount = countInTemplate(ex.id);
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => handleAddExercise(ex.id)}
                          className="w-full min-h-[58px] px-3 py-2 flex items-center gap-3 text-left hover:bg-[#1B1B21] active:bg-[#26262E]/60 transition-colors"
                        >
                          <ExerciseIllustration
                            pose={ex.pose}
                            exerciseId={ex.id}
                            imageUrl={ex.imageUrl}
                            primaryMuscles={ex.primaryMuscles}
                            secondaryMuscles={ex.secondaryMuscles}
                            size="sm"
                            className="w-10 h-10"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium text-[#F4F4F5] line-clamp-1">
                              {ex.name}
                            </div>
                            <div className="text-xs text-[#A1A1AA] truncate">
                              {ex.primaryMuscles.map((m) => MUSCLE_LABELS_RU[m]).join(', ')}
                            </div>
                          </div>
                          {addedCount > 0 ? (
                            <span className="text-xs font-semibold text-[#EF4444] tabular-nums shrink-0">
                              ×{addedCount}
                            </span>
                          ) : (
                            <Plus size={18} strokeWidth={1.75} className="text-[#D4D4D8] shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {items.length === 0 ? (
              <div className="card-elevated border-dashed rounded-2xl p-5 text-center text-sm text-[#A1A1AA]">
                В шаблоне пока нет упражнений. Нажми «Добавить» выше.
              </div>
            ) : (
              <div className="space-y-2.5">
                {items.map((item, idx) => {
                  const def = exerciseMap.get(item.exerciseId);
                  return (
                    <div
                      key={`${item.exerciseId}-${idx}`}
                      className="card-elevated rounded-2xl p-3 space-y-3"
                    >
                      <div className="flex items-center gap-2.5">
                        {def ? (
                          <ExerciseIllustration
                            pose={def.pose}
                            exerciseId={def.id}
                            imageUrl={def.imageUrl}
                            primaryMuscles={def.primaryMuscles}
                            secondaryMuscles={def.secondaryMuscles}
                            size="sm"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-[#1B1B21] border border-[#26262E] shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-[#F4F4F5] line-clamp-2 leading-snug">
                            {def ? def.name : 'Удалённое упражнение'}
                          </div>
                          <div className="text-xs text-[#A1A1AA] tabular-nums">
                            Позиция {idx + 1}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMove(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Переместить выше"
                            className="btn-tactile-secondary min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#D4D4D8] disabled:opacity-30"
                          >
                            <ArrowUp size={16} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMove(idx, 1)}
                            disabled={idx === items.length - 1}
                            aria-label="Переместить ниже"
                            className="btn-tactile-secondary min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#D4D4D8] disabled:opacity-30"
                          >
                            <ArrowDown size={16} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemove(idx)}
                            aria-label="Убрать из шаблона"
                            className="btn-tactile-secondary min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#EF4444]"
                          >
                            <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <span className="block text-xs font-medium text-[#A1A1AA]">
                            Рабочих подходов
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label="Уменьшить число подходов"
                              onClick={() =>
                                handleUpdateItem(idx, {
                                  targetSets: Math.max(1, item.targetSets - 1),
                                })
                              }
                              className="btn-tactile-secondary min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center"
                            >
                              <Minus size={16} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                            <div className="card-inset flex-1 min-h-[44px] rounded-xl flex items-center justify-center text-sm font-semibold text-[#F4F4F5] tabular-nums">
                              {item.targetSets}
                            </div>
                            <button
                              type="button"
                              aria-label="Увеличить число подходов"
                              onClick={() =>
                                handleUpdateItem(idx, {
                                  targetSets: Math.min(10, item.targetSets + 1),
                                })
                              }
                              className="btn-tactile-secondary min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center"
                            >
                              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label htmlFor={`tpl-reps-${idx}`} className="block text-xs font-medium text-[#A1A1AA]">
                            Целевые повторения
                          </label>
                          <input
                            id={`tpl-reps-${idx}`}
                            type="text"
                            value={item.targetRepsHint}
                            onChange={(e) =>
                              handleUpdateItem(idx, {
                                targetRepsHint: e.target.value,
                              })
                            }
                            placeholder="6–8"
                            className="card-inset w-full min-h-[44px] px-3 rounded-xl text-base text-[#F4F4F5] placeholder:text-[#A1A1AA] tabular-nums focus:outline-none focus:border-[#EF4444]"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="block text-xs font-medium text-[#A1A1AA]">
                          Целевой RIR (запас повторений)
                        </span>
                        <div className="grid grid-cols-5 gap-1.5">
                          {RIR_VALUES.map((rir) => {
                            const active = item.targetRir === rir;
                            return (
                              <button
                                key={rir}
                                type="button"
                                aria-pressed={active}
                                onClick={() => handleUpdateItem(idx, { targetRir: rir })}
                                className={`min-h-[44px] rounded-xl text-xs font-semibold tabular-nums ${
                                  active ? 'btn-tactile-primary' : 'btn-tactile-secondary text-[#A1A1AA]'
                                }`}
                              >
                                {rir === 4 ? '4+' : rir}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-2 safe-bottom">
            <button type="submit" className="btn-tactile-primary w-full min-h-[48px] rounded-xl text-sm font-semibold">
              {isBuiltInSource ? 'Сохранить как свой шаблон' : 'Сохранить шаблон'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
