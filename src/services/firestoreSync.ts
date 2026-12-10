import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firestoreDb, handleFirestoreError, OperationType } from '../firebase';
import type {
  BodyCompositionReading,
  CatalogProduct,
  CoachProfile,
  Customer,
  CustomerPhoto,
  EngineSettings,
  FollowUp,
  HerbaDatabase,
  HerbaMemory,
  SavedReport,
  TranscriptEntry,
} from '../types';
import { createSeedDatabase } from './storage';
import { deduplicateReadingsByDate } from '../utils/readingUtils';

/** Free-tier-friendly rolling cap for cloud-persisted chat messages per coach. */
export const MAX_CLOUD_CHAT_MESSAGES = 100;

const VALID_ID_RE = /[^a-zA-Z0-9_-]/g;

export function safeDocId(raw: string, prefix = 'doc'): string {
  const cleaned = String(raw || '')
    .replace(VALID_ID_RE, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  return cleaned || `${prefix}-${Date.now()}`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampNumOrNull(val: unknown, min: number, max: number): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, n));
}

function tsToIso(ts: unknown, fallback = new Date().toISOString()): string {
  if (ts instanceof Timestamp) return ts.toDate().toISOString();
  if (typeof ts === 'string' && ts.trim()) return ts;
  return fallback;
}

export interface LoadedCloudWorkspace {
  db: HerbaDatabase;
  memory: HerbaMemory;
  messages: TranscriptEntry[];
  isNewCoach: boolean;
}

const DEFAULT_MEMORY: HerbaMemory = {
  coachingStyleNotes: '',
  rememberedFacts: [],
  lastSessionSummary: '',
  lastActiveCustomerId: '',
};

