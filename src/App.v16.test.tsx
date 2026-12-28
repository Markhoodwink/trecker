// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import App from './App';
import { getTodayDateKey } from './lib/format';

function getNavTab(container: HTMLElement, label: string): HTMLButtonElement {
  return Array.from(
    container.querySelectorAll('nav[aria-label="Основная навигация"] button'),
  ).find((b) => b.textContent?.trim() === label) as HTMLButtonElement;
}

describe('App v1.6.0 features', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('позволяет добавить тренировку на прошлую дату через календарь и сохраняет её на эту дату', async () => {
    const now = new Date();
    const pastDayNum = now.getDate() > 2 ? 2 : 1;
    const expectedDateKey = getTodayDateKey(
      new Date(now.getFullYear(), now.getMonth(), pastDayNum),
    );

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });

    await act(async () => {
      getNavTab(container, 'История').click();
    });

    const pastDayBtn = Array.from(
      container.querySelectorAll('[role="group"][aria-label^="Календарь за"] button'),
    ).find(
      (btn) =>
        !btn.className.includes('opacity-35') &&
        btn.textContent?.trim() === String(pastDayNum),
    ) as HTMLButtonElement;
    expect(pastDayBtn).toBeDefined();

    await act(async () => {
      pastDayBtn.click();
    });

    const addWorkoutBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Тренировка',
    ) as HTMLButtonElement;
    expect(addWorkoutBtn).toBeDefined();
    await act(async () => {
      addWorkoutBtn.click();
    });

    const emptyBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Пустая тренировка',
    ) as HTMLButtonElement;
    expect(emptyBtn).toBeDefined();
    await act(async () => {
      emptyBtn.click();
    });

    const dateInput = container.querySelector('#workout-date-input') as HTMLInputElement;
    expect(dateInput).not.toBeNull();
    expect(dateInput.value).toBe(expectedDateKey);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('экспорт статистики для ИИ в «История → Анализ» копирует Markdown-отчёт', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const seededIso = new Date().toISOString();
    window.localStorage.setItem(
      'trecker.snapshot.v1',
      JSON.stringify({
        version: 1,
        updatedAt: seededIso,
        workouts: [
          {
            id: 'w-ai-1',
            title: 'Тренировка для ИИ',
            startedAt: seededIso,
            finishedAt: seededIso,
            updatedAt: seededIso,
            exercises: [
              {
                id: 'ex-ai-1',
                exerciseId: 'incline-dumbbell-curl',
                sets: [
                  { id: 's1', weightKg: 14, reps: 10, rir: 2, isWarmup: false, completed: true },
                ],
              },
            ],
          },
        ],
        customExercises: [],
        templates: [],
        dailyCheckIns: [],
      }),
    );

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });

    await act(async () => {
      getNavTab(container, 'История').click();
    });
    const analysisTab = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Анализ',
    ) as HTMLButtonElement;
    await act(async () => {
      analysisTab.click();
    });

    expect(container.textContent).toContain('Экспорт статистики для ИИ');
    expect(container.textContent).toContain('В периоде: 1 трен.');

    const copyBtn = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Скопировать'),
    ) as HTMLButtonElement;
    await act(async () => {
      copyBtn.click();
    });

    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = String(writeText.mock.calls[0]?.[0] ?? '');
    expect(copied).toContain('Тренировка для ИИ');
    expect(copied).toContain('Сгибание рук с гантелями стоя');
    expect(container.textContent).toContain('Скопировано');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('кнопка «Проверить обновления» в «База → Настройки» показывает новый релиз GitHub', async () => {
    fetchMock.mockImplementation(async (url: string | URL | Request) => {
      if (String(url).includes('api.github.com/repos/Markhoodwink/trecker/releases/latest')) {
        return new Response(
          JSON.stringify({
            tag_name: 'v9.9.9',
            html_url: 'https://github.com/Markhoodwink/trecker/releases/tag/v9.9.9',
            published_at: '2026-12-28T15:00:00Z',
            body: 'Тестовый релиз',
            assets: [
              {
                name: 'trecker-v9.9.9-android.apk',
                browser_download_url:
                  'https://github.com/Markhoodwink/trecker/releases/download/v9.9.9/trecker-v9.9.9-android.apk',
                size: 6_291_456,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return Promise.reject(new TypeError('offline'));
    });

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });

    await act(async () => {
      getNavTab(container, 'База').click();
    });
    const settingsTab = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Настройки',
    ) as HTMLButtonElement;
    await act(async () => {
      settingsTab.click();
    });

    const checkBtn = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Проверить обновления'),
    ) as HTMLButtonElement;
    expect(checkBtn).toBeDefined();

    await act(async () => {
      checkBtn.click();
    });

    expect(container.textContent).toContain('Доступна версия v9.9.9');
    expect(container.textContent).toContain('Скачать обновление (APK)');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
