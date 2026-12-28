import type {
  BlockPhase,
  MuscleCumulativeState,
  PeriodizationAnalysis,
  WeeklyBlockPoint,
  WorkoutIntensity,
} from '../../shared/types';

export interface PeriodizationPanelProps {
  analysis: PeriodizationAnalysis;
}

const PHASE_PILL_CLASSES: Record<BlockPhase, string> = {
  deload_recommended: 'bg-[#EF4444]/[0.18] border-[#EF4444]/55 text-[#FCA5A5]',
  high_accumulation: 'bg-[#F59E0B]/[0.18] border-[#F59E0B]/55 text-[#FCD34D]',
  working_block: 'bg-[#4ADE80]/[0.16] border-[#4ADE80]/50 text-[#86EFAC]',
  ramp_up: 'bg-[#4ADE80]/[0.16] border-[#4ADE80]/50 text-[#86EFAC]',
  building_base: 'bg-[#191920] border-[#26262F] text-[#D4D4D8]',
};

const BAR_COLORS: Record<'none' | WorkoutIntensity, string> = {
  none: '#26262F',
  light: '#4ADE80',
  medium: '#F59E0B',
  heavy: '#EF4444',
};

const CUE_TONE_CLASSES: Record<MuscleCumulativeState['cueTone'], string> = {
  deload: 'text-[#FCA5A5]',
  caution: 'text-[#FCD34D]',
  positive: 'text-[#86EFAC]',
  neutral: 'text-[#A1A1AA]',
};

