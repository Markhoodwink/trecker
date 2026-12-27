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
    expect(bodyText).toContain('Спереди');
    expect(bodyText).toContain('Сзади');
    expect(bodyText).toContain('Сон и восстановление');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
