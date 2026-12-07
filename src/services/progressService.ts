import type { BodyCompositionReading, Customer } from '../types';

export interface MetricSpec {
  field: keyof BodyCompositionReading;
  label: string;
  unit: string;
  isKey: boolean;
}

export const KEY_METRIC_SPECS: MetricSpec[] = [
  { field: 'bmr_kcal', label: 'BMR', unit: 'kcal', isKey: true },
  { field: 'body_fat_percent', label: 'Body Fat', unit: '%', isKey: true },
  { field: 'visceral_fat', label: 'VFat (Visceral Fat)', unit: '%', isKey: true },
  { field: 'body_water_percent', label: 'Body Water', unit: '%', isKey: true },
  { field: 'protein_mass_kg', label: 'Protein Mass', unit: 'kg', isKey: true },
  { field: 'body_weight_kg', label: 'Body Weight', unit: 'kg', isKey: true },
  { field: 'bmi', label: 'BMI', unit: '', isKey: true },
  { field: 'subcutaneous_fat_percent', label: 'S Fat (Subcutaneous Fat)', unit: '%', isKey: true },
];

export const OPTIONAL_METRIC_SPECS: MetricSpec[] = [
  { field: 'muscle_rate_percent', label: 'Muscle Rate', unit: '%', isKey: false },
  { field: 'bone_mass_kg', label: 'Bone Mass', unit: 'kg', isKey: false },
  { field: 'metabolic_age', label: 'Metabolic Age', unit: 'years', isKey: false },
  { field: 'muscle_mass_kg', label: 'Muscle Mass', unit: 'kg', isKey: false },
  { field: 'weight_without_fat_kg', label: 'Weight Without Fat', unit: 'kg', isKey: false },
  { field: 'skeletal_muscle_mass_kg', label: 'Skeletal Muscle Mass', unit: 'kg', isKey: false },
  { field: 'obesity_level', label: 'Obesity Level', unit: '', isKey: false },
  { field: 'obesity_grade', label: 'Obesity Grade', unit: '', isKey: false },
];

export const ALL_METRIC_SPECS: MetricSpec[] = [...KEY_METRIC_SPECS, ...OPTIONAL_METRIC_SPECS];

export const ACTIVITY_FACTORS: Record<string, { label: string; factor: number }> = {
  sedentary: { label: 'Sedentary (little/no exercise)', factor: 1.2 },
  lightly_active: { label: 'Lightly active (1–3 days/wk)', factor: 1.375 },
  moderately_active: { label: 'Moderately active (3–5 days/wk)', factor: 1.55 },
  very_active: { label: 'Very active (6–7 days/wk)', factor: 1.725 },
  highly_active: { label: 'Highly active (physical job / 2× training)', factor: 1.9 },
};

export const GOAL_MULTIPLIERS: Record<string, { label: string; multiplier: number }> = {
  maintenance: { label: 'Maintenance estimate (1.00×)', multiplier: 1.0 },
  gentle_fat_loss: { label: 'Gentle fat-loss estimate (0.925×)', multiplier: 0.925 },
  gentle_gain: { label: 'Gentle gain estimate (1.075×)', multiplier: 1.075 },
};

export function compareReadings(
  latest: BodyCompositionReading | null | undefined,
  previous: BodyCompositionReading | null | undefined
): { deltas: Record<string, number>; summaryLines: string[] } {
  if (!latest) {
    return { deltas: {}, summaryLines: ['No body-composition readings recorded yet.'] };
  }
  if (!previous) {
    return {
      deltas: {},
      summaryLines: ['This is the first recorded reading. Add another reading later to see changes.'],
    };
  }
  const deltas: Record<string, number> = {};
  const summaryLines: string[] = [];
  const numericFields: Array<[keyof BodyCompositionReading, string, string]> = [
    ['body_weight_kg', 'Weight', 'kg'],
    ['bmi', 'BMI', ''],
    ['body_fat_percent', 'Body Fat', '%'],
    ['visceral_fat', 'Visceral Fat', '%'],
    ['subcutaneous_fat_percent', 'Subcutaneous Fat', '%'],
    ['muscle_rate_percent', 'Muscle Rate', '%'],
    ['body_water_percent', 'Body Water', '%'],
    ['bmr_kcal', 'BMR', 'kcal'],
    ['protein_mass_kg', 'Protein Mass', 'kg'],
  ];

  for (const [field, label, unit] of numericFields) {
    const vNew = latest[field];
    const vOld = previous[field];
    if (typeof vNew === 'number' && typeof vOld === 'number') {
      const diff = Math.round((vNew - vOld) * 100) / 100;
      deltas[field] = diff;
      if (Math.abs(diff) > 0) {
        const direction = diff > 0 ? 'up' : 'down';
        const unitStr = unit ? ` ${unit}` : '';
        summaryLines.push(`${label} is ${direction} by ${Math.abs(diff)}${unitStr} since the last reading.`);
      }
    }
  }

  if (summaryLines.length === 0) {
    summaryLines.push('Recorded metrics are unchanged compared to the previous reading.');
  }
  return { deltas, summaryLines };
}