function WeeklyLoadChart({ points }: { points: WeeklyBlockPoint[] }) {
  const width = 320;
  const height = 186;
  const padLeft = 28;
  const hasEnergy = points.some((p) => p.avgEnergy !== null);
  const padRight = hasEnergy ? 24 : 12;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baselineY = padTop + plotH;

  const maxLoad = Math.max(20, ...points.map((p) => p.weightedLoad));
  const axisMax = Math.ceil(maxLoad / 10) * 10;
  const slotW = plotW / Math.max(1, points.length);
  const barW = Math.max(12, Math.min(24, slotW * 0.58));

  const energyPoints = points
    .map((p, idx) => {
      if (p.avgEnergy === null) return null;
      const cx = padLeft + slotW * idx + slotW / 2;
      const cy = padTop + plotH - ((Math.max(1, Math.min(5, p.avgEnergy)) - 1) / 4) * plotH;
      return { cx, cy, val: p.avgEnergy, key: p.weekStartKey };
    })
    .filter((pt): pt is { cx: number; cy: number; val: number; key: string } => pt !== null);

  const energyPath = energyPoints
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.cx.toFixed(1)} ${pt.cy.toFixed(1)}`)
    .join(' ');

  const gridTicks = [0, 0.5, 1].map((ratio) => ({
    y: padTop + plotH - ratio * plotH,
    label: String(Math.round(axisMax * ratio)),
  }));

  const axisTextProps = {
    fill: '#A1A1AA',
    fontSize: 9,
    style: { fontVariantNumeric: 'tabular-nums' as const },
  };

  return (
    <div className="card-inset rounded-2xl p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px] text-[#A1A1AA]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#F59E0B]/80" aria-hidden="true" />
          Нагрузка по неделям
        </span>
        {hasEnergy && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 rounded-full bg-[#F4F4F5]" aria-hidden="true" />
            Силы (1–5)
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label="График нагрузки за последние 8 недель и субъективных сил"
      >
        {gridTicks.map((tick) => (
          <g key={tick.label}>
            <line
              x1={padLeft}
              y1={tick.y}
              x2={width - padRight}
              y2={tick.y}
              stroke="#26262F"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <text x={padLeft - 5} y={tick.y + 3} textAnchor="end" {...axisTextProps}>
              {tick.label}
            </text>
          </g>
        ))}

        {hasEnergy &&
          [1, 3, 5].map((rating) => {
            const ry = padTop + plotH - ((rating - 1) / 4) * plotH;
            return (
              <text
                key={rating}
                x={width - padRight + 5}
                y={ry + 3}
                textAnchor="start"
                {...axisTextProps}
              >
                {rating}
              </text>
            );
          })}

        {points.map((point, idx) => {
          const cx = padLeft + slotW * idx + slotW / 2;
          const x = cx - barW / 2;
          const barH =
            point.weightedLoad > 0
              ? Math.max(4, (point.weightedLoad / axisMax) * plotH)
              : 3;
          const y = baselineY - barH;
          return (
            <g key={point.weekStartKey}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={4}
                ry={4}
                fill={BAR_COLORS[point.intensity]}
                fillOpacity={point.intensity === 'none' ? 0.9 : 0.82}
              />
              {point.workingSets > 0 && (
                <text
                  x={cx}
                  y={Math.max(10, y - 4)}
                  textAnchor="middle"
                  fill="#D4D4D8"
                  fontSize="8.5"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {point.workingSets}
                </text>
              )}
              <text x={cx} y={height - 10} textAnchor="middle" {...axisTextProps}>
                {point.weekLabel}
              </text>
            </g>
          );
        })}

        {energyPoints.length > 1 && (
          <>
            <path
              d={energyPath}
              fill="none"
              stroke="#09090B"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={energyPath}
              fill="none"
              stroke="#F4F4F5"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {energyPoints.map((pt) => (
          <circle
            key={pt.key}
            cx={pt.cx}
            cy={pt.cy}
            r={3.2}
            fill="#F4F4F5"
            stroke="#131317"
            strokeWidth="1.5"
          />
        ))}
      </svg>
    </div>
  );
}

export function PeriodizationPanel({ analysis }: PeriodizationPanelProps) {
  const hasSubjective =
    analysis.avgRecentEnergy !== null || analysis.avgRecentReadiness !== null;

  const subjectiveParts: string[] = [];
  if (analysis.avgRecentEnergy !== null) {
    subjectiveParts.push(`силы ${analysis.avgRecentEnergy.toFixed(1)}/5`);
  }
  if (analysis.avgRecentReadiness !== null) {
    subjectiveParts.push(`готовность тела ${analysis.avgRecentReadiness.toFixed(1)}/5`);
  }

  return (
    <div className="space-y-4">
      <section className="card-elevated rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${PHASE_PILL_CLASSES[analysis.phase]}`}
          >
            {analysis.phaseLabelRu}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="card-inset rounded-xl px-2.5 py-2 text-center">
            <div className="text-[11px] text-[#A1A1AA] leading-tight">Активных недель</div>
            <div className="text-base font-semibold text-[#F4F4F5] tabular-nums mt-0.5">
              {analysis.activeWeeksCount}
            </div>
          </div>
          <div className="card-inset rounded-xl px-2.5 py-2 text-center">
            <div className="text-[11px] text-[#A1A1AA] leading-tight">Подряд ср./тяж.</div>
            <div className="text-base font-semibold text-[#F4F4F5] tabular-nums mt-0.5">
              {analysis.consecutiveHeavyWeeks}
            </div>
          </div>
          <div className="card-inset rounded-xl px-2.5 py-2 text-center">
            <div className="text-[11px] text-[#A1A1AA] leading-tight">Нагрузка (ACWR)</div>
            <div className="text-base font-semibold text-[#F4F4F5] tabular-nums mt-0.5">
              {analysis.acwr !== null ? analysis.acwr.toFixed(2) : '—'}
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[#F4F4F5] leading-snug">
            {analysis.headlineRu}
          </h3>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">{analysis.rationaleRu}</p>
        </div>

        {analysis.deloadRecommended && analysis.deloadPlanRu && (
          <div className="rounded-xl border border-[#EF4444]/45 bg-[#EF4444]/[0.10] px-3 py-2.5 space-y-1">
            <div className="text-xs font-semibold text-[#FCA5A5]">План разгрузки</div>
            <p className="text-xs text-[#F4F4F5] leading-relaxed">{analysis.deloadPlanRu}</p>
          </div>
        )}

        {hasSubjective && (
          <div className="text-xs text-[#A1A1AA] tabular-nums pt-0.5 border-t border-[#26262F]">
            По твоим отметкам: {subjectiveParts.join(' · ')}
          </div>
        )}
      </section>

      <section className="card-elevated rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F4F4F5]">Динамика за 8 недель</h3>
          <span className="text-[11px] text-[#A1A1AA]">Подходы и нагрузка</span>
        </div>
        <WeeklyLoadChart points={analysis.weeklyPoints} />
      </section>

      <section className="card-elevated rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#26262F] flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F4F4F5]">Накопление по мышцам</h3>
          <span className="text-[11px] text-[#A1A1AA] tabular-nums">
            {analysis.muscles.length} групп
          </span>
        </div>
        <div className="divide-y divide-[#26262F]">
          {analysis.muscles.map((muscle) => (
            <div key={muscle.muscle} className="px-4 py-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-sm font-semibold text-[#F4F4F5]">
                    {muscle.labelRu}
                  </span>
                  {muscle.recentPainFlag && (
                    <span className="px-2 py-0.5 rounded-md bg-[#EF4444]/[0.16] border border-[#EF4444]/45 text-[11px] font-medium text-[#FCA5A5]">
                      Тянет / боль
                    </span>
                  )}
                  {muscle.recentSorenessFlag && (
                    <span className="px-2 py-0.5 rounded-md bg-[#F59E0B]/[0.16] border border-[#F59E0B]/45 text-[11px] font-medium text-[#FCD34D]">
                      Забитость
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-[#A1A1AA] tabular-nums shrink-0">
                  <span>4 нед. ср.: {muscle.weeklySets4wAvg.toFixed(1)} подх.</span>
                  <span aria-hidden="true" className="text-[#52525B]">·</span>
                  <span>Подряд: {muscle.consecutiveMediumHeavyWeeks} нед.</span>
                </div>
              </div>
              <p className={`text-xs leading-snug ${CUE_TONE_CLASSES[muscle.cueTone]}`}>
                {muscle.cueRu}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
