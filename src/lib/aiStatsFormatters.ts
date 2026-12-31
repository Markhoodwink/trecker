import { formatDateRu, formatTonnageKg, formatWeightKg } from './format';
import type {
  AiExportFormat,
  AiExportRange,
  AiExportRirDistribution,
  AiStatsExportPayload,
} from './aiStatsExport';

function formatDeltaNumber(value: number | null, suffix = ''): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${Math.abs(value)}${suffix}`;
}

function formatRirHistogram(dist: AiExportRirDistribution): string {
  return `RIR 0: ${dist.rir0} · RIR 1: ${dist.rir1} · RIR 2: ${dist.rir2} · RIR 3: ${dist.rir3} · RIR 4+: ${dist.rir4Plus}`;
}

export function formatAiStatsMarkdown(payload: AiStatsExportPayload): string {
  const { summary, frequency, previousPeriodComparison, subjectiveSummary } = payload;
  const lines: string[] = [
    `# Отчёт по тренировкам (${payload.period.labelRu})`,
    `Сформировано: ${formatDateRu(payload.generatedAt)} · Трекер v${payload.analyticsConfig.appVersion}`,
    '',
    '## Сводка периода',
    `- Тренировок: ${summary.workoutsCount} (лёгкие: ${summary.lightCount}, средние: ${summary.mediumCount}, тяжёлые: ${summary.heavyCount})`,
    `- Рабочих подходов (без разминки): ${summary.workingSets} (разминок: ${summary.warmupSetsCount}, авто-подводящих: ${summary.autoFeederSetsCount}, незавершённых: ${summary.incompleteSetsCount})`,
    `- Рабочий тоннаж: ${formatTonnageKg(summary.tonnageKg)}`,
    `- Средний RIR: ${summary.avgRir !== null ? summary.avgRir.toFixed(1) : '—'} · близко к отказу (RIR ≤ 1): ${summary.nearFailureSets}`,
    `- Распределение RIR: ${formatRirHistogram(summary.rirDistribution)}`,
    `- Личных рекордов (PR): ${summary.personalRecordsCount} · Отметок самочувствия: ${summary.checkInsCount}`,
    `- Частота: ${frequency.workoutsPerWeek} трен./нед. за ${frequency.periodDays} дн.` +
      (frequency.avgDaysBetweenWorkouts !== null
        ? ` · пауза между сессиями: ср. ${frequency.avgDaysBetweenWorkouts} дн. (мин. ${frequency.minDaysBetweenWorkouts}, макс. ${frequency.maxGapDays})`
        : ''),
  ];

  if (previousPeriodComparison) {
    lines.push(
      `- Сравнение с прошлым аналогичным периодом (${previousPeriodComparison.labelRu}): ` +
        `тренировки ${previousPeriodComparison.workoutsCount} → ${summary.workoutsCount} (${formatDeltaNumber(previousPeriodComparison.workoutsDeltaPct, '%')}), ` +
        `подходы ${previousPeriodComparison.workingSets} → ${summary.workingSets} (${formatDeltaNumber(previousPeriodComparison.setsDeltaPct, '%')}), ` +
        `тоннаж ${formatTonnageKg(previousPeriodComparison.tonnageKg)} → ${formatTonnageKg(summary.tonnageKg)} (${formatDeltaNumber(previousPeriodComparison.tonnageDeltaPct, '%')})`,
    );
  }

  if (payload.focusGoal) {
    const fg = payload.focusGoal;
    const targetPart = fg.weeklySetTarget
      ? ` · за 7 дн.: ${fg.workingSets7d}/${fg.weeklySetTarget} подх. (${fg.completionPct}%, осталось ${fg.remainingSets})`
      : '';
    const daysPart = fg.daysRemaining !== null
      ? fg.isExpired
        ? ' · период завершён'
        : ` · осталось ${fg.daysRemaining} дн.`
      : '';
    lines.push(`- Акцент периода: ${fg.targetLabelRu}${targetPart}${daysPart}`);
  }

  lines.push(
    '',
    '## Субъективное восстановление',
    `- Чек-ины (${subjectiveSummary.checkInsCount}): ` +
      `силы ${subjectiveSummary.avgEnergy !== null ? `${subjectiveSummary.avgEnergy.toFixed(1)}/5` : '—'}, ` +
      `тело ${subjectiveSummary.avgBodyFeel !== null ? `${subjectiveSummary.avgBodyFeel.toFixed(1)}/5` : '—'}, ` +
      `забитость ${subjectiveSummary.avgSoreness !== null ? `${subjectiveSummary.avgSoreness.toFixed(1)}/5` : '—'}`,
    `- Опросы после тренировок (${subjectiveSummary.feedbackCount}): ` +
      `энергия ${subjectiveSummary.avgPostWorkoutEnergy !== null ? `${subjectiveSummary.avgPostWorkoutEnergy.toFixed(1)}/5` : '—'}, ` +
      `ощущения ${subjectiveSummary.avgSessionFeel !== null ? `${subjectiveSummary.avgSessionFeel.toFixed(1)}/5` : '—'}, ` +
      `готовность тела ${subjectiveSummary.avgBodyReadiness !== null ? `${subjectiveSummary.avgBodyReadiness.toFixed(1)}/5` : '—'}`,
  );
  if (subjectiveSummary.topSoreMuscles.length > 0) {
    lines.push(`- Частая забитость по чек-инам: ${subjectiveSummary.topSoreMuscles.map((m) => `${m.labelRu} (${m.count})`).join(', ')}`);
  }
  if (subjectiveSummary.topPainMuscles.length > 0) {
    lines.push(`- Частый дискомфорт/боль после сессий: ${subjectiveSummary.topPainMuscles.map((m) => `${m.labelRu} (${m.count})`).join(', ')}`);
  }

  lines.push(
    '',
    '## Периодизация (последние 8 недель)',
    `- Фаза: ${payload.periodization.phaseLabelRu}`,
    `- Активных недель: ${payload.periodization.activeWeeksCount} · подряд средних/тяжёлых: ${payload.periodization.consecutiveHeavyWeeks}`,
    `- Индекс нагрузки (ACWR): ${payload.periodization.acwr !== null ? payload.periodization.acwr.toFixed(2) : '—'} · Рекомендована разгрузка: ${payload.periodization.deloadRecommended ? 'да' : 'нет'}`,
    `- Вывод: ${payload.periodization.headlineRu}. ${payload.periodization.rationaleRu}`,
  );
  if (payload.periodization.deloadPlanRu) {
    lines.push(`- План разгрузки: ${payload.periodization.deloadPlanRu}`);
  }
  lines.push('- Динамика по неделям:');
  for (const wk of payload.periodization.weeklyPoints) {
    const subjParts: string[] = [];
    if (wk.avgEnergy !== null) subjParts.push(`силы ${wk.avgEnergy.toFixed(1)}`);
    if (wk.avgBodyReadiness !== null) subjParts.push(`тело ${wk.avgBodyReadiness.toFixed(1)}`);
    const subj = subjParts.length > 0 ? ` · ${subjParts.join(', ')}` : '';
    lines.push(`  - ${wk.weekLabel}: ${wk.workoutsCount} трен., ${wk.workingSets} подх., нагрузка ${wk.weightedLoad} (${wk.intensity})${subj}`);
  }

  lines.push('', '## Объём, восстановление и накопление по мышцам');
  for (const m of payload.muscles) {
    const rir = m.avgRir !== null ? `, ср. RIR ${m.avgRir.toFixed(1)}` : '';
    const flags: string[] = [];
    if (m.heavierThanBaseline) flags.push('вес +5% к базе');
    if (m.cumulative.recentPainFlag) flags.push('боль/зажим');
    if (m.cumulative.recentSorenessFlag) flags.push('крепатура');
    if (m.cumulative.deloadRecommended) flags.push('пора разгрузить');
    const flagsStr = flags.length > 0 ? ` [${flags.join(', ')}]` : '';
    lines.push(
      `- ${m.labelRu}: ${m.workingSets} осн. / ${m.effectiveSets} эфф. подх. (${m.weeklySetsInPeriod} эфф./нед.), ` +
        `${formatTonnageKg(m.tonnageKg)}${rir}, отказ≤1: ${m.nearFailureSets} · ` +
        `сейчас: ${m.currentStatusRu} (усталость ${m.currentFatigueScore}/100, ` +
        `7д/14д: ${m.stats7dWorkingSets}/${m.stats14dWorkingSets} подх., ` +
        `4н ср.: ${m.cumulative.weeklySets4wAvg}, ACWR: ${m.cumulative.acwr ?? '—'}, подряд: ${m.cumulative.consecutiveMediumHeavyWeeks} нед.)${flagsStr}`,
    );
  }

  lines.push('', '## Прогресс по упражнениям');
  if (payload.exercises.length === 0) {
    lines.push('- Нет выполненных упражнений за период.');
  } else {
    for (const ex of payload.exercises) {
      const e1rmBest = ex.bestE1RmKg !== null ? `, лучший 1ПМ: ${formatWeightKg(ex.bestE1RmKg)} кг` : '';
      const e1rmDelta =
        ex.e1RmDeltaKg !== null && ex.sessionsCount > 1
          ? ` (Δ1ПМ: ${formatDeltaNumber(ex.e1RmDeltaKg, ' кг')}${ex.e1RmDeltaPct !== null ? ` / ${formatDeltaNumber(ex.e1RmDeltaPct, '%')}` : ''})`
          : '';
      const rir = ex.avgRir !== null ? `, ср. RIR ${ex.avgRir.toFixed(1)}` : '';
      lines.push(
        `- ${ex.name} [${ex.equipmentLabel}; ${ex.loadTier}; ${ex.primaryMusclesRu.join(', ')}] ` +
          `(${ex.sessionsCount} трен., ${ex.workingSets} раб. / ${ex.warmupSetsCount} разм., ${formatTonnageKg(ex.tonnageKg)}${rir}): ` +
          `старт «${ex.firstTopSetLabel}» → крайний «${ex.latestTopSetLabel}»${e1rmBest}${e1rmDelta}`,
      );
      if (ex.notes.length > 0) {
        lines.push(`  - Заметки: ${ex.notes.join(' | ')}`);
      }
    }
  }

  if (payload.checkIns.length > 0) {
    lines.push('', '## Самочувствие по дням');
    for (const ci of payload.checkIns) {
      const sore = ci.soreMuscles.length > 0 ? ` · забитость: ${ci.soreMuscles.join(', ')}` : '';
      const note = ci.note ? ` · «${ci.note}»` : '';
      lines.push(`- ${ci.date}: силы ${ci.energyLevel}/5, тело ${ci.bodyFeel}/5, забитость ${ci.sorenessLevel}/5${sore}${note}`);
    }
  }

  lines.push('', '## Журнал тренировок');
  if (payload.workouts.length === 0) {
    lines.push('- Тренировок за выбранный период нет.');
  } else {
    for (const w of payload.workouts) {
      const rir = w.avgRir !== null ? `, ср. RIR ${w.avgRir.toFixed(1)}` : '';
      const extras: string[] = [];
      if (w.warmupSetsCount > 0) extras.push(`разм.: ${w.warmupSetsCount}`);
      if (w.autoFeederSetsCount > 0) extras.push(`подвод.: ${w.autoFeederSetsCount}`);
      if (w.incompleteSetsCount > 0) extras.push(`не отмеч.: ${w.incompleteSetsCount}`);
      const extrasStr = extras.length > 0 ? `, ${extras.join(', ')}` : '';
      lines.push(
        `### ${w.date} (${w.weekdayRu}) — ${w.title} (${w.intensityLabelRu} ${w.intensityScore}/100, ${w.workingSets} подх., ${formatTonnageKg(w.tonnageKg)}${rir}${extrasStr})`,
      );
      if (w.intensityDetailRu) {
        lines.push(`- Оценка сессии: ${w.intensityDetailRu}`);
      }
      if (w.personalRecords.length > 0) {
        lines.push(`- Рекорды (PR): ${w.personalRecords.map((pr) => `${pr.exerciseName} (${pr.setLabel})`).join(', ')}`);
      }
      for (const ex of w.exercises) {
        const noteSuffix = ex.notes ? ` · заметка: «${ex.notes}»` : '';
        lines.push(`- ${ex.name}: ${ex.workingSets.join(' | ')}${noteSuffix}`);
      }
      if (w.feedback) {
        const tight = w.feedback.painOrTightMuscles.length > 0 ? ` · тянет/боль: ${w.feedback.painOrTightMuscles.join(', ')}` : '';
        const fbNote = w.feedback.note ? ` · «${w.feedback.note}»` : '';
        lines.push(`- Ощущения: энергия ${w.feedback.energyLevel}/5, сессия ${w.feedback.sessionFeel}/5, тело ${w.feedback.bodyReadiness}/5${tight}${fbNote}`);
      }
      if (w.notes) lines.push(`- Заметка к тренировке: ${w.notes}`);
    }
  }

  const cfg = payload.analyticsConfig;
  lines.push(
    '',
    '## Параметры текущего алгоритма анализа (для калибровки)',
    `- Усталость: baseFatiguePerSet=${cfg.fatigue.baseFatiguePerSet}, secondaryRoleFactor=${cfg.fatigue.secondaryRoleFactor}, heavyWeightRatio=${cfg.fatigue.heavyWeightRatio} (×${cfg.fatigue.heavyFatigueMultiplier})`,
    `- Уровни нагрузки: heavy_compound ×${cfg.fatigue.loadTiers.heavy_compound.fatigueMultiplier} (τ=${cfg.fatigue.loadTiers.heavy_compound.decayTimeConstantHours} ч), compound ×${cfg.fatigue.loadTiers.compound.fatigueMultiplier} (τ=${cfg.fatigue.loadTiers.compound.decayTimeConstantHours} ч), isolation ×${cfg.fatigue.loadTiers.isolation.fatigueMultiplier} (τ=${cfg.fatigue.loadTiers.isolation.decayTimeConstantHours} ч)`,
    `- Пороги статуса мышц: ready < ${cfg.fatigue.recoveringThreshold} ≤ recovering < ${cfg.fatigue.overloadedThreshold} ≤ overloaded`,
    `- Множители RIR (усталость/нагрузка): 0→${cfg.fatigue.rirFatigueFactor[0]}, 1→${cfg.fatigue.rirFatigueFactor[1]}, 2→${cfg.fatigue.rirFatigueFactor[2]}, 3→${cfg.fatigue.rirFatigueFactor[3]}, 4+→${cfg.fatigue.rirFatigueFactor[4]}`,
    `- Авто-подводящие (только weighted, до пика): вес ≤ ${Math.round(cfg.fatigue.autoFeeder.maxWeightRatioToPeak * 100)}%, e1RM ≤ ${Math.round(cfg.fatigue.autoFeeder.maxE1RmRatioToPeak * 100)}%, RIR ≥ ${cfg.fatigue.autoFeeder.minRir}`,
    `- Классификация сессии: light < ${cfg.intensity.lightThreshold} ≤ medium < ${cfg.intensity.heavyThreshold} ≤ heavy`,
    '',
    '---',
    'Задача для анализа:',
    '1. Оцени динамику рабочих весов, e1RM и распределение RIR по упражнениям и мышечным группам.',
    '2. Проверь баланс недельного объёма (эффективные подходы/нед.) с учётом акцента периода и пауз между тренировками.',
    '3. Сверь оценки алгоритма (интенсивность сессий, усталость мышц, ACWR) с моими субъективными отметками (силы, тело, крепатура, боль) — укажи, где модель завышает или занижает нагрузку и какие коэффициенты стоит подкрутить.',
    '4. Дай 3–5 конкретных практических рекомендаций на ближайшие 2 недели.',
  );

  return lines.join('\n');
}

export function formatAiStatsJson(payload: AiStatsExportPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function buildExportFilename(range: AiExportRange, format: AiExportFormat): string {
  const ext = format === 'markdown' ? 'md' : 'json';
  const suffix =
    range.fromDateKey && range.toDateKey
      ? `${range.fromDateKey}_${range.toDateKey}`
      : range.fromDateKey
        ? `from-${range.fromDateKey}`
        : range.toDateKey
          ? `to-${range.toDateKey}`
          : 'all';
  return `trecker-stats-${suffix}.${ext}`;
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Используем запасной вариант
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}
