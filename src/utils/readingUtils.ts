import type { BodyCompositionReading } from '../types';

export function getLocalTodayIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeReadingDate(measuredAt?: string | null): string {
  const cleaned = String(measuredAt || '').trim();
  const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(cleaned);
  if (isoMatch) return isoMatch[1];
  if (cleaned) {
    const parsed = new Date(cleaned);
    if (!Number.isNaN(parsed.getTime())) {
      return getLocalTodayIso(parsed);
    }
  }
  return getLocalTodayIso();
}

function pickNum(
  incomingVal: number | null | undefined,
  existingVal: number | null | undefined
): number | null {
  if (typeof incomingVal === 'number' && Number.isFinite(incomingVal)) return incomingVal;
  if (typeof existingVal === 'number' && Number.isFinite(existingVal)) return existingVal;
  return null;
}

function pickStr(
  incomingVal: string | null | undefined,
  existingVal: string | null | undefined
): string | null {
  if (typeof incomingVal === 'string' && incomingVal.trim() !== '') return incomingVal.trim();
  if (typeof existingVal === 'string' && existingVal.trim() !== '') return existingVal.trim();
  return null;
}

function overlayReadingFields(
  base: Partial<BodyCompositionReading>,
  incoming: Partial<BodyCompositionReading>
): Omit<BodyCompositionReading, 'id' | 'created_at' | 'customer_id' | 'measured_at' | 'source_type'> {
  return {
    body_weight_kg: pickNum(incoming.body_weight_kg, base.body_weight_kg),
    bmi: pickNum(incoming.bmi, base.bmi),
    body_fat_percent: pickNum(incoming.body_fat_percent, base.body_fat_percent),
    muscle_rate_percent: pickNum(incoming.muscle_rate_percent, base.muscle_rate_percent),
    body_water_percent: pickNum(incoming.body_water_percent, base.body_water_percent),
    bone_mass_kg: pickNum(incoming.bone_mass_kg, base.bone_mass_kg),
    bmr_kcal: pickNum(incoming.bmr_kcal, base.bmr_kcal),
    metabolic_age: pickNum(incoming.metabolic_age, base.metabolic_age),
    visceral_fat: pickNum(incoming.visceral_fat, base.visceral_fat),
    subcutaneous_fat_percent: pickNum(
      incoming.subcutaneous_fat_percent,
      base.subcutaneous_fat_percent
    ),
    protein_mass_kg: pickNum(incoming.protein_mass_kg, base.protein_mass_kg),
    muscle_mass_kg: pickNum(incoming.muscle_mass_kg, base.muscle_mass_kg),
    weight_without_fat_kg: pickNum(incoming.weight_without_fat_kg, base.weight_without_fat_kg),
    skeletal_muscle_mass_kg: pickNum(
      incoming.skeletal_muscle_mass_kg,
      base.skeletal_muscle_mass_kg
    ),
    obesity_level: pickStr(incoming.obesity_level, base.obesity_level),
    obesity_grade: pickStr(incoming.obesity_grade, base.obesity_grade),
    source_notes: pickStr(incoming.source_notes, base.source_notes) ?? undefined,
  };
}

/**
 * Merges any existing readings for the same customer & date (oldest -> newest)
 * and overwrites every provided (non-null) incoming field on top, producing
 * one authoritative reading for that date with no duplicates.
 */
export function mergeReadingsForDate(
  existingSameDate: BodyCompositionReading[],
  incoming: Omit<BodyCompositionReading, 'id' | 'created_at'>,
  newId: string,
  createdAtIso: string
): BodyCompositionReading {
  const orderedExisting = [...existingSameDate].sort((a, b) =>
    (a.created_at || '').localeCompare(b.created_at || '')
  );

  let accumulated: Partial<BodyCompositionReading> = {};
  for (const prev of orderedExisting) {
    accumulated = {
      ...accumulated,
      ...overlayReadingFields(accumulated, prev),
    };
  }

  const mergedFields = overlayReadingFields(accumulated, incoming);

  return {
    id: newId,
    customer_id: incoming.customer_id,
    measured_at: normalizeReadingDate(incoming.measured_at),
    source_type: incoming.source_type || orderedExisting[orderedExisting.length - 1]?.source_type || 'manual',
    ...mergedFields,
    created_at: createdAtIso,
  };
}

/**
 * Ensures strictly one reading per (customer_id, YYYY-MM-DD).
 * If duplicates exist for the same customer & date, merges older -> newer
 * so the latest non-null values win, keeping the newest reading's ID.
 */
export function deduplicateReadingsByDate(readings: BodyCompositionReading[]): {
  unique: BodyCompositionReading[];
  mergedReplacements: Array<{
    replacement: BodyCompositionReading;
    obsoleteIds: string[];
  }>;
} {
  const groups = new Map<string, BodyCompositionReading[]>();
  for (const r of readings) {
    const dateKey = normalizeReadingDate(r.measured_at);
    const key = `${r.customer_id}::${dateKey}`;
    const list = groups.get(key);
    if (list) list.push(r);
    else groups.set(key, [r]);
  }

  const unique: BodyCompositionReading[] = [];
  const mergedReplacements: Array<{
    replacement: BodyCompositionReading;
    obsoleteIds: string[];
  }> = [];

  for (const list of groups.values()) {
    if (list.length === 1) {
      const only = list[0];
      const normDate = normalizeReadingDate(only.measured_at);
      unique.push(only.measured_at === normDate ? only : { ...only, measured_at: normDate });
      continue;
    }

    const ordered = [...list].sort((a, b) =>
      (a.created_at || '').localeCompare(b.created_at || '')
    );
    const newest = ordered[ordered.length - 1];
    const older = ordered.slice(0, -1);

    const merged = mergeReadingsForDate(
      older,
      {
        customer_id: newest.customer_id,
        measured_at: normalizeReadingDate(newest.measured_at),
        source_type: newest.source_type,
        body_weight_kg: newest.body_weight_kg,
        bmi: newest.bmi,
        body_fat_percent: newest.body_fat_percent,
        muscle_rate_percent: newest.muscle_rate_percent,
        body_water_percent: newest.body_water_percent,
        bone_mass_kg: newest.bone_mass_kg,
        bmr_kcal: newest.bmr_kcal,
        metabolic_age: newest.metabolic_age,
        visceral_fat: newest.visceral_fat,
        subcutaneous_fat_percent: newest.subcutaneous_fat_percent,
        protein_mass_kg: newest.protein_mass_kg,
        muscle_mass_kg: newest.muscle_mass_kg,
        weight_without_fat_kg: newest.weight_without_fat_kg,
        skeletal_muscle_mass_kg: newest.skeletal_muscle_mass_kg,
        obesity_level: newest.obesity_level,
        obesity_grade: newest.obesity_grade,
        source_notes: newest.source_notes,
      },
      newest.id,
      newest.created_at
    );

    unique.push(merged);
    mergedReplacements.push({
      replacement: merged,
      obsoleteIds: older.map((o) => o.id),
    });
  }

  unique.sort(
    (a, b) =>
      b.measured_at.localeCompare(a.measured_at) || b.created_at.localeCompare(a.created_at)
  );

  return { unique, mergedReplacements };
}
