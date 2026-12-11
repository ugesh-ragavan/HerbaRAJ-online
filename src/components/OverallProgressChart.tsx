import React, { useEffect, useState } from 'react';
import { Target, TrendingDown, TrendingUp } from 'lucide-react';
import type { BodyCompositionReading, Customer } from '../types';

interface OverallProgressChartProps {
  customer: Customer;
  readings: BodyCompositionReading[];
}

type GoalMode = 'weight_loss' | 'weight_gain';

interface ProgressPoint {
  monthYear: string;
  fullDate: string;
  weightKg: number;
  progressPct: number;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatMonthYear(dateStr?: string | null, fallback = 'Current'): string {
  if (!dateStr) return fallback;
  // Parse YYYY-MM-DD safely without timezone drift
  const isoMatch = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(dateStr.trim());
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIdx = Number(isoMatch[2]) - 1;
    if (monthIdx >= 0 && monthIdx <= 11) {
      return `${MONTH_SHORT[monthIdx]}/'${String(year).slice(-2)}`;
    }
  }
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    return `${MONTH_SHORT[parsed.getMonth()]}/'${String(parsed.getFullYear()).slice(-2)}`;
  }
  return fallback;
}

function detectGoalMode(
  customer: Customer,
  idealWeightKg: number | null,
  fallbackWeightKg: number | null
): GoalMode {
  const goalText = `${customer.goal || ''} ${customer.secondary_goals || ''}`.toLowerCase();
  const isGainText =
    /\b(gain|bulk|mass|underweight|put\s*on|increase\s*weight|build\s*weight|weight\s*up)\b/i.test(
      goalText
    );
  const isLossText =
    /\b(loss|lose|fat\s*loss|slim|shed|reduce|cut|drop|overweight|obese|weight\s*down)\b/i.test(
      goalText
    );

  if (isGainText && !isLossText) return 'weight_gain';
  if (isLossText && !isGainText) return 'weight_loss';

  // Fallback to comparing starting/current weight against ideal weight
  const refWeight =
    customer.starting_weight_kg ?? fallbackWeightKg ?? customer.current_weight_kg ?? null;
  if (idealWeightKg && refWeight && refWeight < idealWeightKg) {
    return 'weight_gain';
  }
  return 'weight_loss';
}

function calcGoalProgressPct(
  weightKg: number,
  initialWeightKg: number,
  idealWeightKg: number,
  goalMode: GoalMode
): number {
  if (weightKg <= 0 || initialWeightKg <= 0 || idealWeightKg <= 0) return 0;
  if (goalMode === 'weight_loss') {
    // Initial weight = 0%, Ideal weight = 100% (reducing weight moves 0% -> 100%)
    const totalToLose = initialWeightKg - idealWeightKg;
    if (totalToLose <= 0) {
      return weightKg <= idealWeightKg ? 100 : 0;
    }
    const lostSoFar = initialWeightKg - weightKg;
    const pct = (lostSoFar / totalToLose) * 100;
    return Math.round(Math.min(100, Math.max(0, pct)) * 10) / 10;
  } else {
    // Initial weight = 0%, Ideal weight = 100% (gaining weight moves 0% -> 100%)
    const totalToGain = idealWeightKg - initialWeightKg;
    if (totalToGain <= 0) {
      return weightKg >= idealWeightKg ? 100 : 0;
    }
    const gainedSoFar = weightKg - initialWeightKg;
    const pct = (gainedSoFar / totalToGain) * 100;
    return Math.round(Math.min(100, Math.max(0, pct)) * 10) / 10;
  }
}