export interface WellnessCalculationResult {
  label: string;
  metrics: {
    bmi?: number;
    calculated_bmi?: number;
    bmr_kcal?: number;
    estimated_bmr_kcal?: number;
    bmr_source?: string;
    reference_weight_kg?: number;
    reference_weight_note?: string;
    activity_factor?: number;
    activity_label?: string;
    estimated_daily_energy_kcal?: number;
    goal_label?: string;
    target_calories_kcal?: number;
    macros?: {
      target_calories_kcal: number;
      protein_g: number;
      protein_kcal: number;
      protein_pct: number;
      protein_factor: number;
      fat_g: number;
      fat_kcal: number;
      fat_pct: number;
      carbs_g: number;
      carbs_kcal: number;
      carbs_pct: number;
      disclaimer: string;
    };
  };
  formulas: string[];
  warnings: string[];
  notes: string[];
}

export function calculateWellnessMetrics(params: {
  weight_kg?: number | null;
  height_cm?: number | null;
  age?: number | null;
  gender?: string;
  supplied_bmi?: number | null;
  supplied_bmr_kcal?: number | null;
  activity_level?: string;
  goal_type?: string;
  protein_factor?: number;
  fat_percent?: number;
}): WellnessCalculationResult {
  const out: WellnessCalculationResult = {
    label: 'Calculated from recorded data',
    metrics: {},
    formulas: [],
    warnings: [],
    notes: [],
  };

  const {
    weight_kg,
    height_cm,
    age,
    gender = '',
    supplied_bmi,
    supplied_bmr_kcal,
    activity_level = '',
    goal_type = '',
    protein_factor = 1.4,
    fat_percent = 0.3,
  } = params;

  const g = gender.trim().toLowerCase();
  const isMale = g.startsWith('m');
  const isFemale = g.startsWith('f');

  // 1. BMI
  if (typeof weight_kg === 'number' && typeof height_cm === 'number' && height_cm > 0) {
    const hM = height_cm / 100;
    const calcBmi = Math.round((weight_kg / (hM * hM)) * 10) / 10;
    out.metrics.calculated_bmi = calcBmi;
    out.formulas.push(`BMI = ${weight_kg} / (${hM.toFixed(2)} × ${hM.toFixed(2)}) = ${calcBmi}`);
    if (typeof supplied_bmi === 'number') {
      out.metrics.bmi = Math.round(supplied_bmi * 10) / 10;
      out.notes.push(`Device/recorded BMI (${supplied_bmi}) preserved; calculated BMI is ${calcBmi}.`);
    } else {
      out.metrics.bmi = calcBmi;
    }
  }

  // 2. BMR (Mifflin-St Jeor — never silently assumes sex)
  let bmrForEnergy: number | null = typeof supplied_bmr_kcal === 'number' ? supplied_bmr_kcal : null;
  if (typeof supplied_bmr_kcal === 'number') {
    out.metrics.bmr_source = 'recorded/device';
    out.metrics.bmr_kcal = Math.round(supplied_bmr_kcal);
  }
  if (typeof weight_kg === 'number' && typeof height_cm === 'number' && typeof age === 'number') {
    if (isMale || isFemale) {
      const constant = isMale ? 5 : -161;
      const estBmr = Math.round(10 * weight_kg + 6.25 * height_cm - 5 * age + constant);
      out.metrics.estimated_bmr_kcal = estBmr;
      const signStr = isMale ? '+ 5' : '− 161';
      out.formulas.push(
        `Mifflin–St Jeor BMR = (10 × ${weight_kg}) + (6.25 × ${height_cm}) − (5 × ${age}) ${signStr} = ${estBmr} kcal/day`
      );
      if (bmrForEnergy === null) {
        bmrForEnergy = estBmr;
        out.metrics.bmr_kcal = estBmr;
        out.metrics.bmr_source = 'calculated estimate';
      }
    } else {
      out.warnings.push('BMR formula requires sex (Male/Female) to be recorded or selected.');
    }
  } else if (bmrForEnergy === null) {
    out.warnings.push('Estimated BMR requires weight, height, age, and sex (or a device BMR).');
  }

  // 3. Simple height-based reference weight (not a medical target)
  if (typeof height_cm === 'number' && height_cm > 0) {
    if (isMale || isFemale) {
      const offset = isMale ? 100 : 105;
      const refWt = Math.round((height_cm - offset) * 10) / 10;
      out.metrics.reference_weight_kg = refWt;
      out.metrics.reference_weight_note = 'Simple height-based reference estimate — not a medical target.';
      out.formulas.push(`Simple reference weight = ${height_cm} − ${offset} = ${refWt} kg`);
    } else {
      out.warnings.push('Height-based reference weight estimate requires sex (Male/Female).');
    }
  }

  // 4. Daily Energy Need (TDEE) & Macro Split with negative-carb guardrail
  const actKey = activity_level.trim().toLowerCase();
  if (bmrForEnergy !== null) {
    if (actKey && ACTIVITY_FACTORS[actKey]) {
      const { label: actLabel, factor } = ACTIVITY_FACTORS[actKey];
      const tdee = Math.round(bmrForEnergy * factor);
      out.metrics.activity_factor = factor;
      out.metrics.activity_label = actLabel;
      out.metrics.estimated_daily_energy_kcal = tdee;
      out.formulas.push(`Daily energy need (TDEE) = ${Math.round(bmrForEnergy)} × ${factor} = ${tdee} kcal`);

      const gKey = goal_type.trim().toLowerCase();
      if (gKey && GOAL_MULTIPLIERS[gKey]) {
        const { label: gLabel, multiplier } = GOAL_MULTIPLIERS[gKey];
        const targetKcal = Math.round(tdee * multiplier);
        out.metrics.goal_label = gLabel;
        out.metrics.target_calories_kcal = targetKcal;
        out.formulas.push(`Goal target = ${tdee} × ${multiplier} (${gLabel}) = ${targetKcal} kcal`);

        if (typeof weight_kg === 'number' && weight_kg > 0) {
          const pf = Math.max(0.8, Math.min(2.6, protein_factor));
          const fp = Math.max(0.2, Math.min(0.4, fat_percent));
          const protG = Math.round(weight_kg * pf);
          const protKcal = protG * 4;
          const fatKcal = Math.round(targetKcal * fp);
          const fatG = Math.round(fatKcal / 9);
          const carbKcal = targetKcal - protKcal - fatG * 9;
          const carbG = Math.round(carbKcal / 4);

          if (carbG < 0) {
            out.warnings.push(
              'Carbohydrate estimate became negative with these settings; adjust calorie target, protein factor, or fat percentage.'
            );
          } else {
            out.metrics.macros = {
              target_calories_kcal: targetKcal,
              protein_g: protG,
              protein_kcal: protKcal,
              protein_pct: Math.round((protKcal / targetKcal) * 100),
              protein_factor: pf,
              fat_g: fatG,
              fat_kcal: fatG * 9,
              fat_pct: Math.round(((fatG * 9) / targetKcal) * 100),
              carbs_g: carbG,
              carbs_kcal: carbG * 4,
              carbs_pct: Math.round(((carbG * 4) / targetKcal) * 100),
              disclaimer:
                'General wellness estimate — review with a qualified healthcare professional when special health needs apply.',
            };
            out.formulas.push(
              `Macros: Protein ${weight_kg}×${pf}=${protG}g (${protKcal} kcal), Fat ${Math.round(fp * 100)}%=${fatG}g, Carbs=remaining=${carbG}g`
            );
          }
        }
      } else {
        out.notes.push('Select a coaching goal (maintenance, gentle fat loss, or gentle gain) to estimate target calories and macros.');
      }
    } else {
      out.notes.push('BMR available. Select an activity level to estimate daily energy need and macros.');
    }
  }

  return out;
}