/** Ensure the root /coaches/{uid} doc exists and load all coach-scoped collections in bounded queries */
export async function loadCoachCloudWorkspace(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<LoadedCloudWorkspace> {
  const { uid, email, displayName } = params;
  const coachPath = `coaches/${uid}`;
  const coachRef = doc(firestoreDb, 'coaches', uid);

  let coachSnap;
  try {
    coachSnap = await getDoc(coachRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, coachPath);
  }

  let isNewCoach = false;
  let coach: CoachProfile;
  let settings: EngineSettings;

  if (!coachSnap.exists()) {
    isNewCoach = true;
    const defaultName = clampStr(displayName || email.split('@')[0] || 'Coach', 120);
    coach = {
      name: defaultName,
      email: clampStr(email, 200),
      phone: '',
      businessName: 'HerbaRAJ Wellness Studio',
      preferredLanguage: 'en',
      preferredUnits: 'metric',
      profileCompleted: false,
    };
    settings = {
      engineMode: 'gemini_live',
      voiceName: 'Zephyr',
      speechLanguage: 'en-IN',
      avatarStyle: 'minimal_boy',
      speakResponses: true,
      defaultCountryCode: '+91',
    };

    try {
      await setDoc(coachRef, {
        ownerId: uid,
        name: coach.name,
        email: coach.email,
        phone: '',
        businessName: coach.businessName,
        preferredLanguage: coach.preferredLanguage,
        preferredUnits: coach.preferredUnits,
        profileCompleted: false,
        voiceName: settings.voiceName,
        speechLanguage: settings.speechLanguage,
        avatarStyle: settings.avatarStyle,
        speakResponses: settings.speakResponses,
        defaultCountryCode: settings.defaultCountryCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, coachPath);
    }

    // Initialize default memory doc
    const memPath = `coaches/${uid}/memory/primary`;
    try {
      await setDoc(doc(firestoreDb, 'coaches', uid, 'memory', 'primary'), {
        ownerId: uid,
        coachingStyleNotes: '',
        rememberedFacts: [],
        lastSessionSummary: '',
        lastActiveCustomerId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, memPath);
    }

    return {
      db: {
        coach,
        customers: [],
        readings: [],
        followUps: [],
        customProducts: [],
        savedReports: [],
        customerPhotos: [],
        settings,
        telemetry: createSeedDatabase().telemetry,
      },
      memory: { ...DEFAULT_MEMORY },
      messages: [],
      isNewCoach: true,
    };
  }

  const cData = coachSnap.data() as Record<string, unknown>;
  coach = {
    name: clampStr(cData.name || displayName || 'Coach', 120),
    email: clampStr(cData.email || email, 200),
    phone: clampStr(cData.phone || '', 40),
    businessName: clampStr(cData.businessName || 'HerbaRAJ Wellness Studio', 160),
    preferredLanguage: clampStr(cData.preferredLanguage || 'en', 20),
    preferredUnits: cData.preferredUnits === 'imperial' ? 'imperial' : 'metric',
    profileCompleted: Boolean(cData.profileCompleted),
  };
  settings = {
    engineMode: 'gemini_live',
    voiceName: clampStr(cData.voiceName || 'Zephyr', 40),
    speechLanguage:
      cData.speechLanguage === 'ta-IN' ||
      cData.speechLanguage === 'en-IN' ||
      cData.speechLanguage === 'en-US' ||
      cData.speechLanguage === 'tanglish'
        ? cData.speechLanguage
        : 'en-IN',
    avatarStyle:
      cData.avatarStyle === 'handsome_boy' ||
      cData.avatarStyle === 'cute_robot' ||
      cData.avatarStyle === 'holo_blob'
        ? cData.avatarStyle
        : 'minimal_boy',
    speakResponses: cData.speakResponses !== false,
    defaultCountryCode: clampStr(cData.defaultCountryCode || '+91', 8) || '+91',
  };
  isNewCoach = !coach.profileCompleted;

  // Fetch all subcollections in parallel with strict ownerId scope + limits
  const [
    memSnap,
    customersSnap,
    readingsSnap,
    followUpsSnap,
    productsSnap,
    reportsSnap,
    messagesSnap,
    photosSnap,
  ] = await Promise.all([
    (async () => {
      const p = `coaches/${uid}/memory/primary`;
      try {
        return await getDoc(doc(firestoreDb, 'coaches', uid, 'memory', 'primary'));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, p);
      }
    })(),
    (async () => {
      const p = `coaches/${uid}/customers`;
      try {
        return await getDocs(
          query(collection(firestoreDb, p), where('ownerId', '==', uid), limit(200))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, p);
      }
    })(),
    (async () => {
      const p = `coaches/${uid}/readings`;
      try {
        return await getDocs(
          query(collection(firestoreDb, p), where('ownerId', '==', uid), limit(400))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, p);
      }
    })(),
    (async () => {
      const p = `coaches/${uid}/followUps`;
      try {
        return await getDocs(
          query(collection(firestoreDb, p), where('ownerId', '==', uid), limit(200))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, p);
      }
    })(),
    (async () => {
      const p = `coaches/${uid}/customProducts`;
      try {
        return await getDocs(
          query(collection(firestoreDb, p), where('ownerId', '==', uid), limit(100))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, p);
      }
    })(),
    (async () => {
      const p = `coaches/${uid}/savedReports`;
      try {
        return await getDocs(
          query(collection(firestoreDb, p), where('ownerId', '==', uid), limit(80))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, p);
      }
    })(),
    (async () => {
      const p = `coaches/${uid}/messages`;
      try {
        return await getDocs(
          query(collection(firestoreDb, p), where('ownerId', '==', uid), limit(250))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, p);
      }
    })(),
    (async () => {
      const p = `coaches/${uid}/customerPhotos`;
      try {
        return await getDocs(
          query(collection(firestoreDb, p), where('ownerId', '==', uid), limit(300))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, p);
      }
    })(),
  ]);

  let memory: HerbaMemory = { ...DEFAULT_MEMORY };
  if (memSnap.exists()) {
    const m = memSnap.data() as Record<string, unknown>;
    memory = {
      coachingStyleNotes: clampStr(m.coachingStyleNotes || '', 2000),
      rememberedFacts: Array.isArray(m.rememberedFacts)
        ? m.rememberedFacts.filter((f): f is string => typeof f === 'string').slice(0, 25)
        : [],
      lastSessionSummary: clampStr(m.lastSessionSummary || '', 2000),
      lastActiveCustomerId: clampStr(m.lastActiveCustomerId || '', 128),
    };
  } else {
    const memPath = `coaches/${uid}/memory/primary`;
    try {
      await setDoc(doc(firestoreDb, 'coaches', uid, 'memory', 'primary'), {
        ownerId: uid,
        coachingStyleNotes: '',
        rememberedFacts: [],
        lastSessionSummary: '',
        lastActiveCustomerId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, memPath);
    }
  }

  const customers: Customer[] = customersSnap.docs
    .map((d) => {
      const r = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        name: clampStr(r.name, 120),
        email: clampStr(r.email || '', 200),
        phone: clampStr(r.phone || '', 40),
        age: typeof r.age === 'number' ? r.age : null,
        dob: clampStr(r.dob || '', 20),
        gender: clampStr(r.gender || '', 30),
        height_cm: typeof r.height_cm === 'number' ? r.height_cm : null,
        goal: clampStr(r.goal || '', 400),
        secondary_goals: clampStr(r.secondary_goals || '', 400),
        program_start_date: clampStr(r.program_start_date || '', 30),
        starting_weight_kg: typeof r.starting_weight_kg === 'number' ? r.starting_weight_kg : null,
        current_weight_kg: typeof r.current_weight_kg === 'number' ? r.current_weight_kg : null,
        latest_feeling: clampStr(r.latest_feeling || '', 600),
        customer_words: clampStr(r.customer_words || '', 600),
        intake_source: r.intake_source === 'customer_intro' ? 'customer_intro' : 'coach',
        status: (r.status as Customer['status']) || 'active',
        consent_status: (r.consent_status as Customer['consent_status']) || 'granted',
        consent_date: clampStr(r.consent_date || '', 40),
        consent_note: clampStr(r.consent_note || '', 400),
        notes: clampStr(r.notes || '', 2000),
        next_follow_up_at: clampStr(r.next_follow_up_at || '', 40),
        created_at: tsToIso(r.createdAt),
        updated_at: tsToIso(r.updatedAt),
      } as Customer;
    })
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  const rawReadings: BodyCompositionReading[] = readingsSnap.docs
    .map((d) => {
      const r = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        customer_id: String(r.customer_id || ''),
        measured_at: String(r.measured_at || ''),
        source_type: (r.source_type as BodyCompositionReading['source_type']) || 'manual',
        body_weight_kg: typeof r.body_weight_kg === 'number' ? r.body_weight_kg : null,
        bmi: typeof r.bmi === 'number' ? r.bmi : null,
        body_fat_percent: typeof r.body_fat_percent === 'number' ? r.body_fat_percent : null,
        muscle_rate_percent: typeof r.muscle_rate_percent === 'number' ? r.muscle_rate_percent : null,
        body_water_percent: typeof r.body_water_percent === 'number' ? r.body_water_percent : null,
        bone_mass_kg: typeof r.bone_mass_kg === 'number' ? r.bone_mass_kg : null,
        bmr_kcal: typeof r.bmr_kcal === 'number' ? r.bmr_kcal : null,
        metabolic_age: typeof r.metabolic_age === 'number' ? r.metabolic_age : null,
        visceral_fat: typeof r.visceral_fat === 'number' ? r.visceral_fat : null,
        subcutaneous_fat_percent:
          typeof r.subcutaneous_fat_percent === 'number' ? r.subcutaneous_fat_percent : null,
        protein_mass_kg: typeof r.protein_mass_kg === 'number' ? r.protein_mass_kg : null,
        muscle_mass_kg: typeof r.muscle_mass_kg === 'number' ? r.muscle_mass_kg : null,
        weight_without_fat_kg:
          typeof r.weight_without_fat_kg === 'number' ? r.weight_without_fat_kg : null,
        skeletal_muscle_mass_kg:
          typeof r.skeletal_muscle_mass_kg === 'number' ? r.skeletal_muscle_mass_kg : null,
        obesity_level: typeof r.obesity_level === 'string' ? r.obesity_level : null,
        obesity_grade: typeof r.obesity_grade === 'string' ? r.obesity_grade : null,
        source_notes: typeof r.source_notes === 'string' ? r.source_notes : undefined,
        created_at: tsToIso(r.createdAt),
      } as BodyCompositionReading;
    })
    .sort((a, b) => b.measured_at.localeCompare(a.measured_at));

  const { unique: readings, mergedReplacements } = deduplicateReadingsByDate(rawReadings);

  // One-time cleanup of any legacy duplicate same-date reading docs in Firestore
  if (mergedReplacements.length > 0) {
    const validCustomerIds = new Set(customers.map((c) => c.id));
    await Promise.all(
      mergedReplacements.map(async ({ replacement, obsoleteIds }) => {
        if (!validCustomerIds.has(replacement.customer_id)) return;
        const previousPrimaryId = replacement.id;
        const freshId = `read-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        try {
          await createReadingCloud(uid, { ...replacement, id: freshId });
          replacement.id = freshId;
          await Promise.all([
            deleteReadingCloud(uid, previousPrimaryId).catch(() => undefined),
            ...obsoleteIds.map((oldId) => deleteReadingCloud(uid, oldId).catch(() => undefined)),
          ]);
        } catch {
          // Non-fatal: in-memory state is already cleanly deduplicated
        }
      })
    );
  }

  const followUps: FollowUp[] = followUpsSnap.docs
    .map((d) => {
      const r = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        customer_id: String(r.customer_id || ''),
        due_at: String(r.due_at || ''),
        completed_at: typeof r.completed_at === 'string' ? r.completed_at : undefined,
        summary: String(r.summary || ''),
        status: r.status === 'completed' ? 'completed' : 'pending',
      } as FollowUp;
    })
    .sort((a, b) => a.due_at.localeCompare(b.due_at));

  const customProducts: CatalogProduct[] = productsSnap.docs.map((d) => {
    const r = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      name: String(r.name || ''),
      category: String(r.category || 'Core Nutrition'),
      market: (r.market as CatalogProduct['market']) || 'Global',
      sku_variants: typeof r.sku_variants === 'string' ? r.sku_variants : undefined,
      short_description: String(r.short_description || ''),
      detailed_description: String(r.detailed_description || ''),
      nutrition_highlights:
        typeof r.nutrition_highlights === 'string' ? r.nutrition_highlights : undefined,
      ingredients: typeof r.ingredients === 'string' ? r.ingredients : undefined,
      preparation: typeof r.preparation === 'string' ? r.preparation : undefined,
      usage_guidance: typeof r.usage_guidance === 'string' ? r.usage_guidance : undefined,
      allergen_information:
        typeof r.allergen_information === 'string' ? r.allergen_information : undefined,
      storage_information:
        typeof r.storage_information === 'string' ? r.storage_information : undefined,
      source_reference: typeof r.source_reference === 'string' ? r.source_reference : undefined,
      page_number: typeof r.page_number === 'number' ? r.page_number : null,
      isCustom: true,
    };
  });

  const savedReports: SavedReport[] = reportsSnap.docs
    .map((d) => {
      const r = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        customer_id: String(r.customer_id || ''),
        customer_name: String(r.customer_name || ''),
        report_type: r.report_type === 'certificate' ? 'certificate' : 'summary',
        title: String(r.title || ''),
        html: String(r.html || ''),
        coach_note: typeof r.coach_note === 'string' ? r.coach_note : undefined,
        created_at: tsToIso(r.createdAt),
      } as SavedReport;
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const allMessages: TranscriptEntry[] = messagesSnap.docs
    .map((d) => {
      const r = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        role: (r.role as TranscriptEntry['role']) || 'herba',
        text: String(r.text || ''),
        toolsUsed: Array.isArray(r.toolsUsed)
          ? r.toolsUsed.filter((t): t is string => typeof t === 'string')
          : undefined,
        timestamp: tsToIso(r.createdAt),
      } as TranscriptEntry;
    })
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  // Automatically prune older messages beyond the latest MAX_CLOUD_CHAT_MESSAGES
  const excessMessages =
    allMessages.length > MAX_CLOUD_CHAT_MESSAGES
      ? allMessages.slice(0, allMessages.length - MAX_CLOUD_CHAT_MESSAGES)
      : [];
  if (excessMessages.length > 0) {
    void clearChatMessagesCloud(
      uid,
      excessMessages.map((m) => m.id)
    ).catch(() => undefined);
  }
  const messages: TranscriptEntry[] = allMessages.slice(-MAX_CLOUD_CHAT_MESSAGES);

  const customerPhotos: CustomerPhoto[] = photosSnap.docs
    .map((d) => {
      const r = d.data() as Record<string, unknown>;
      const rawType = String(r.photo_type || 'after');
      const photoType: CustomerPhoto['photo_type'] =
        rawType === 'profile' || rawType === 'before' ? rawType : 'after';
      return {
        id: d.id,
        customer_id: String(r.customer_id || ''),
        photo_type: photoType,
        captured_date: clampStr(r.captured_date || '', 40),
        caption: typeof r.caption === 'string' ? clampStr(r.caption, 240) : '',
        image_data: String(r.image_data || ''),
        created_at: tsToIso(r.createdAt),
      } as CustomerPhoto;
    })
    .filter((p) => Boolean(p.image_data && p.customer_id))
    .sort((a, b) =>
      b.captured_date.localeCompare(a.captured_date) || b.created_at.localeCompare(a.created_at)
    );

  return {
    db: {
      coach,
      customers,
      readings,
      followUps,
      customProducts,
      savedReports,
      customerPhotos,
      settings,
      telemetry: createSeedDatabase().telemetry,
    },
    memory,
    messages,
    isNewCoach,
  };
}

export async function updateCoachProfileCloud(uid: string, profile: CoachProfile): Promise<void> {
  const path = `coaches/${uid}`;
  try {
    await updateDoc(doc(firestoreDb, 'coaches', uid), {
      name: clampStr(profile.name || 'Coach', 120),
      email: clampStr(profile.email || '', 200),
      phone: clampStr(profile.phone || '', 40),
      businessName: clampStr(profile.businessName || '', 160),
      preferredLanguage: clampStr(profile.preferredLanguage || 'en', 20),
      preferredUnits: profile.preferredUnits === 'imperial' ? 'imperial' : 'metric',
      profileCompleted: profile.profileCompleted !== false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateCoachSettingsCloud(
  uid: string,
  settings: EngineSettings
): Promise<void> {
  const path = `coaches/${uid}`;
  try {
    await updateDoc(doc(firestoreDb, 'coaches', uid), {
      voiceName: clampStr(settings.voiceName || 'Zephyr', 40),
      speechLanguage:
        settings.speechLanguage === 'ta-IN' ||
        settings.speechLanguage === 'en-IN' ||
        settings.speechLanguage === 'en-US' ||
        settings.speechLanguage === 'tanglish'
          ? settings.speechLanguage
          : 'en-IN',
      avatarStyle:
        settings.avatarStyle === 'handsome_boy' ||
        settings.avatarStyle === 'cute_robot' ||
        settings.avatarStyle === 'holo_blob'
          ? settings.avatarStyle
          : 'minimal_boy',
      speakResponses: Boolean(settings.speakResponses),
      defaultCountryCode: clampStr(settings.defaultCountryCode || '+91', 8) || '+91',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveHerbaMemoryCloud(uid: string, memory: HerbaMemory): Promise<void> {
  const path = `coaches/${uid}/memory/primary`;
  const cleanFacts = (memory.rememberedFacts || [])
    .map((f) => clampStr(f, 300))
    .filter(Boolean)
    .slice(-25);

  const payload = {
    coachingStyleNotes: clampStr(memory.coachingStyleNotes || '', 2000),
    rememberedFacts: cleanFacts,
    lastSessionSummary: clampStr(memory.lastSessionSummary || '', 2000),
    lastActiveCustomerId: clampStr(memory.lastActiveCustomerId || '', 128),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(firestoreDb, 'coaches', uid, 'memory', 'primary'), payload);
  } catch {
    try {
      await setDoc(doc(firestoreDb, 'coaches', uid, 'memory', 'primary'), {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function appendChatMessageCloud(
  uid: string,
  entry: TranscriptEntry
): Promise<void> {
  const docId = safeDocId(entry.id, 'msg');
  const path = `coaches/${uid}/messages/${docId}`;
  const cleanText = clampStr(entry.text, 8000);
  if (!cleanText) return;

  const payload: Record<string, unknown> = {
    ownerId: uid,
    role: entry.role,
    text: cleanText,
    createdAt: serverTimestamp(),
  };
  if (entry.toolsUsed && entry.toolsUsed.length > 0) {
    payload.toolsUsed = entry.toolsUsed
      .map((t) => clampStr(t, 80))
      .filter(Boolean)
      .slice(0, 10);
  }

  try {
    await setDoc(doc(firestoreDb, 'coaches', uid, 'messages', docId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function clearChatMessagesCloud(uid: string, messageIds: string[]): Promise<void> {
  await Promise.all(
    messageIds.map(async (rawId) => {
      const docId = safeDocId(rawId, 'msg');
      const path = `coaches/${uid}/messages/${docId}`;
      try {
        await deleteDoc(doc(firestoreDb, 'coaches', uid, 'messages', docId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    })
  );
}

function buildCustomerFields(c: Partial<Customer>) {
  return {
    name: clampStr(c.name || 'Customer', 120),
    email: clampStr(c.email || '', 200),
    phone: clampStr(c.phone || '', 40),
    age: clampNumOrNull(c.age, 0, 140),
    dob: clampStr(c.dob || '', 20),
    gender: clampStr(c.gender || '', 30),
    height_cm: clampNumOrNull(c.height_cm, 40, 260),
    goal: clampStr(c.goal || '', 400),
    secondary_goals: clampStr(c.secondary_goals || '', 400),
    program_start_date: clampStr(c.program_start_date || '', 30),
    starting_weight_kg: clampNumOrNull(c.starting_weight_kg, 10, 400),
    current_weight_kg: clampNumOrNull(c.current_weight_kg, 10, 400),
    latest_feeling: clampStr(c.latest_feeling || '', 600),
    customer_words: clampStr(c.customer_words || '', 600),
    status: c.status || 'active',
    consent_status: c.consent_status || 'granted',
    consent_date: clampStr(c.consent_date || '', 40),
    consent_note: clampStr(c.consent_note || '', 400),
    notes: clampStr(c.notes || '', 2000),
    next_follow_up_at: clampStr(c.next_follow_up_at || '', 40),
  };
}

export async function createCustomerCloud(uid: string, customer: Customer): Promise<void> {
  const docId = safeDocId(customer.id, 'cust');
  const path = `coaches/${uid}/customers/${docId}`;
  try {
    await setDoc(doc(firestoreDb, 'coaches', uid, 'customers', docId), {
      ownerId: uid,
      ...buildCustomerFields(customer),
      intake_source: customer.intake_source === 'customer_intro' ? 'customer_intro' : 'coach',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCustomerCloud(
  uid: string,
  customer: Customer
): Promise<void> {
  const docId = safeDocId(customer.id, 'cust');
  const path = `coaches/${uid}/customers/${docId}`;
  try {
    await updateDoc(doc(firestoreDb, 'coaches', uid, 'customers', docId), {
      ...buildCustomerFields(customer),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCustomerCascadeCloud(
  uid: string,
  customerId: string,
  readingIds: string[],
  followUpIds: string[],
  reportIds: string[],
  photoIds: string[] = []
): Promise<void> {
  const safeCustId = safeDocId(customerId, 'cust');
  await Promise.all([
    ...readingIds.map((rid) => deleteReadingCloud(uid, rid)),
    ...followUpIds.map((fid) => deleteFollowUpCloud(uid, fid)),
    ...reportIds.map((repId) => deleteSavedReportCloud(uid, repId)),
    ...photoIds.map((pid) => deleteCustomerPhotoCloud(uid, pid)),
  ]);
  const path = `coaches/${uid}/customers/${safeCustId}`;
  try {
    await deleteDoc(doc(firestoreDb, 'coaches', uid, 'customers', safeCustId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createCustomerPhotoCloud(
  uid: string,
  photo: CustomerPhoto
): Promise<void> {
  const docId = safeDocId(photo.id, 'photo');
  const path = `coaches/${uid}/customerPhotos/${docId}`;
  try {
    await setDoc(doc(firestoreDb, 'coaches', uid, 'customerPhotos', docId), {
      ownerId: uid,
      customer_id: safeDocId(photo.customer_id, 'cust'),
      photo_type: photo.photo_type,
      captured_date: clampStr(photo.captured_date || new Date().toISOString().slice(0, 10), 40),
      caption: clampStr(photo.caption || '', 240),
      image_data: String(photo.image_data || '').slice(0, 240000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCustomerPhotoCloud(uid: string, photoId: string): Promise<void> {
  const docId = safeDocId(photoId, 'photo');
  const path = `coaches/${uid}/customerPhotos/${docId}`;
  try {
    await deleteDoc(doc(firestoreDb, 'coaches', uid, 'customerPhotos', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createCustomerPhotoIfMissingCloud(
  uid: string,
  photo: CustomerPhoto
): Promise<void> {
  const docId = safeDocId(photo.id, 'photo');
  const existing = await getDoc(doc(firestoreDb, 'coaches', uid, 'customerPhotos', docId));
  if (!existing.exists()) {
    await createCustomerPhotoCloud(uid, photo);
  }
}

export async function createReadingCloud(
  uid: string,
  reading: BodyCompositionReading
): Promise<void> {
  const docId = safeDocId(reading.id, 'read');
  const path = `coaches/${uid}/readings/${docId}`;
  try {
    await setDoc(doc(firestoreDb, 'coaches', uid, 'readings', docId), {
      ownerId: uid,
      customer_id: safeDocId(reading.customer_id, 'cust'),
      measured_at: clampStr(reading.measured_at || new Date().toISOString().slice(0, 10), 40),
      source_type: reading.source_type || 'manual',
      body_weight_kg: clampNumOrNull(reading.body_weight_kg, 10, 400),
      bmi: clampNumOrNull(reading.bmi, 5, 100),
      body_fat_percent: clampNumOrNull(reading.body_fat_percent, 1, 80),
      muscle_rate_percent: clampNumOrNull(reading.muscle_rate_percent, 1, 90),
      body_water_percent: clampNumOrNull(reading.body_water_percent, 10, 90),
      bone_mass_kg: clampNumOrNull(reading.bone_mass_kg, 0.2, 20),
      bmr_kcal: clampNumOrNull(reading.bmr_kcal, 400, 6000),
      metabolic_age: clampNumOrNull(reading.metabolic_age, 5, 130),
      visceral_fat: clampNumOrNull(reading.visceral_fat, 0, 60),
      subcutaneous_fat_percent: clampNumOrNull(reading.subcutaneous_fat_percent, 0, 80),
      protein_mass_kg: clampNumOrNull(reading.protein_mass_kg, 1, 80),
      muscle_mass_kg: clampNumOrNull(reading.muscle_mass_kg, 1, 150),
      weight_without_fat_kg: clampNumOrNull(reading.weight_without_fat_kg, 5, 250),
      skeletal_muscle_mass_kg: clampNumOrNull(reading.skeletal_muscle_mass_kg, 1, 150),
      obesity_level: reading.obesity_level ? clampStr(reading.obesity_level, 80) : null,
      obesity_grade: reading.obesity_grade ? clampStr(reading.obesity_grade, 80) : null,
      source_notes: reading.source_notes ? clampStr(reading.source_notes, 500) : null,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteReadingCloud(uid: string, readingId: string): Promise<void> {
  const docId = safeDocId(readingId, 'read');
  const path = `coaches/${uid}/readings/${docId}`;
  try {
    await deleteDoc(doc(firestoreDb, 'coaches', uid, 'readings', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createFollowUpCloud(uid: string, followUp: FollowUp): Promise<void> {
  const docId = safeDocId(followUp.id, 'fu');
  const path = `coaches/${uid}/followUps/${docId}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      customer_id: safeDocId(followUp.customer_id, 'cust'),
      due_at: clampStr(followUp.due_at || new Date().toISOString().slice(0, 10), 40),
      summary: clampStr(followUp.summary || 'Routine check-in', 600),
      status: followUp.status === 'completed' ? 'completed' : 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (followUp.completed_at) {
      payload.completed_at = clampStr(followUp.completed_at, 40);
    }
    await setDoc(doc(firestoreDb, 'coaches', uid, 'followUps', docId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function completeFollowUpCloud(
  uid: string,
  followUpId: string,
  completedAtIso: string
): Promise<void> {
  const docId = safeDocId(followUpId, 'fu');
  const path = `coaches/${uid}/followUps/${docId}`;
  try {
    await updateDoc(doc(firestoreDb, 'coaches', uid, 'followUps', docId), {
      status: 'completed',
      completed_at: clampStr(completedAtIso, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFollowUpCloud(uid: string, followUpId: string): Promise<void> {
  const docId = safeDocId(followUpId, 'fu');
  const path = `coaches/${uid}/followUps/${docId}`;
  try {
    await deleteDoc(doc(firestoreDb, 'coaches', uid, 'followUps', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertCustomProductCloud(
  uid: string,
  product: CatalogProduct,
  isUpdate: boolean
): Promise<void> {
  const docId = safeDocId(product.id, 'prod');
  const path = `coaches/${uid}/customProducts/${docId}`;
  const commonFields = {
    name: clampStr(product.name || 'Custom Product', 160),
    category: clampStr(product.category || 'Core Nutrition', 80),
    market: product.market === 'US' || product.market === 'India' ? product.market : 'Global',
    sku_variants: clampStr(product.sku_variants || '', 600),
    short_description: clampStr(product.short_description || '', 600),
    detailed_description: clampStr(product.detailed_description || '', 3000),
    nutrition_highlights: clampStr(product.nutrition_highlights || '', 1000),
    ingredients: clampStr(product.ingredients || '', 1500),
    preparation: clampStr(product.preparation || '', 1000),
    usage_guidance: clampStr(product.usage_guidance || '', 1000),
    allergen_information: clampStr(product.allergen_information || '', 1000),
    storage_information: clampStr(product.storage_information || '', 400),
    source_reference: clampStr(product.source_reference || 'Coach Custom Entry', 300),
    page_number: clampNumOrNull(product.page_number, 0, 2000),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isUpdate) {
      await updateDoc(doc(firestoreDb, 'coaches', uid, 'customProducts', docId), commonFields);
    } else {
      await setDoc(doc(firestoreDb, 'coaches', uid, 'customProducts', docId), {
        ownerId: uid,
        ...commonFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function createSavedReportCloud(uid: string, report: SavedReport): Promise<void> {
  const docId = safeDocId(report.id, 'rep');
  const path = `coaches/${uid}/savedReports/${docId}`;
  try {
    await setDoc(doc(firestoreDb, 'coaches', uid, 'savedReports', docId), {
      ownerId: uid,
      customer_id: safeDocId(report.customer_id, 'cust'),
      customer_name: clampStr(report.customer_name || 'Customer', 120),
      report_type: report.report_type === 'certificate' ? 'certificate' : 'summary',
      title: clampStr(report.title || 'Wellness Report', 200),
      html: clampStr(report.html || '<p>Report</p>', 180000),
      coach_note: clampStr(report.coach_note || '', 2000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteSavedReportCloud(uid: string, reportId: string): Promise<void> {
  const docId = safeDocId(reportId, 'rep');
  const path = `coaches/${uid}/savedReports/${docId}`;
  try {
    await deleteDoc(doc(firestoreDb, 'coaches', uid, 'savedReports', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/** Idempotent upsert helpers for seeding & backup restore (never violates immutable createdAt rule) */
export async function upsertCustomerCloud(uid: string, customer: Customer): Promise<void> {
  const docId = safeDocId(customer.id, 'cust');
  const existing = await getDoc(doc(firestoreDb, 'coaches', uid, 'customers', docId));
  if (existing.exists()) {
    await updateCustomerCloud(uid, customer);
  } else {
    await createCustomerCloud(uid, customer);
  }
}

export async function createReadingIfMissingCloud(
  uid: string,
  reading: BodyCompositionReading
): Promise<void> {
  const docId = safeDocId(reading.id, 'read');
  const existing = await getDoc(doc(firestoreDb, 'coaches', uid, 'readings', docId));
  if (!existing.exists()) {
    await createReadingCloud(uid, reading);
  }
}

export async function createFollowUpIfMissingCloud(uid: string, followUp: FollowUp): Promise<void> {
  const docId = safeDocId(followUp.id, 'fu');
  const existing = await getDoc(doc(firestoreDb, 'coaches', uid, 'followUps', docId));
  if (!existing.exists()) {
    await createFollowUpCloud(uid, followUp);
  }
}

export async function createSavedReportIfMissingCloud(
  uid: string,
  report: SavedReport
): Promise<void> {
  const docId = safeDocId(report.id, 'rep');
  const existing = await getDoc(doc(firestoreDb, 'coaches', uid, 'savedReports', docId));
  if (!existing.exists()) {
    await createSavedReportCloud(uid, report);
  }
}

/** Explicitly seed starter sample customers (customers FIRST so referential checks pass!) */
export async function seedStarterCustomersCloud(uid: string): Promise<HerbaDatabase> {
  const seed = createSeedDatabase();
  // Step 1: Upsert customers first (required by customerExists() rule)
  await Promise.all(seed.customers.map((c) => upsertCustomerCloud(uid, c)));
  // Step 2: Create readings and followUps linked to those customers if missing
  await Promise.all([
    ...seed.readings.map((r) => createReadingIfMissingCloud(uid, r)),
    ...seed.followUps.map((f) => createFollowUpIfMissingCloud(uid, f)),
  ]);
  return seed;
}