export const OverallProgressChart: React.FC<OverallProgressChartProps> = ({
  customer,
  readings,
}) => {
  const heightCm = customer.height_cm ?? null;
  const idealWeightKg =
    heightCm && heightCm > 100 ? Math.round((heightCm - 100) * 10) / 10 : null;

  const sortedWeightReadings = [...readings]
    .filter((r) => typeof r.body_weight_kg === 'number' && (r.body_weight_kg as number) > 0)
    .sort((a, b) => a.measured_at.localeCompare(b.measured_at));

  const firstReadingWeight =
    sortedWeightReadings.length > 0 ? (sortedWeightReadings[0].body_weight_kg as number) : null;

  // Initial weight anchor (0%): customer's starting_weight_kg, falling back to first reading or current weight
  const initialWeightKg =
    typeof customer.starting_weight_kg === 'number' && customer.starting_weight_kg > 0
      ? customer.starting_weight_kg
      : firstReadingWeight ??
        (typeof customer.current_weight_kg === 'number' && customer.current_weight_kg > 0
          ? customer.current_weight_kg
          : null);

  const detectedGoalMode = detectGoalMode(customer, idealWeightKg, firstReadingWeight);
  const [goalMode, setGoalMode] = useState<GoalMode>(detectedGoalMode);

  useEffect(() => {
    setGoalMode(detectedGoalMode);
  }, [customer.id, detectedGoalMode]);

  if (!idealWeightKg) {
    return (
      <section className="rounded-2xl bg-white border border-soft-border p-5">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-rich-moss" />
          <h3 className="text-sm font-extrabold text-deep-forest">Overall Progress Graph</h3>
        </div>
        <p className="mt-2 text-xs text-muted-text">
          Add <strong>Height (cm)</strong> on {customer.name}&apos;s profile to calculate Ideal Weight
          (Height in cm &minus; 100) and plot overall progress percentage.
        </p>
      </section>
    );
  }

  if (!initialWeightKg) {
    return (
      <section className="rounded-2xl bg-white border border-soft-border p-5">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-rich-moss" />
          <h3 className="text-sm font-extrabold text-deep-forest">Overall Progress Graph</h3>
        </div>
        <p className="mt-2 text-xs text-muted-text">
          Ideal Weight is <strong>{idealWeightKg} kg</strong> ({heightCm} cm &minus; 100). Add a
          starting weight or record a weight reading to plot progress from 0% (Initial) to 100% (Ideal).
        </p>
      </section>
    );
  }

  // Chronological weight readings (oldest -> newest, capped to latest 10 for crisp readability)
  const chronoPoints: ProgressPoint[] = sortedWeightReadings.slice(-10).map((r) => ({
    monthYear: formatMonthYear(r.measured_at),
    fullDate: r.measured_at.slice(0, 10),
    weightKg: r.body_weight_kg as number,
    progressPct: calcGoalProgressPct(
      r.body_weight_kg as number,
      initialWeightKg,
      idealWeightKg,
      goalMode
    ),
  }));

  // If starting_weight_kg is recorded on the profile and earlier than the first scale reading,
  // include it as the 0% initial anchor so the trajectory visibly climbs from 0%
  if (
    chronoPoints.length > 0 &&
    typeof customer.starting_weight_kg === 'number' &&
    customer.starting_weight_kg > 0
  ) {
    const startDate = customer.program_start_date?.slice(0, 10) || '';
    const firstDate = chronoPoints[0].fullDate;
    const isEarlierStart = Boolean(startDate && startDate < firstDate);
    const hasDifferentWeightSinglePt =
      chronoPoints.length === 1 &&
      Math.abs(chronoPoints[0].weightKg - customer.starting_weight_kg) > 0.05;

    if (isEarlierStart || hasDifferentWeightSinglePt) {
      const anchorDate = isEarlierStart ? startDate : startDate || firstDate;
      chronoPoints.unshift({
        monthYear: startDate ? formatMonthYear(startDate, 'Start') : 'Start',
        fullDate: anchorDate,
        weightKg: customer.starting_weight_kg,
        progressPct: calcGoalProgressPct(
          customer.starting_weight_kg,
          initialWeightKg,
          idealWeightKg,
          goalMode
        ),
      });
    }
  }

  // Fallback to profile starting/current weight if no scale readings recorded yet
  if (chronoPoints.length === 0) {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (
      typeof customer.starting_weight_kg === 'number' &&
      customer.starting_weight_kg > 0 &&
      customer.starting_weight_kg !== customer.current_weight_kg
    ) {
      const startDate = customer.program_start_date?.slice(0, 10) || todayIso;
      chronoPoints.push({
        monthYear: formatMonthYear(startDate, 'Start'),
        fullDate: startDate,
        weightKg: customer.starting_weight_kg,
        progressPct: calcGoalProgressPct(
          customer.starting_weight_kg,
          initialWeightKg,
          idealWeightKg,
          goalMode
        ),
      });
    }
    if (typeof customer.current_weight_kg === 'number' && customer.current_weight_kg > 0) {
      const currDate = customer.updated_at?.slice(0, 10) || todayIso;
      chronoPoints.push({
        monthYear: formatMonthYear(currDate, 'Now'),
        fullDate: currDate,
        weightKg: customer.current_weight_kg,
        progressPct: calcGoalProgressPct(
          customer.current_weight_kg,
          initialWeightKg,
          idealWeightKg,
          goalMode
        ),
      });
    }
  }

  const latestPt = chronoPoints[chronoPoints.length - 1];
  const firstPt = chronoPoints[0];
  const pctGain =
    chronoPoints.length >= 2
      ? Math.round((latestPt.progressPct - firstPt.progressPct) * 10) / 10
      : null;
  const weightDiff = Math.round((latestPt.weightKg - idealWeightKg) * 10) / 10;

  const isGoalReached =
    goalMode === 'weight_loss'
      ? latestPt.weightKg <= idealWeightKg + 0.3
      : latestPt.weightKg >= idealWeightKg - 0.3;

  const gapText = isGoalReached
    ? 'Goal Reached!'
    : goalMode === 'weight_loss'
    ? `${Math.max(0, weightDiff)} kg to lose`
    : `${Math.max(0, Math.round((idealWeightKg - latestPt.weightKg) * 10) / 10)} kg to gain`;

  // Vertical Chart Dimensions: Y-axis = Progress % (0% Initial -> 100% Ideal), X-axis = Month/Year (e.g. Oct/'26)
  const width = 760;
  const height = 276;
  const padL = 74;
  const padR = 40;
  const padT = 36;
  const padB = 58;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const xInset = chronoPoints.length <= 2 ? 48 : 28;
  const usableW = Math.max(1, plotW - xInset * 2);

  const yForPct = (pct: number) =>
    padT + plotH - (Math.min(100, Math.max(0, pct)) / 100) * plotH;
  const xForIdx = (idx: number) =>
    chronoPoints.length === 1
      ? padL + plotW / 2
      : padL + xInset + (idx / (chronoPoints.length - 1)) * usableW;

  const coords = chronoPoints.map((pt, idx) => ({
    ...pt,
    x: xForIdx(idx),
    y: yForPct(pt.progressPct),
    isLatest: idx === chronoPoints.length - 1,
  }));

  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const baselineY = padT + plotH;
  const areaPath =
    coords.length >= 2
      ? `M ${coords[0].x.toFixed(1)} ${baselineY.toFixed(1)} ` +
        coords.map((c) => `L ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ') +
        ` L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
      : '';

  const yTicks = [0, 25, 50, 75, 100];

  return (
    <section className="rounded-2xl bg-white border border-soft-border p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Target className="w-4 h-4 text-rich-moss" />
            <h3 className="text-sm sm:text-base font-extrabold text-deep-forest">
              Overall Progress Graph (Initial 0% &rarr; Ideal 100%)
            </h3>
            {/* Goal Mode Switcher (auto-detected from customer goal) */}
            <div className="inline-flex rounded-lg bg-inner-page border border-soft-border p-0.5">
              <button
                type="button"
                onClick={() => setGoalMode('weight_loss')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold transition ${
                  goalMode === 'weight_loss'
                    ? 'bg-rich-moss text-botanical-cream'
                    : 'text-muted-text hover:text-deep-forest'
                }`}
              >
                <TrendingDown className="w-3 h-3" />
                Weight Loss
              </button>
              <button
                type="button"
                onClick={() => setGoalMode('weight_gain')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold transition ${
                  goalMode === 'weight_gain'
                    ? 'bg-rich-moss text-botanical-cream'
                    : 'text-muted-text hover:text-deep-forest'
                }`}
              >
                <TrendingUp className="w-3 h-3" />
                Weight Gain
              </button>
            </div>
          </div>
          <p className="text-xs text-muted-text tabular-nums">
            Initial Weight (<strong>{initialWeightKg} kg</strong>) = <strong>0%</strong> &middot;
            Ideal Weight ({heightCm} cm &minus; 100 = <strong>{idealWeightKg} kg</strong>) ={' '}
            <strong>100%</strong>
          </p>
        </div>

        {/* Summary KPI Strip */}
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <div className="rounded-xl bg-botanical-cream border border-rich-moss/40 px-3 py-1.5">
            <div className="text-[10px] font-bold uppercase text-rich-moss">Overall Progress</div>
            <div className="text-base font-extrabold text-deep-forest">
              {latestPt.progressPct.toFixed(1)}%
              {pctGain !== null && pctGain !== 0 && (
                <span
                  className={`ml-1.5 text-[11px] font-bold ${
                    pctGain > 0 ? 'text-rich-moss' : 'text-[#B45309]'
                  }`}
                >
                  ({pctGain > 0 ? '+' : ''}
                  {pctGain}%)
                </span>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-inner-page border border-soft-border px-3 py-1.5">
            <div className="text-[10px] font-bold uppercase text-muted-text">
              Initial &rarr; Current / Ideal
            </div>
            <div className="text-sm font-extrabold text-deep-forest">
              {initialWeightKg} &rarr; {latestPt.weightKg} / {idealWeightKg} kg
            </div>
          </div>
          <div className="rounded-xl bg-inner-page border border-soft-border px-3 py-1.5">
            <div className="text-[10px] font-bold uppercase text-muted-text">
              {goalMode === 'weight_loss' ? 'Loss Target' : 'Gain Target'}
            </div>
            <div className="text-sm font-extrabold text-rich-moss">{gapText}</div>
          </div>
        </div>
      </div>

      {/* Vertical Progress SVG Chart: Y-Axis = Progress % (0% Initial -> 100% Ideal), X-Axis = Month/Year */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[480px] h-auto"
          role="img"
          aria-label={`Overall progress chart showing ${latestPt.progressPct}% from initial weight ${initialWeightKg} kg to ideal weight ${idealWeightKg} kg`}
        >
          <defs>
            <linearGradient id="herbarajProgressFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#375534" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#E3EED4" stopOpacity="0.03" />
            </linearGradient>
          </defs>

          {/* Horizontal Y-axis gridlines & tick labels */}
          {yTicks.map((t) => {
            const ty = yForPct(t);
            const isGoal = t === 100;
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={ty}
                  x2={width - padR}
                  y2={ty}
                  stroke={isGoal ? '#375534' : '#DCE5DC'}
                  strokeWidth={isGoal ? 1.6 : 1}
                  strokeDasharray={isGoal ? '5 4' : undefined}
                />
                <text
                  x={padL - 10}
                  y={ty + 4}
                  textAnchor="end"
                  fontSize="10.5"
                  fontWeight={isGoal ? '700' : '600'}
                  fill={isGoal ? '#375534' : '#4A6650'}
                >
                  {t}%
                </text>
              </g>
            );
          })}

          {/* 100% Ideal Goal Tag & 0% Initial Baseline Tag */}
          <text
            x={width - padR}
            y={yForPct(100) - 8}
            textAnchor="end"
            fontSize="10"
            fontWeight="700"
            fill="#375534"
          >
            100% Ideal ({idealWeightKg} kg)
          </text>
          <text
            x={width - padR}
            y={baselineY - 6}
            textAnchor="end"
            fontSize="9.5"
            fontWeight="600"
            fill="#6B9071"
          >
            0% Initial ({initialWeightKg} kg)
          </text>

          {/* Baseline Y and X axes */}
          <line
            x1={padL}
            y1={padT}
            x2={padL}
            y2={baselineY}
            stroke="#AEC3B0"
            strokeWidth="1.2"
          />
          <line
            x1={padL}
            y1={baselineY}
            x2={width - padR}
            y2={baselineY}
            stroke="#AEC3B0"
            strokeWidth="1.2"
          />

          {/* Subtle vertical guide lines & X-axis Month/Year labels */}
          {coords.map((c, idx) => (
            <g key={`x-${c.fullDate}-${idx}`}>
              <line
                x1={c.x}
                y1={c.y}
                x2={c.x}
                y2={baselineY}
                stroke="#C9D8C7"
                strokeWidth="1"
                strokeDasharray="2 3"
              />
              <line
                x1={c.x}
                y1={baselineY}
                x2={c.x}
                y2={baselineY + 5}
                stroke="#AEC3B0"
                strokeWidth="1.2"
              />
              <text
                x={c.x}
                y={baselineY + 20}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight={c.isLatest ? '700' : '600'}
                fill={c.isLatest ? '#0F2A1D' : '#4A6650'}
              >
                {c.monthYear}
              </text>
            </g>
          ))}

          {/* Filled area under progress curve */}
          {areaPath && <path d={areaPath} fill="url(#herbarajProgressFill)" />}

          {/* Single-point vertical pill bar fallback when only 1 data point exists */}
          {coords.length === 1 && (
            <rect
              x={coords[0].x - 16}
              y={coords[0].y}
              width={32}
              height={Math.max(4, baselineY - coords[0].y)}
              rx="6"
              fill="#375534"
              fillOpacity="0.22"
            />
          )}

          {/* Connected progress trajectory line */}
          {coords.length >= 2 && (
            <polyline
              fill="none"
              stroke="#0F2A1D"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={linePoints}
            />
          )}

          {/* Data dots & value callouts */}
          {coords.map((c, idx) => {
            const labelAbove = c.y > padT + 26;
            const pctLabelY = labelAbove ? c.y - 12 : c.y + 18;
            const kgLabelY = labelAbove ? c.y - 23 : c.y + 29;
            return (
              <g key={`pt-${c.fullDate}-${idx}`}>
                <title>
                  {`${c.monthYear} (${c.fullDate}): ${c.progressPct.toFixed(1)}% · ${c.weightKg} kg`}
                </title>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={c.isLatest ? 6 : 4.5}
                  fill={c.isLatest ? '#0F2A1D' : '#375534'}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={c.x}
                  y={pctLabelY}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight={c.isLatest ? '800' : '600'}
                  fill={c.isLatest ? '#0F2A1D' : '#375534'}
                >
                  {c.progressPct.toFixed(1)}%
                </text>
                {(c.isLatest || coords.length <= 5) && (
                  <text
                    x={c.x}
                    y={kgLabelY}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="600"
                    fill="#6B9071"
                  >
                    {c.weightKg} kg
                  </text>
                )}
              </g>
            );
          })}

          {/* Rotated Y-axis label */}
          <text
            x={18}
            y={padT + plotH / 2}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#375534"
            transform={`rotate(-90 18 ${padT + plotH / 2})`}
          >
            Progress (% to Ideal)
          </text>

          {/* X-axis label */}
          <text
            x={padL + plotW / 2}
            y={height - 10}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#375534"
          >
            Month / Year
          </text>
        </svg>
      </div>
    </section>
  );
};
