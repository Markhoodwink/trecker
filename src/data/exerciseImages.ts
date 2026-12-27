/**
 * Реестр встроенных изображений упражнений.
 * Для подключения локального пакета картинок достаточно положить файлы
 * по пути `/exercises/<id>.webp` в `public/exercises/` и зарегистрировать
 * здесь пару `exerciseId: '/exercises/<id>.webp'`.
 */
export const BUILT_IN_EXERCISE_IMAGES: Partial<Record<string, string>> = {};

export function resolveExerciseImageUrl(
  exerciseId?: string,
  customImageUrl?: string,
): string | null {
  const trimmedCustom = customImageUrl?.trim();
  if (trimmedCustom) {
    return trimmedCustom;
  }
  if (exerciseId) {
    const builtIn = BUILT_IN_EXERCISE_IMAGES[exerciseId];
    if (builtIn) {
      return builtIn;
    }
  }
  return null;
}