export interface CoachDashboardSummary {
  activeCount: number;
  newCount: number;
  updatedThisWeekCount: number;
  followUpsDueCount: number;
  progressingCount: number;
  needingAttentionCount: number;
  followUpsDueCustomers: Customer[];
  needingAttentionCustomers: Customer[];
  bestOfWeek: {
    customer: Customer;
    basis: string;
    score: number;
  } | null;
}

const ACTIVE_LIKE_STATUSES = new Set(['new', 'active', 'follow-up-due', 'needs-support']);

export function getCoachDashboardSummary(
  customers: Customer[],
  readings: BodyCompositionReading[]
): CoachDashboardSummary {
  const now = Date.now();
  const weekAgo = now - 7 * 86400_000;
  const twoWeeksAgo = now - 14 * 86400_000;
  const todayStr = new Date().toISOString().slice(0, 10);

  const activeCustomers = customers.filter((c) => ACTIVE_LIKE_STATUSES.has(c.status));
  let newCount = 0;
  let updatedThisWeekCount = 0;
  const followUpsDueCustomers: Customer[] = [];
  const needingAttentionCustomers: Customer[] = [];
  let progressingCount = 0;
  const bestCandidates: Array<{ customer: Customer; basis: string; score: number }> = [];

  for (const c of activeCustomers) {
    const createdMs = Date.parse(c.created_at || '');
    const updatedMs = Date.parse(c.updated_at || '');
    if (!Number.isNaN(createdMs) && createdMs >= weekAgo) newCount += 1;
    if (!Number.isNaN(updatedMs) && updatedMs >= weekAgo) updatedThisWeekCount += 1;

    if (c.next_follow_up_at) {
      if (c.next_follow_up_at.slice(0, 10) <= todayStr) {
        followUpsDueCustomers.push(c);
      }
    } else {
      needingAttentionCustomers.push(c);
    }

    if (
      (c.status === 'needs-support' || (!Number.isNaN(updatedMs) && updatedMs < twoWeeksAgo)) &&
      !needingAttentionCustomers.some((x) => x.id === c.id)
    ) {
      needingAttentionCustomers.push(c);
    }

    const custReadings = readings
      .filter((r) => r.customer_id === c.id)
      .sort((a, b) => b.measured_at.localeCompare(a.measured_at));

    if (custReadings.length >= 2) {
      const { deltas } = compareReadings(custReadings[0], custReadings[1]);
      const wDiff = deltas.body_weight_kg;
      const fDiff = deltas.body_fat_percent;
      const mDiff = deltas.muscle_rate_percent;
      const isProgressing =
        (typeof wDiff === 'number' && wDiff < 0) ||
        (typeof fDiff === 'number' && fDiff < 0) ||
        (typeof mDiff === 'number' && mDiff > 0);
      if (isProgressing) {
        progressingCount += 1;
        const basisParts: string[] = [];
        let score = 0;
        if (typeof wDiff === 'number' && wDiff < 0) {
          basisParts.push(`Weight ${wDiff.toFixed(1)} kg`);
          score += Math.abs(wDiff);
        }
        if (typeof fDiff === 'number' && fDiff < 0) {
          basisParts.push(`Body fat ${fDiff.toFixed(1)}%`);
          score += Math.abs(fDiff) * 1.4;
        }
        if (typeof mDiff === 'number' && mDiff > 0) {
          basisParts.push(`Muscle rate +${mDiff.toFixed(1)}%`);
          score += mDiff * 1.5;
        }
        bestCandidates.push({ customer: c, basis: basisParts.join(', '), score });
      }
    }
  }

  bestCandidates.sort((a, b) => b.score - a.score);

  return {
    activeCount: activeCustomers.length,
    newCount,
    updatedThisWeekCount,
    followUpsDueCount: followUpsDueCustomers.length,
    progressingCount,
    needingAttentionCount: needingAttentionCustomers.length,
    followUpsDueCustomers,
    needingAttentionCustomers,
    bestOfWeek: bestCandidates[0] || null,
  };
}

export function formatReadingHeadline(reading: BodyCompositionReading | null): string {
  if (!reading) return 'No body-composition reading recorded yet.';
  const parts: string[] = [];
  if (reading.bmr_kcal != null) parts.push(`BMR: ${reading.bmr_kcal.toFixed(1)} kcal`);
  if (reading.body_fat_percent != null) parts.push(`Body Fat: ${reading.body_fat_percent.toFixed(1)} %`);
  if (reading.visceral_fat != null) parts.push(`VFat (Visceral Fat): ${reading.visceral_fat.toFixed(1)} %`);
  if (parts.length < 3 && reading.body_weight_kg != null) parts.push(`Weight: ${reading.body_weight_kg.toFixed(1)} kg`);
  if (parts.length < 3 && reading.bmi != null) parts.push(`BMI: ${reading.bmi.toFixed(1)}`);
  return parts.length > 0 ? parts.join(' | ') : 'Partial reading recorded';
}
