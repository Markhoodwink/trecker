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
    expect(bodyText).not.toMatch(/сон и восстановление/i);
    expect(bodyText).toContain('Самочувствие сегодня');
    expect(bodyText).toContain('Цикл и накопление');

    // Реальная 3D-карта тела подключена и имеет <clipPath> без SVG-размытий
    expect(container.querySelector('img[src="/body-map-base.png"]')).not.toBeNull();
    expect(container.querySelector('clipPath')).not.toBeNull();
    expect(container.querySelector('feGaussianBlur')).toBeNull();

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

    // Все иллюстрации упражнений в списке используют лёгкие статичные постеры /exercises/posters/
    const exerciseImgs = Array.from(container.querySelectorAll('img')).filter((img) =>
      img.getAttribute('src')?.startsWith('/exercises/posters/'),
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

    // Тап по карточке упражнения открывает шторку техники с живым GIF (не постером)
    const benchCard = Array.from(container.querySelectorAll('div[role="button"]')).find((el) =>
      el.textContent?.includes('Жим штанги лёжа'),
    ) as HTMLDivElement;
    expect(benchCard).toBeDefined();

    await act(async () => {
      benchCard.click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Ещё нет записей по этому упражнению');
    const detailImgSrc = dialog?.querySelector('img')?.getAttribute('src') ?? '';
    expect(detailImgSrc).toMatch(/^\/exercises\/[^/]+\.gif$/);
    expect(detailImgSrc).not.toContain('/posters/');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('3D-карта тела показывает подсказку, открывает разбор мышцы и запускает подходящий шаблон', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });

    expect(container.textContent).toContain('Нажми на мышцу для разбора');

    const chestZone = container.querySelector('g[role="button"][aria-label^="Грудь —"]') as SVGGElement;
    expect(chestZone).not.toBeNull();

    await act(async () => {
      chestZone.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const sheet = container.querySelector('[role="dialog"]');
    expect(sheet).not.toBeNull();
    expect(sheet?.textContent).toContain('Грудь');

    const trainBtn = Array.from(sheet?.querySelectorAll('button') ?? []).find((btn) =>
      btn.textContent?.includes('Тренировать:'),
    ) as HTMLButtonElement;
    expect(trainBtn).toBeDefined();
    expect(trainBtn.textContent).toContain('Грудь и трицепс');

    await act(async () => {
      trainBtn.click();
    });

    const workoutTab = Array.from(
      container.querySelectorAll('nav[aria-label="Основная навигация"] button'),
    ).find((btn) => btn.textContent?.trim() === 'Тренировка');
    expect(workoutTab?.getAttribute('aria-current')).toBe('page');
    const titleInput = container.querySelector('#workout-title-input') as HTMLInputElement;
    expect(titleInput?.value).toBe('Грудь и трицепс');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('в активной тренировке сворачивает и разворачивает упражнение без потери введённых значений', async () => {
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

    // Запускаем первый шаблон (Грудь и трицепс)
    const startBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Начать',
    ) as HTMLButtonElement;
    expect(startBtn).toBeDefined();

    await act(async () => {
      startBtn.click();
    });

    const firstArticle = container.querySelector('article') as HTMLElement;
    expect(firstArticle).not.toBeNull();

    // Увеличиваем вес и отмечаем первый подход выполненным
    const increaseWeightBtn = firstArticle.querySelector(
      'button[aria-label^="Увеличить вес"]',
    ) as HTMLButtonElement;
    expect(increaseWeightBtn).not.toBeNull();

    await act(async () => {
      increaseWeightBtn.click();
    });

    const weightInputBefore = firstArticle.querySelector(
      'input[aria-label^="Вес"]',
    ) as HTMLInputElement;
    expect(weightInputBefore).not.toBeNull();
    const enteredWeight = weightInputBefore.value;
    expect(Number(enteredWeight)).toBeGreaterThan(0);

    const completeSetBtn = firstArticle.querySelector(
      'button[aria-label="Отметить подход выполненным"]',
    ) as HTMLButtonElement;
    expect(completeSetBtn).not.toBeNull();

    await act(async () => {
      completeSetBtn.click();
    });

    // Сворачиваем упражнение
    const collapseBtn = firstArticle.querySelector(
      'button[aria-label="Свернуть упражнение"]',
    ) as HTMLButtonElement;
    expect(collapseBtn).not.toBeNull();
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('true');

    await act(async () => {
      collapseBtn.click();
    });

    const collapsedArticle = container.querySelector('article') as HTMLElement;
    expect(collapsedArticle.querySelector('input[aria-label^="Вес"]')).toBeNull();
    expect(collapsedArticle.textContent).toContain('Выполнено 1/');
    expect(collapsedArticle.textContent).toContain(`${enteredWeight} кг ×`);

    const expandBtn = collapsedArticle.querySelector(
      'button[aria-label="Развернуть упражнение"]',
    ) as HTMLButtonElement;
    expect(expandBtn).not.toBeNull();
    expect(expandBtn.getAttribute('aria-expanded')).toBe('false');

    // Разворачиваем обратно и проверяем, что введённый вес сохранился
    await act(async () => {
      expandBtn.click();
    });

    const expandedArticle = container.querySelector('article') as HTMLElement;
    const weightInputAfter = expandedArticle.querySelector(
      'input[aria-label^="Вес"]',
    ) as HTMLInputElement;
    expect(weightInputAfter).not.toBeNull();
    expect(weightInputAfter.value).toBe(enteredWeight);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('в «Базе» фильтр «Ноги» показывает упражнения на ноги, скрывает верх тела и сохраняет отдельные мышцы ног', async () => {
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

    const filterButtons = Array.from(
      container.querySelectorAll('[aria-label="Фильтр по группам мышц"] button'),
    ) as HTMLButtonElement[];
    const filterLabels = filterButtons.map((btn) => btn.textContent?.trim());

    expect(filterLabels).toContain('Ноги');
    expect(filterLabels).toContain('Квадрицепс');
    expect(filterLabels).toContain('Икры');

    const legsBtn = filterButtons.find((btn) => btn.textContent?.trim() === 'Ноги') as HTMLButtonElement;
    expect(legsBtn).toBeDefined();

    await act(async () => {
      legsBtn.click();
    });

    const text = container.textContent ?? '';
    expect(text).toContain('Разгибание ног в тренажёре');
    expect(text).toContain('Приседания со штангой на спине');
    expect(text).not.toContain('Жим штанги лёжа');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('выбор цели периода «Ноги» обновляет карточку на Обзоре, поднимает шаблон ног в Тренировке и возвращается к «Поддержание»', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });

    expect(container.textContent).toContain('Цель периода · Поддержание');

    const pickFocusBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Выбрать акцент',
    ) as HTMLButtonElement;
    expect(pickFocusBtn).toBeDefined();

    await act(async () => {
      pickFocusBtn.click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();

    const focusModeBtn = Array.from(dialog?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.trim() === 'Акцент на период',
    ) as HTMLButtonElement;
    await act(async () => {
      focusModeBtn.click();
    });

    const legsTargetBtn = Array.from(dialog?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.trim() === 'Ноги',
    ) as HTMLButtonElement;
    await act(async () => {
      legsTargetBtn.click();
    });

    const applyBtn = Array.from(dialog?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.trim() === 'Применить цель',
    ) as HTMLButtonElement;
    await act(async () => {
      applyBtn.click();
    });

    expect(container.textContent).toContain('Акцент: Ноги');
    expect(container.textContent).toContain('Приоритет периода — ноги');

    // Переходим на вкладку «Тренировка»: шаблон ног должен быть отмечен «Под цель» и быть первым
    const workoutTab = Array.from(
      container.querySelectorAll('nav[aria-label="Основная навигация"] button'),
    ).find((btn) => btn.textContent?.trim() === 'Тренировка') as HTMLButtonElement;
    await act(async () => {
      workoutTab.click();
    });

    const firstTemplateCard = container.querySelector('article');
    expect(firstTemplateCard?.textContent).toContain('Под цель');
    expect(firstTemplateCard?.textContent?.toLowerCase()).toContain('ног');

    // Возвращаемся на «Обзор» и сбрасываем обратно в «Поддержание»
    const overviewTab = Array.from(
      container.querySelectorAll('nav[aria-label="Основная навигация"] button'),
    ).find((btn) => btn.textContent?.trim() === 'Обзор') as HTMLButtonElement;
    await act(async () => {
      overviewTab.click();
    });

    const editFocusBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Изменить',
    ) as HTMLButtonElement;
    await act(async () => {
      editFocusBtn.click();
    });

    const dialog2 = container.querySelector('[role="dialog"]');
    const maintBtn = Array.from(dialog2?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.trim() === 'Поддержание',
    ) as HTMLButtonElement;
    await act(async () => {
      maintBtn.click();
    });
    const applyBtn2 = Array.from(dialog2?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.trim() === 'Применить цель',
    ) as HTMLButtonElement;
    await act(async () => {
      applyBtn2.click();
    });

    expect(container.textContent).toContain('Цель периода · Поддержание');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('в «База → Настройки» показывает код профиля TRK-XXXX-XXXX и позволяет подключить другой код', async () => {
    fetchMock.mockImplementation(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.includes('/api/profile/check')) {
        return new Response(
          JSON.stringify({ ok: true, exists: true, workoutsCount: 2 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (target.includes('/api/sync/bootstrap')) {
        return new Response(
          JSON.stringify({
            version: 1,
            updatedAt: '2026-12-27T12:00:00.000Z',
            workouts: [],
            customExercises: [],
            templates: [],
            sleepEntries: [],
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

    const libraryTab = Array.from(
      container.querySelectorAll('nav[aria-label="Основная навигация"] button'),
    ).find((btn) => btn.textContent?.trim() === 'База') as HTMLButtonElement;
    await act(async () => {
      libraryTab.click();
    });

    const settingsTab = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Настройки',
    ) as HTMLButtonElement;
    await act(async () => {
      settingsTab.click();
    });

    const codeEl = container.querySelector('[data-testid="active-sync-code"]');
    expect(codeEl?.textContent?.trim()).toMatch(
      /^TRK-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/,
    );

    const input = container.querySelector(
      '#switch-sync-code-input',
    ) as HTMLInputElement;
    expect(input).not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(input, 'TRK-NEWW-2233');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const checkBtn = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Проверить и подключить'),
    ) as HTMLButtonElement;
    await act(async () => {
      checkBtn.click();
    });

    expect(container.textContent).toContain('найден профиль (тренировок: 2)');

    const loadBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Загрузить профиль',
    ) as HTMLButtonElement;
    await act(async () => {
      loadBtn.click();
    });

    expect(
      container.querySelector('[data-testid="active-sync-code"]')?.textContent?.trim(),
    ).toBe('TRK-NEWW-2233');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('ежедневное самочувствие сохраняется через модалку и отображается на Обзоре', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });

    const checkInCard = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Самочувствие сегодня'),
    ) as HTMLButtonElement;
    expect(checkInCard).toBeDefined();

    await act(async () => {
      checkInCard.click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Силы сегодня');

    const saveBtn = Array.from(dialog?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.trim() === 'Сохранить',
    ) as HTMLButtonElement;
    expect(saveBtn).toBeDefined();

    await act(async () => {
      saveBtn.click();
    });

    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.textContent).toContain('Силы 3/5');
    expect(container.textContent).toContain('Изменить');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('История открывается на месячном календаре, показывает день с тренировкой и переходит в Анализ', async () => {
    const now = new Date();
    const seededIso = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      10,
      0,
      0,
    ).toISOString();

    window.localStorage.setItem(
      'trecker.snapshot.v1',
      JSON.stringify({
        version: 1,
        updatedAt: seededIso,
        workouts: [
          {
            id: 'w-cal-1',
            title: 'Силовой низ',
            startedAt: seededIso,
            finishedAt: seededIso,
            updatedAt: seededIso,
            feedback: {
              energyLevel: 4,
              sessionFeel: 4,
              bodyReadiness: 3,
              note: 'Шло уверенно',
              submittedAt: seededIso,
            },
            exercises: [
              {
                id: 'ex-cal-1',
                exerciseId: 'barbell-back-squat',
                sets: [
                  {
                    id: 's-1',
                    weightKg: 100,
                    reps: 8,
                    rir: 1,
                    isWarmup: false,
                    completed: true,
                  },
                  {
                    id: 's-2',
                    weightKg: 100,
                    reps: 8,
                    rir: 1,
                    isWarmup: false,
                    completed: true,
                  },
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

    // Переходим с Обзора прямо в Анализ через карточку «Цикл и накопление»
    const analysisJumpBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Анализ',
    ) as HTMLButtonElement;
    expect(analysisJumpBtn).toBeDefined();

    await act(async () => {
      analysisJumpBtn.click();
    });

    expect(container.textContent).toContain('Нагрузка по неделям');
    expect(container.textContent).toContain('Прогресс по упражнению');

    // Переключаемся на вкладку «Календарь» (и проверяем, что тренировка видна в выбранном дне)
    const calendarBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Календарь',
    ) as HTMLButtonElement;
    await act(async () => {
      calendarBtn.click();
    });

    expect(container.textContent).toContain('Силовой низ');
    expect(container.textContent).toContain('Шло уверенно');

    // Переключаем выбор на другой день текущего месяца: у сегодняшнего дня нет красной рамки и красной точки
    const otherDayBtn = Array.from(
      container.querySelectorAll('[role="group"][aria-label^="Календарь за"] button'),
    ).find(
      (btn) =>
        !btn.className.includes('opacity-35') &&
        !(btn.getAttribute('aria-label') ?? '').includes('сегодня'),
    ) as HTMLButtonElement;
    expect(otherDayBtn).toBeDefined();
    await act(async () => {
      otherDayBtn.click();
    });
    const todayBtn = container.querySelector(
      '[role="group"][aria-label^="Календарь за"] button[aria-label*="сегодня"]',
    ) as HTMLButtonElement;
    expect(todayBtn).not.toBeNull();
    expect(todayBtn.className).not.toContain('ring-[#EF4444]');
    expect(todayBtn.querySelector('[class*="bg-[#EF4444]"]')).toBeNull();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('завершение тренировки открывает опрос ощущений с кнопками Сохранить и Пропустить', async () => {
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

    const startBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Начать',
    ) as HTMLButtonElement;
    await act(async () => {
      startBtn.click();
    });

    const completeSetBtn = container.querySelector(
      'button[aria-label="Отметить подход выполненным"]',
    ) as HTMLButtonElement;
    await act(async () => {
      completeSetBtn.click();
    });

    const finishBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Завершить тренировку',
    ) as HTMLButtonElement;
    await act(async () => {
      finishBtn.click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Как прошла');
    expect(dialog?.textContent).toContain('Сохранить');
    expect(dialog?.textContent).toContain('Пропустить');

    const skipBtn = Array.from(dialog?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.trim() === 'Пропустить',
    ) as HTMLButtonElement;
    await act(async () => {
      skipBtn.click();
    });

    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.textContent).toContain('Тренировка сохранена');
    expect(container.textContent).toContain('Оценить ощущения');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('избранное упражнение закрепляется наверху выбора и фильтруется по чипу «Избранное»', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });

    // Открываем Базу и добавляем последнее упражнение (через поиск) в избранное
    const libraryTab = Array.from(
      container.querySelectorAll('nav[aria-label="Основная навигация"] button'),
    ).find((btn) => btn.textContent?.trim() === 'База') as HTMLButtonElement;
    await act(async () => {
      libraryTab.click();
    });

    const searchInput = container.querySelector(
      'input[placeholder="Поиск по базе"]',
    ) as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(searchInput, 'Ягодичный мост');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const starBtn = container.querySelector(
      'button[aria-label="В избранное"]',
    ) as HTMLButtonElement;
    expect(starBtn).toBeDefined();
    await act(async () => {
      starBtn.click();
    });

    // Открываем пустую тренировку и ExercisePickerModal
    const workoutTab = Array.from(
      container.querySelectorAll('nav[aria-label="Основная навигация"] button'),
    ).find((btn) => btn.textContent?.trim() === 'Тренировка') as HTMLButtonElement;
    await act(async () => {
      workoutTab.click();
    });

    const emptyWorkoutBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.includes('Пустая тренировка'),
    ) as HTMLButtonElement;
    await act(async () => {
      emptyWorkoutBtn.click();
    });

    const addExBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.includes('Добавить упражнение'),
    ) as HTMLButtonElement;
    await act(async () => {
      addExBtn.click();
    });

    const pickerDialog = container.querySelector('[role="dialog"]');
    expect(pickerDialog).not.toBeNull();
    expect(pickerDialog?.textContent).toContain('Избранное (1)');
    expect(pickerDialog?.textContent).toContain('Остальные');

    const favTab = Array.from(
      pickerDialog?.querySelectorAll('button[role="tab"]') ?? [],
    ).find((btn) => btn.textContent?.includes('Избранное')) as HTMLButtonElement;
    await act(async () => {
      favTab.click();
    });

    expect(pickerDialog?.textContent).toContain('Ягодичный мост');
    expect(pickerDialog?.textContent).not.toContain('Жим штанги лёжа');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('живая нагрузка на BodyMap обновляется по выполненным рабочим подходам до завершения тренировки', async () => {
    const nowIso = new Date().toISOString();
    window.localStorage.setItem(
      'trecker.draft.v1',
      JSON.stringify({
        id: 'draft-live-1',
        title: 'Ноги плечи',
        startedAt: nowIso,
        notes: '',
        exercises: [
          {
            id: 'entry-leg-ext',
            exerciseId: 'leg-extension',
            sets: [
              { id: 'w1', weightKg: 30, reps: 12, rir: 4, isWarmup: true, completed: true },
              { id: 'u1', weightKg: 54, reps: 9, rir: 1, isWarmup: false, completed: false },
            ],
          },
        ],
      }),
    );

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => { root.render(<App />); });

    // Разминка и неотмеченный подход не должны нагружать квадрицепс
    expect(container.querySelector('g[role="button"][aria-label^="Квадрицепс — Давно не было"]')).not.toBeNull();
    expect(container.textContent).toContain('Готовность 100%');

    // Переходим в Тренировку и отмечаем рабочий подход выполненным
    const getTab = (label: string) =>
      Array.from(container.querySelectorAll('nav[aria-label="Основная навигация"] button')).find(
        (b) => b.textContent?.trim() === label,
      ) as HTMLButtonElement;

    await act(async () => { getTab('Тренировка').click(); });
    const completeBtns = Array.from(container.querySelectorAll('button[aria-label="Отметить подход выполненным"]')) as HTMLButtonElement[];
    expect(completeBtns.length).toBeGreaterThanOrEqual(1);
    await act(async () => { completeBtns[0].click(); });

    // Возвращаемся на Обзор: квадрицепс загружен, двухслойный blend внутри clipPath без blur
    await act(async () => { getTab('Обзор').click(); });
    const quadsZone = container.querySelector('g[role="button"][aria-label^="Квадрицепс —"]') as SVGGElement;
    expect(quadsZone.getAttribute('aria-label')).not.toContain('Давно не было');
    const multiplySvg = container.querySelector('svg[data-blend-layer="multiply"]') as SVGSVGElement | null;
    const colorSvg = container.querySelector('svg[data-blend-layer="color"]') as SVGSVGElement | null;
    expect(multiplySvg).not.toBeNull();
    expect(colorSvg).not.toBeNull();
    expect(multiplySvg?.style.mixBlendMode).toBe('multiply');
    expect(colorSvg?.style.mixBlendMode).toBe('color');
    expect(multiplySvg?.querySelector('[clip-path] [data-muscle="quads"]')).not.toBeNull();
    expect(colorSvg?.querySelector('[clip-path] [data-muscle="quads"]')).not.toBeNull();
    expect(container.querySelector('feGaussianBlur')).toBeNull();
    expect(container.textContent).not.toContain('Готовность 100%');
    expect(container.textContent).toContain('0 трен. / 7 дн.');
    expect(container.textContent).toContain('Выполнено 1 раб. подх.');

    // Открываем MuscleDetailSheet и проверяем примечание про текущую тренировку
    await act(async () => { quadsZone.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain('Учтены выполненные подходы текущей тренировки (+1)');

    await act(async () => { root.unmount(); });
    container.remove();
  });

  it('сохраняет свёрнутое состояние упражнения при переключении вкладок и перезапуске', async () => {
    const nowIso = new Date().toISOString();
    window.localStorage.setItem(
      'trecker.draft.v1',
      JSON.stringify({
        id: 'draft-collapse-1',
        title: 'Ноги плечи',
        startedAt: nowIso,
        notes: '',
        exercises: [
          {
            id: 'entry-collapse-ext',
            exerciseId: 'leg-extension',
            sets: [{ id: 's1', weightKg: 54, reps: 9, rir: 4, isWarmup: false, completed: true }],
          },
        ],
      }),
    );

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => { root.render(<App />); });

    const getTab = (label: string) =>
      Array.from(container.querySelectorAll('nav[aria-label="Основная навигация"] button')).find(
        (b) => b.textContent?.trim() === label,
      ) as HTMLButtonElement;

    await act(async () => { getTab('Тренировка').click(); });
    const collapseBtn = container.querySelector('button[aria-label="Свернуть упражнение"]') as HTMLButtonElement;
    await act(async () => { collapseBtn.click(); });
    expect(container.querySelector('input[aria-label^="Вес"]')).toBeNull();
    expect(window.localStorage.getItem('trecker_workout_collapsed_v1')).toContain('entry-collapse-ext');

    // Переключение на Обзор и обратно сохраняет свёрнутое состояние
    await act(async () => { getTab('Обзор').click(); });
    await act(async () => { getTab('Тренировка').click(); });
    expect(container.querySelector('input[aria-label^="Вес"]')).toBeNull();
    expect(container.querySelector('button[aria-label="Развернуть упражнение"]')).not.toBeNull();

    await act(async () => { root.unmount(); });

    // Повторное монтирование восстанавливает свёрнутое состояние из localStorage
    const root2 = createRoot(container);
    await act(async () => { root2.render(<App />); });
    const getTab2 = (label: string) =>
      Array.from(container.querySelectorAll('nav[aria-label="Основная навигация"] button')).find(
        (b) => b.textContent?.trim() === label,
      ) as HTMLButtonElement;
    await act(async () => { getTab2('Тренировка').click(); });
    expect(container.querySelector('input[aria-label^="Вес"]')).toBeNull();
    expect(container.querySelector('button[aria-label="Развернуть упражнение"]')).not.toBeNull();

    await act(async () => { root2.unmount(); });
    container.remove();
  });
});
