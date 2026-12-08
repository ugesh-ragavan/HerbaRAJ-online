import React, { useMemo, useRef, useState } from 'react';
import { Camera, Plus, Loader2, Calculator, AlertCircle } from 'lucide-react';
import type { BodyCompositionReading, Customer } from '../types';
import {
  ACTIVITY_FACTORS,
  ALL_METRIC_SPECS,
  GOAL_MULTIPLIERS,
  calculateWellnessMetrics,
  compareReadings,
  formatReadingHeadline,
} from '../services/progressService';
import { TrendChartSvg } from '../components/TrendChartSvg';
import { OverallProgressChart } from '../components/OverallProgressChart';

interface BodyCompPageProps {
  customers: Customer[];
  readings: BodyCompositionReading[];
  selectedCustomerId: string;
  onSelectCustomer: (id: string) => void;
  onOpenAddReading: (customer: Customer, prefill?: Partial<BodyCompositionReading>) => void;
  onExtractScreenshot: (
    customer: Customer,
    imageBase64: string,
    mimeType: string
  ) => Promise<void>;
  embedded?: boolean;
}

export const BodyCompPage: React.FC<BodyCompPageProps> = ({
  customers,
  readings,
  selectedCustomerId,
  onSelectCustomer,
  onOpenAddReading,
  onExtractScreenshot,
  embedded = false,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');

  // Wellness & Macro Calculator interactive controls
  const [activityLevel, setActivityLevel] = useState('moderately_active');
  const [goalType, setGoalType] = useState('gentle_fat_loss');
  const [proteinFactor, setProteinFactor] = useState(1.5);
  const [fatPercent, setFatPercent] = useState(0.3);

  const customer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || customers[0] || null,
    [customers, selectedCustomerId]
  );

  const custReadings = useMemo(() => {
    if (!customer) return [];
    return readings
      .filter((r) => r.customer_id === customer.id)
      .sort((a, b) => b.measured_at.localeCompare(a.measured_at));
  }, [customer, readings]);

  const latest = custReadings[0] || null;
  const previous = custReadings[1] || null;
  const comparison = useMemo(() => compareReadings(latest, previous), [latest, previous]);

  const chrono = useMemo(() => [...custReadings].reverse(), [custReadings]);
  const weightPts = chrono
    .filter((r) => typeof r.body_weight_kg === 'number')
    .map((r) => ({ date: r.measured_at, value: r.body_weight_kg as number }));
  const fatPts = chrono
    .filter((r) => typeof r.body_fat_percent === 'number')
    .map((r) => ({ date: r.measured_at, value: r.body_fat_percent as number }));
  const musclePts = chrono
    .filter((r) => typeof r.muscle_rate_percent === 'number')
    .map((r) => ({ date: r.measured_at, value: r.muscle_rate_percent as number }));

  const wellness = useMemo(() => {
    if (!customer) return null;
    return calculateWellnessMetrics({
      weight_kg: latest?.body_weight_kg ?? customer.current_weight_kg ?? null,
      height_cm: customer.height_cm ?? null,
      age: customer.age ?? null,
      gender: customer.gender,
      supplied_bmi: latest?.bmi ?? null,
      supplied_bmr_kcal: latest?.bmr_kcal ?? null,
      activity_level: activityLevel,
      goal_type: goalType,
      protein_factor: proteinFactor,
      fat_percent: fatPercent,
    });
  }, [customer, latest, activityLevel, goalType, proteinFactor, fatPercent]);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !customer) return;
    setExtractError('');
    setExtracting(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      await onExtractScreenshot(customer, base64, file.type || 'image/png');
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Screenshot extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div
      className={
        embedded
          ? 'space-y-5'
          : 'h-full flex flex-col bg-[#F2F6EE] text-[#0F2A1D] rounded-[18px] p-5 sm:p-6 overflow-y-auto space-y-5'
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {embedded ? (
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0F2A1D]">Body Composition &amp; Metrics</h2>
            <p className="text-xs text-[#4A6650]">16-parameter scale tracking, trends, and transparent macro calculator</p>
          </div>
        ) : (
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F2A1D]">Body Composition</h1>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select customer"
            value={customer?.id || ''}
            onChange={(e) => onSelectCustomer(e.target.value)}
            className="rounded-xl border border-[#C9D8C7] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2A1D] min-w-[145px] focus:outline-none focus:border-[#375534]"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFilePicked}
            className="hidden"
          />

          <button
            type="button"
            disabled={!customer || extracting}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9D8C7] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2A1D] hover:bg-[#E3EED4]/60 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
            {extracting ? 'Extracting via Vision...' : 'Extract from Screenshot'}
          </button>

          <button
            type="button"
            disabled={!customer}
            onClick={() => customer && onOpenAddReading(customer)}
            className="inline-flex items-center gap-1.5 rounded-xl herba-gradient-btn px-4 py-2 text-xs font-extrabold text-[#0F2A1D] hover:opacity-95 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Reading
          </button>
        </div>
      </div>

      {extractError && (
        <div className="rounded-xl border border-[#D97757] bg-[#D97757]/10 px-4 py-2.5 text-xs text-[#0F2A1D] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#D97757] shrink-0" />
          <span>{extractError}</span>
        </div>
      )}

      {!customer ? (
        <div className="rounded-2xl bg-white border border-[#C9D8C7] p-8 text-center text-sm text-[#4A6650]">
          Add a customer first to record and analyze body composition readings.
        </div>
      ) : (
        <>
          {/* Forest Gradient Summary Hero Card (Screenshot 4) */}
          <div className="herba-gradient-hero-card rounded-2xl border border-[#AEC3B0]/40 px-5 py-4 text-[#F5F9EF]">
            <div className="text-xs text-[#E3EED4]/90 tabular-nums">
              {customer.name} · {latest ? latest.measured_at.slice(0, 10) : 'No date'} · Source:{' '}
              {latest ? latest.source_type : 'none'}
            </div>
            <div className="text-lg sm:text-xl font-extrabold tracking-tight text-white mt-1.5 tabular-nums">
              {formatReadingHeadline(latest)}
            </div>
            <div className="text-xs text-[#E3EED4]/90 mt-1.5">
              {comparison.summaryLines.join(' ')}
            </div>
          </div>

          {/* 4-Column Metric Grid (Exact 16 cards from Screenshot 4) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {ALL_METRIC_SPECS.map((spec) => {
              const rawVal = latest ? latest[spec.field] : null;
              const recorded = rawVal !== null && rawVal !== undefined && rawVal !== '';
              const delta = comparison.deltas[spec.field];
              const display = recorded
                ? typeof rawVal === 'number'
                  ? `${Number.isInteger(rawVal) && spec.field === 'metabolic_age' ? rawVal : rawVal.toFixed(1)} ${spec.unit}`.trim()
                  : String(rawVal)
                : 'Not recorded';

              return (
                <div
                  key={spec.field}
                  className={`rounded-2xl bg-white px-4 py-4 min-h-[104px] flex flex-col justify-between transition-colors ${
                    recorded ? 'border-[1.5px] border-[#6B9071]' : 'border border-[#DCE5DC]'
                  }`}
                >
                  <div className="text-xs font-medium text-[#4A6650]">{spec.label}</div>
                  <div>
                    <div
                      className={`tabular-nums ${
                        recorded
                          ? 'text-xl font-extrabold text-[#0F2A1D]'
                          : 'text-xs font-medium text-[#8FA394]'
                      }`}
                    >
                      {display}
                    </div>
                    {typeof delta === 'number' && delta !== 0 && (
                      <div className="text-[11px] font-semibold text-[#375534] mt-0.5 tabular-nums">
                        {delta > 0 ? '↑' : '↓'} {Math.abs(delta)} {spec.unit} vs prev
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Overall Progress Graph (X-axis: % Current Weight to Ideal Weight = Height cm - 100) */}
          <OverallProgressChart customer={customer} readings={custReadings} />

          {/* Trend Charts Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <TrendChartSvg title="Weight Trend" unit="kg" points={weightPts} stroke="#6B9071" />
            <TrendChartSvg title="Body Fat Trend" unit="%" points={fatPts} stroke="#375534" />
            <TrendChartSvg title="Muscle Rate Trend" unit="%" points={musclePts} stroke="#0F2A1D" />
          </div>

          {/* Transparent Wellness & Macro Calculator */}
          <section className="rounded-2xl bg-white border border-[#C9D8C7] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#375534]" />
                <h2 className="text-base font-bold text-[#0F2A1D]">
                  Transparent Wellness & Macro Calculator
                </h2>
              </div>
              <span className="text-xs text-[#4A6650]">
                Mifflin–St Jeor BMR · Height Reference Weight · Negative-Carb Guardrail
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#4A6650] mb-1">Activity Level</label>
                <select
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(e.target.value)}
                  className="w-full rounded-xl border border-[#C9D8C7] bg-[#F2F6EE]/50 px-3 py-2 text-xs font-semibold text-[#0F2A1D]"
                >
                  {Object.entries(ACTIVITY_FACTORS).map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A6650] mb-1">Coaching Goal</label>
                <select
                  value={goalType}
                  onChange={(e) => setGoalType(e.target.value)}
                  className="w-full rounded-xl border border-[#C9D8C7] bg-[#F2F6EE]/50 px-3 py-2 text-xs font-semibold text-[#0F2A1D]"
                >
                  {Object.entries(GOAL_MULTIPLIERS).map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A6650] mb-1 tabular-nums">
                  Protein Factor: {proteinFactor.toFixed(1)} g/kg
                </label>
                <input
                  type="range"
                  min={0.8}
                  max={2.4}
                  step={0.1}
                  value={proteinFactor}
                  onChange={(e) => setProteinFactor(Number(e.target.value))}
                  className="w-full accent-[#375534] mt-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A6650] mb-1 tabular-nums">
                  Fat Share: {Math.round(fatPercent * 100)}%
                </label>
                <input
                  type="range"
                  min={0.2}
                  max={0.4}
                  step={0.05}
                  value={fatPercent}
                  onChange={(e) => setFatPercent(Number(e.target.value))}
                  className="w-full accent-[#375534] mt-2"
                />
              </div>
            </div>

            {wellness && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-[#F2F6EE] border border-[#C9D8C7] p-3">
                    <div className="text-[11px] font-semibold text-[#4A6650]">BMR ({wellness.metrics.bmr_source || 'N/A'})</div>
                    <div className="text-lg font-extrabold text-[#0F2A1D] mt-0.5 tabular-nums">
                      {wellness.metrics.bmr_kcal ? `${wellness.metrics.bmr_kcal} kcal` : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F2F6EE] border border-[#C9D8C7] p-3">
                    <div className="text-[11px] font-semibold text-[#4A6650]">Daily Energy (TDEE)</div>
                    <div className="text-lg font-extrabold text-[#0F2A1D] mt-0.5 tabular-nums">
                      {wellness.metrics.estimated_daily_energy_kcal
                        ? `${wellness.metrics.estimated_daily_energy_kcal} kcal`
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#E3EED4]/80 border border-[#6B9071] p-3">
                    <div className="text-[11px] font-semibold text-[#375534]">Target Calories</div>
                    <div className="text-lg font-extrabold text-[#0F2A1D] mt-0.5 tabular-nums">
                      {wellness.metrics.target_calories_kcal
                        ? `${wellness.metrics.target_calories_kcal} kcal/day`
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F2F6EE] border border-[#C9D8C7] p-3">
                    <div className="text-[11px] font-semibold text-[#4A6650]">Height Ref Weight</div>
                    <div className="text-lg font-extrabold text-[#0F2A1D] mt-0.5 tabular-nums">
                      {wellness.metrics.reference_weight_kg
                        ? `${wellness.metrics.reference_weight_kg} kg`
                        : '—'}
                    </div>
                  </div>
                </div>

                {wellness.metrics.macros && (
                  <div className="rounded-xl border border-[#C9D8C7] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#0F2A1D] tabular-nums">
                      <span>Protein: {wellness.metrics.macros.protein_g}g ({wellness.metrics.macros.protein_pct}%)</span>
                      <span>Carbs: {wellness.metrics.macros.carbs_g}g ({wellness.metrics.macros.carbs_pct}%)</span>
                      <span>Fat: {wellness.metrics.macros.fat_g}g ({wellness.metrics.macros.fat_pct}%)</span>
                    </div>
                    <div className="h-3 w-full rounded-full overflow-hidden flex bg-[#F2F6EE]">
                      <div
                        style={{ width: `${wellness.metrics.macros.protein_pct}%` }}
                        className="bg-[#0F2A1D]"
                        title="Protein"
                      />
                      <div
                        style={{ width: `${wellness.metrics.macros.carbs_pct}%` }}
                        className="bg-[#6B9071]"
                        title="Carbs"
                      />
                      <div
                        style={{ width: `${wellness.metrics.macros.fat_pct}%` }}
                        className="bg-[#AEC3B0]"
                        title="Fat"
                      />
                    </div>
                    <p className="text-[11px] text-[#4A6650]">{wellness.metrics.macros.disclaimer}</p>
                  </div>
                )}

                {wellness.warnings.map((w, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#D97757] bg-[#D97757]/10 px-3.5 py-2 text-xs text-[#0F2A1D]"
                  >
                    {w}
                  </div>
                ))}

                {wellness.formulas.length > 0 && (
                  <div className="rounded-xl bg-[#F2F6EE]/70 px-3.5 py-2.5 text-[11px] font-mono text-[#4A6650] space-y-1">
                    {wellness.formulas.map((f, idx) => (
                      <div key={idx}>{f}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
