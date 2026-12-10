import type { HerbaDatabase } from '../types';

const DB_NAME = 'HerbaRAJ_Workspace_DB';
const DB_VERSION = 1;
const STORE_NAME = 'workspace_state';
const RECORD_KEY = 'primary_v1';
const LOCAL_FALLBACK_KEY = 'herbaraj_workspace_v1';

export function createSeedDatabase(): HerbaDatabase {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86400_000).toISOString();
  const daysAhead = (n: number) => new Date(now.getTime() + n * 86400_000).toISOString().slice(0, 10);

  return {
    coach: {
      name: 'Coach-Sathya',
      email: 'coach.sathya@herbaraj.wellness',
      phone: '+91 98400 22190',
      businessName: 'HerbaRAJ Botanical Wellness Studio',
      preferredLanguage: 'en',
      preferredUnits: 'metric',
    },
    customers: [
      {
        id: 'cust-suganthi',
        name: 'Suganthi',
        email: 'suganthi@example.com',
        phone: '+91 98401 44512',
        age: 34,
        gender: 'Female',
        height_cm: 162,
        goal: 'Body-composition improvement, Better energy',
        program_start_date: daysAgo(28).slice(0, 10),
        starting_weight_kg: 61.8,
        current_weight_kg: 60.4,
        latest_feeling: 'Feeling steady energy in mornings with Formula 1 and Aloe.',
        intake_source: 'coach',
        status: 'active',
        consent_status: 'granted',
        consent_date: daysAgo(28).slice(0, 10),
        notes: 'Prefers morning shake with soy beverage; tracks hydration daily.',
        created_at: daysAgo(28),
        updated_at: daysAgo(1),
        next_follow_up_at: '',
      },
      {
        id: 'cust-ravi',
        name: 'Ravi Kumar',
        email: 'ravi.kumar@example.com',
        phone: '+91 98842 11904',
        age: 39,
        gender: 'Male',
        height_cm: 175,
        goal: 'Weight loss, Muscle support',
        program_start_date: daysAgo(42).slice(0, 10),
        starting_weight_kg: 86.4,
        current_weight_kg: 82.9,
        latest_feeling: 'Motivated after seeing visceral fat drop and better morning walks.',
        intake_source: 'coach',
        status: 'active',
        consent_status: 'granted',
        consent_date: daysAgo(42).slice(0, 10),
        notes: 'Consistent 35-minute brisk walk 5x/week. Adds Personalized Protein Powder.',
        created_at: daysAgo(42),
        updated_at: daysAgo(2),
        next_follow_up_at: today,
      },
      {
        id: 'cust-priya',
        name: 'Priya Nair',
        email: 'priya.nair@example.com',
        phone: '+91 97908 33821',
        age: 29,
        gender: 'Female',
        height_cm: 165,
        goal: 'Improved eating routine, Improved hydration',
        program_start_date: daysAgo(5).slice(0, 10),
        starting_weight_kg: 66.2,
        current_weight_kg: 65.8,
        latest_feeling: 'Excited about new breakfast routine and afternoon Herbal Tea.',
        intake_source: 'customer_intro',
        status: 'new',
        consent_status: 'granted',
        consent_date: daysAgo(5).slice(0, 10),
        notes: 'Busy office schedule; needs simple lunch & hydration reminders.',
        created_at: daysAgo(5),
        updated_at: daysAgo(1),
        next_follow_up_at: daysAhead(3),
      },
    ],
    readings: [
      {
        id: 'read-sug-1',
        customer_id: 'cust-suganthi',
        measured_at: today,
        source_type: 'manual',
        bmr_kcal: 1455.0,
        body_fat_percent: 17.3,
        visceral_fat: 6.1,
        body_water_percent: 59.0,
        protein_mass_kg: 18.6,
        body_weight_kg: null,
        bmi: null,
        subcutaneous_fat_percent: null,
        muscle_rate_percent: null,
        bone_mass_kg: null,
        metabolic_age: null,
        muscle_mass_kg: null,
        weight_without_fat_kg: null,
        skeletal_muscle_mass_kg: null,
        obesity_level: null,
        obesity_grade: null,
        source_notes: 'Morning wellness studio check-in',
        created_at: daysAgo(0),
      },
      {
        id: 'read-ravi-1',
        customer_id: 'cust-ravi',
        measured_at: daysAgo(21).slice(0, 10),
        source_type: 'device',
        body_weight_kg: 85.2,
        bmi: 27.8,
        bmr_kcal: 1810,
        body_fat_percent: 25.4,
        visceral_fat: 11.2,
        subcutaneous_fat_percent: 20.1,
        muscle_rate_percent: 45.2,
        body_water_percent: 53.5,
        protein_mass_kg: 16.4,
        bone_mass_kg: 3.1,
        metabolic_age: 43,
        created_at: daysAgo(21),
      },
      {
        id: 'read-ravi-2',
        customer_id: 'cust-ravi',
        measured_at: daysAgo(10).slice(0, 10),
        source_type: 'device',
        body_weight_kg: 84.1,
        bmi: 27.5,
        bmr_kcal: 1825,
        body_fat_percent: 24.5,
        visceral_fat: 10.6,
        subcutaneous_fat_percent: 19.4,
        muscle_rate_percent: 46.0,
        body_water_percent: 54.4,
        protein_mass_kg: 16.9,
        bone_mass_kg: 3.1,
        metabolic_age: 42,
        created_at: daysAgo(10),
      },
      {
        id: 'read-ravi-3',
        customer_id: 'cust-ravi',
        measured_at: daysAgo(2).slice(0, 10),
        source_type: 'screenshot',
        body_weight_kg: 82.9,
        bmi: 27.1,
        bmr_kcal: 1842,
        body_fat_percent: 23.6,
        visceral_fat: 9.9,
        subcutaneous_fat_percent: 18.7,
        muscle_rate_percent: 46.8,
        body_water_percent: 55.2,
        protein_mass_kg: 17.4,
        bone_mass_kg: 3.2,
        metabolic_age: 40,
        source_notes: 'Extracted from smart scale screenshot',
        created_at: daysAgo(2),
      },
      {
        id: 'read-priya-1',
        customer_id: 'cust-priya',
        measured_at: daysAgo(5).slice(0, 10),
        source_type: 'manual',
        body_weight_kg: 66.2,
        bmi: 24.3,
        bmr_kcal: 1412,
        body_fat_percent: 28.1,
        visceral_fat: 6.5,
        body_water_percent: 52.8,
        muscle_rate_percent: 41.2,
        created_at: daysAgo(5),
      },
      {
        id: 'read-priya-2',
        customer_id: 'cust-priya',
        measured_at: daysAgo(1).slice(0, 10),
        source_type: 'manual',
        body_weight_kg: 65.8,
        bmi: 24.2,
        bmr_kcal: 1418,
        body_fat_percent: 27.8,
        visceral_fat: 6.4,
        body_water_percent: 53.6,
        muscle_rate_percent: 41.6,
        created_at: daysAgo(1),
      },
    ],
    followUps: [
      {
        id: 'fu-ravi-1',
        customer_id: 'cust-ravi',
        due_at: today,
        summary: 'Review weekly body composition progress & celebrate 2.3 kg drop',
        status: 'pending',
      },
      {
        id: 'fu-priya-1',
        customer_id: 'cust-priya',
        due_at: daysAhead(3),
        summary: 'First week hydration & Formula 1 breakfast check-in',
        status: 'pending',
      },
    ],
    customProducts: [],
    savedReports: [],
    customerPhotos: [],
    settings: {
      engineMode: 'gemini_live',
      voiceName: 'Zephyr',
      speechLanguage: 'en-IN',
      avatarStyle: 'minimal_boy',
      speakResponses: true,
      defaultCountryCode: '+91',
    },
    telemetry: {
      totalRequests: 0,
      succeededRequests: 0,
      errorCount: 0,
      promptTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      lastModel: 'Not called yet',
      lastStatus: 'Ready (Server Managed)',
    },
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadDatabase(): Promise<HerbaDatabase> {
  try {
    const db = await openDB();
    const record = await new Promise<HerbaDatabase | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => resolve(req.result as HerbaDatabase | undefined);
      req.onerror = () => reject(req.error);
    });
    if (record && record.coach && Array.isArray(record.customers)) {
      return {
        ...record,
        customerPhotos: Array.isArray(record.customerPhotos) ? record.customerPhotos : [],
        settings: {
          engineMode: 'gemini_live',
          voiceName: record.settings?.voiceName || 'Zephyr',
          speechLanguage:
            record.settings?.speechLanguage && record.settings.speechLanguage !== 'auto'
              ? record.settings.speechLanguage
              : 'en-IN',
          avatarStyle: record.settings?.avatarStyle || 'minimal_boy',
          speakResponses: record.settings?.speakResponses ?? true,
          defaultCountryCode: record.settings?.defaultCountryCode || '+91',
        },
      };
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HerbaDatabase;
      if (parsed && parsed.coach && Array.isArray(parsed.customers)) {
        return {
          ...parsed,
          customerPhotos: Array.isArray(parsed.customerPhotos) ? parsed.customerPhotos : [],
          settings: {
            engineMode: 'gemini_live',
            voiceName: parsed.settings?.voiceName || 'Zephyr',
            speechLanguage:
              parsed.settings?.speechLanguage && parsed.settings.speechLanguage !== 'auto'
                ? parsed.settings.speechLanguage
                : 'en-IN',
            avatarStyle: parsed.settings?.avatarStyle || 'minimal_boy',
            speakResponses: parsed.settings?.speakResponses ?? true,
            defaultCountryCode: parsed.settings?.defaultCountryCode || '+91',
          },
        };
      }
    }
  } catch {
    // ignore corrupted localStorage
  }

  const seed = createSeedDatabase();
  await saveDatabase(seed);
  return seed;
}

export async function saveDatabase(data: HerbaDatabase): Promise<void> {
  try {
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(data));
  } catch {
    // quota fallback handled by IndexedDB
  }
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // IndexedDB unavailable (e.g. private mode); localStorage already written
  }
}
