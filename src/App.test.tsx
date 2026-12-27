// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import App from './App';

describe('App shell', () => {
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

  it('рендерит 4 вкладки без экрана входа и без таймеров', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });

    const navButtons = Array.from(
      container.querySelectorAll('nav[aria-label="Основная навигация"] button'),
    ).map((btn) => btn.textContent?.trim());

    expect(navButtons).toEqual(['Обзор', 'Тренировка', 'История', 'База']);

    const bodyText = container.textContent ?? '';
    expect(bodyText).not.toMatch(/пароль|войти|авторизация/i);
    expect(bodyText).not.toMatch(/таймер|секундомер|отдых между/i);
    expect(bodyText).not.toMatch(/калори|fatsecret|питани/i);
    expect(bodyText).toContain('Тренировки');
    expect(bodyText).toContain('Подходы');
    expect(bodyText).toContain('Тоннаж');
    expect(bodyText).toContain('Спереди');
    expect(bodyText).toContain('Сзади');
    expect(bodyText).toContain('Восстанавливается');
    expect(bodyText).toContain('Сон и восстановление');

    // Реальная 3D-карта тела подключена
    expect(container.querySelector('img[src="/body-map-base.png"]')).not.toBeNull();

    // Не показываем фейковые серии, XP или цифры из макета при пустом журнале
    expect(bodyText).not.toMatch(/нед\. подряд/i);
    expect(bodyText).not.toMatch(/\bXP\b/i);
    expect(bodyText).not.toContain('14.8 т');
    expect(bodyText).not.toContain('Уровень 4');
    expect(bodyText).not.toContain('7 дней подряд');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('вкладка «Тренировка» показывает hero-кнопку, шаблоны и не содержит таймеров/длительности', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });

    const workoutTab = Array.from(
      container.querySelectorAll('nav[aria-label="Основная навигация"] button'),
    ).find((btn) => btn.textContent?.trim() === 'Тренировка') as HTMLButtonElement;

    await act(async () => {
      workoutTab.click();
    });

    const text = container.textContent ?? '';
    expect(text).toContain('Пустая тренировка');
    expect(text).toContain('Начни с чистого листа или выбери готовый шаблон');
    expect(text).toContain('Начать');
    expect(text).toContain('Грудь и трицепс');
    expect(text).not.toMatch(/\d+\s*мин/i);
    expect(text).not.toMatch(/таймер|секундомер/i);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('вкладка «База» рендерит компактную панель поиска и кнопку «Своё»', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });

    const libraryTab = Array.from(
      container.querySelectorAll('nav[aria-label="Основная навигация"] button'),
    ).find((btn) => btn.textContent?.trim() === 'База') as HTMLButtonElement;

    await act(async () => {
      libraryTab.click();
    });

    const text = container.textContent ?? '';
    expect(container.querySelector('input[placeholder="Поиск по базе"]')).not.toBeNull();
    expect(text).toContain('Своё');
    expect(text).toContain('Жим штанги лёжа');
    expect(text).toContain('Болгарские выпады с гантелями');

    // Все иллюстрации упражнений указывают на локальные файлы в /exercises/
    const exerciseImgs = Array.from(container.querySelectorAll('img')).filter((img) =>
      img.getAttribute('src')?.startsWith('/exercises/'),
    );
    expect(exerciseImgs.length).toBeGreaterThanOrEqual(60);

    // Регрессия: в карточке «Гиперэкстензия» тег «Свой вес» не дублируется
    const hyperCard = Array.from(container.querySelectorAll('div')).find(
      (el) =>
        el.className.includes('rounded-2xl') &&
        el.textContent?.includes('Гиперэкстензия'),
    );
    expect(hyperCard).toBeDefined();
    const ownWeightMatches = hyperCard?.textContent?.match(/Свой вес/g) ?? [];
    expect(ownWeightMatches).toHaveLength(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
