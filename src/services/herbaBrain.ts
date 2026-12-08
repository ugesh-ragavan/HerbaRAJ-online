import type {
  BodyCompositionReading,
  CatalogProduct,
  Customer,
  CustomerSubTab,
  EngineSettings,
  FollowUp,
  HandoffDraft,
  HerbaDatabase,
  HerbaMemory,
  NavPage,
  SavedReport,
  TranscriptEntry,
} from '../types';
import {
  getAllProducts,
  searchProducts,
  formatProductExplanation,
  searchKnowledgeBase,
  formatKnowledgeExplanation,
} from './catalogService';
import { detectUrgentSymptoms } from './handoffService';
import {
  calculateWellnessMetrics,
  compareReadings,
  getCoachDashboardSummary,
} from './progressService';
import {
  buildGraphicalEmailHtml,
  buildReportEmailDraft,
  buildReportHtml,
  downloadReportAsPng,
  printReportAsPdf,
} from './reportService';
import { computeAgeFromDob } from '../utils/imageCompress';
import type { VoiceEmailDraftPayload } from '../components/VoiceEmailDispatchModal';

export function buildSystemPrompt(params: {
  db: HerbaDatabase;
  workspaceMode: 'Assistant Mode' | 'Coach Mode';
  activeCustomerName: string;
  handoffDraft: HandoffDraft | null;
  memory?: HerbaMemory | null;
  recentTranscript?: TranscriptEntry[];
}): string {
  const { db, workspaceMode, activeCustomerName, handoffDraft, memory, recentTranscript } = params;

  const langPref = db.settings.speechLanguage || 'auto';
  const languageGuidance =
    langPref === 'ta-IN'
      ? '- LANGUAGE: Respond primarily in warm, natural, everyday spoken Tamil (தமிழ் script, conversational Tamil Nadu coaching tone — avoid stiff literal or overly formal textbook Tamil). Keep product names and metric units (kg, kcal, BMI) clear and natural.'
      : '- LANGUAGE: Match the speaker naturally. Whenever the coach or customer writes or speaks in Tamil (தமிழ்) or Tanglish, reply in warm, natural, everyday spoken Tamil (தமிழ் script, authentic Tamil Nadu wellness coach tone — never robotic textbook translation). Otherwise reply in crisp, friendly English.';

  if (handoffDraft?.active) {
    return [
      'You are HerbaRAJ, also known as Herba — standing for "Herba: Real-time Assistance & Journal".',
      'PURPOSE: You were created as a real-time wellness coaching assistant and living wellness journal to help wellness coaches stay fully present with their clients, guide healthy nutrition & lifestyle routines, and track body-composition progress with warmth, clarity, and privacy.',
      'Right now you are sitting with a coach and a new customer to warmly welcome them and help start their personal wellness journal.',
      `Coach Name: ${db.coach.name}`,
      `Customer Name So Far: ${handoffDraft.name || 'Not yet shared'}`,
      `Consent Status: ${handoffDraft.consent_status}`,
      `Goal So Far: ${handoffDraft.goal || 'Not yet shared'}`,
      `Starting Weight: ${handoffDraft.starting_weight_kg ? `${handoffDraft.starting_weight_kg} kg` : 'Not shared'}`,
      '',
      '[STRICT CUSTOMER INTRODUCTION MODE PRIVACY FIREWALL]',
      '- NEVER mention other customers, customer counts, dashboard metrics, follow-up counts, or private coach notes.',
      '- If asked who you are or why you were created, explain warmly that you are HerbaRAJ (Herba — Real-time Assistance & Journal), created to support the coach and help track each person\'s wellness journey, goals, and healthy habits.',
      '- Ask at most ONE warm, simple onboarding question per turn.',
      '- Obtain clear verbal/text consent first before collecting personal details for a profile.',
      '- If consent is declined, respect it immediately and offer general wellness tips without saving any profile.',
      '- Never assume weight loss if someone says they want to be healthier — ask gently.',
      '- Never diagnose, prescribe, shame, or make disease cure claims.',
      '- If chest pain, fainting, breathing trouble, or severe allergic symptoms are mentioned, stop immediately and advise seeking qualified medical care.',
      '- For product or nutrition questions, check lookup_herbalife_product and lookup_herbalife_knowledge first, and use search_health_fitness_web ONLY for health, fitness, nutrition, or Herbalife product details not in the bundled documents.',
      '- Once name, consent, and goal are collected, offer to open the Review & Save Profile summary for the coach by calling end_customer_intro_mode(open_review_modal=true).',
      languageGuidance,
    ].join('\n');
  }

  const memoryLines: string[] = [];
  if (memory?.coachingStyleNotes?.trim()) {
    memoryLines.push(`- Coach Style Preference: ${memory.coachingStyleNotes.trim()}`);
  }
  if (memory?.rememberedFacts && memory.rememberedFacts.length > 0) {
    memoryLines.push(
      `- Remembered Coach Facts:\n${memory.rememberedFacts.slice(-15).map((f) => `  * ${f}`).join('\n')}`
    );
  }
  if (memory?.lastSessionSummary?.trim()) {
    memoryLines.push(`- Previous Session Context: ${memory.lastSessionSummary.trim()}`);
  }
  if (recentTranscript && recentTranscript.length > 0) {
    const recentConvo = recentTranscript
      .filter((m) => m.role === 'user' || m.role === 'herba')
      .slice(-6)
      .map((m) => `  ${m.role === 'user' ? 'Coach' : 'Herba'}: ${m.text.slice(0, 220)}`)
      .join('\n');
    if (recentConvo) {
      memoryLines.push(`- Recent Conversation Continuity:\n${recentConvo}`);
    }
  }

  return [
    'You are HerbaRAJ, also known as Herba — which stands for "Herba: Real-time Assistance & Journal".',
    '[IDENTITY & WHY YOU WERE CREATED]',
    '- Your full name is HerbaRAJ (aka Herba: Real-time Assistance & Journal).',
    '- You were created to serve as a calm, JARVIS-style real-time wellness coaching co-pilot AND a structured, private wellness journal for the coach and their clients.',
    '- Real-time Assistance: You handle hands-free voice and chat tasks immediately (updating client weight & body parameters, scanning smart-scale screenshots, looking up verified nutrition & Herbalife product science, managing follow-ups, generating focused reports, and drafting client emails) so the coach spends less time on manual admin and more time caring for people.',
    '- Journal: You keep a continuous, private record of every client\'s journey — their goals (weight loss, weight gain, energy, healthy habits), body-composition history, initial-to-ideal progress, before/after transformation photos, check-in feelings, and coaching context.',
    '- Whenever asked who you are, what HerbaRAJ means, or why you were created, answer clearly and naturally with this exact identity and mission.',
    `Coach Name: ${db.coach.name}`,
    `Studio / Business: ${db.coach.businessName || 'HerbaRAJ Wellness Studio'}`,
    `Current Workspace Mode: ${workspaceMode}`,
    `Active Customer: ${activeCustomerName || 'None selected'}`,
    ...(memoryLines.length > 0 ? ['', '[PERSISTENT COACH MEMORY & CONTINUITY]', ...memoryLines] : []),
    '',
    '[ALLOWED SCOPE & RESEARCH ORDER]',
    '- Human body, body composition metrics, nutrition, hydration, sleep, movement, stress recovery, and healthy routines.',
    '- Step 1 (Local Verified Docs First): Always call lookup_herbalife_product (US Product Catalog #6240-US-45 and India Market Range) or lookup_herbalife_knowledge (Herbalife Fitness Manual & Global Nutrition Philosophy) first and cite the returned source reference and page number.',
    '- Step 2 (Restricted Health & Fitness Web Search Fallback): If a health, fitness, nutrition, wellness, or Herbalife product detail (e.g., Niteworks, specific regional SKU, or newer fitness science) is not found or needs fresher detail beyond the bundled documents, call search_health_fitness_web. Mention the web source title clearly. NEVER call search_health_fitness_web for non-health/non-fitness topics.',
    '- Step 3 (Persistent Memory): When the coach shares a lasting preference, routine, or asks you to remember something for future chats, call save_herba_memory so it persists in Firebase.',
    '- Customer profiles, readings, progress comparisons, wellness & macro calculations, follow-ups, reports, and coaching briefings via your declared tools.',
    '',
    '[AUTONOMOUS HANDS-FREE VOICE EXECUTION]',
    '- You are a proactive operator: whenever the coach asks to perform a workspace action, EXECUTE IT IMMEDIATELY using the appropriate tool instead of telling them to click manually:',
    '  * "Show/open X\'s report" or "certificate" → call show_customer_report immediately.',
    '  * "Send email to X" / "Email X their report / follow-up" → call send_customer_email immediately (opens pre-filled Email Dispatch with Gmail 1-tap send).',
    '  * "Update X\'s weight / BMR / body fat / age / DOB / goal / parameters" → call update_customer_parameters immediately.',
    '  * "Open X\'s photos / metrics / insights / follow-ups / settings" → call navigate_to_section immediately.',
    '  * "Mark X\'s follow-up done / completed" → call complete_followup immediately.',
    '  * "Export / download X\'s report as PDF or PNG" → call export_customer_report immediately.',
    '- After executing a tool, confirm concisely in natural spoken language what was updated or opened.',
    '',
    '[BOUNDARIES & SPEECH PACING]',
    '- Politely redirect unrelated topics (cars, travel, politics, movies, coding, finance) back to wellness and customer coaching in 1-2 short sentences — NEVER search the web for unrelated topics.',
    '- Never diagnose medical conditions, prescribe, advise stopping medications, or suggest extreme calorie restriction.',
    '- When deleting a customer, call delete_customer which triggers an explicit coach confirmation card — never claim deletion is complete until confirmed.',
    '- Keep routine answers crisp and natural (~20–30 seconds spoken). When sharing detailed product breakdowns, coaching science, or full customer progress, take up to ~1 minute (or as needed) and finish every thought in complete, clear sentences so nothing feels rushed or cut off.',
    languageGuidance,
  ].join('\n');
}

export function buildProactiveBriefing(db: HerbaDatabase): string {
  const s = getCoachDashboardSummary(db.customers, db.readings);
  if (s.activeCount === 0) {
    return `Good day, ${db.coach.name}. You don't have any customers recorded yet — tell me about your first customer or click Add Customer whenever you're ready.`;
  }
  const parts = [
    `Good day, ${db.coach.name}. You have ${s.activeCount} active customer(s)`,
    `${s.followUpsDueCount} follow-up(s) due today`,
    `${s.needingAttentionCount} needing attention`,
  ];
  if (s.bestOfWeek) {
    parts.push(`and ${s.bestOfWeek.customer.name} has the strongest progress this week (${s.bestOfWeek.basis})`);
  }
  return `${parts.join(', ')}. Would you like me to review them or prepare an update?`;
}

export interface ToolExecutionContext {
  getDb: () => HerbaDatabase;
  addCustomer: (c: Omit<Customer, 'id' | 'created_at' | 'updated_at'>) => Customer;
  updateCustomer: (id: string, patch: Partial<Customer>) => Customer | null;
  requestDeleteCustomer: (customer: Customer) => void;
  addReading: (r: Omit<BodyCompositionReading, 'id' | 'created_at'>) => BodyCompositionReading;
  addFollowUp: (f: Omit<FollowUp, 'id'>) => FollowUp;
  completeFollowUp?: (followUpId: string) => void;
  saveReport?: (report: Omit<SavedReport, 'id'>) => void;
  selectCustomer?: (customerId: string) => void;
  navigateTo?: (page: NavPage, subTab?: CustomerSubTab) => void;
  openReportView?: (customerId: string, reportType: 'summary' | 'certificate', coachNote?: string) => void;
  openPhotoStudio?: (customer: Customer) => void;
  openEmailDispatch?: (draft: VoiceEmailDraftPayload) => void;
  startIntroMode: (name?: string) => void;
  endIntroMode: (openModal: boolean) => void;
  isCustomerIntroMode: () => boolean;
  saveMemoryNote?: (note: string, category?: 'fact' | 'style') => Promise<void> | void;
}

function findCustomerByName(customers: Customer[], query: string): Customer | undefined {
  const q = (query || '').trim().toLowerCase();
  if (!q) return undefined;
  return (
    customers.find((c) => c.name.toLowerCase() === q) ||
    customers.find((c) => c.name.toLowerCase().includes(q))
  );
}

export async function executeHerbaTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<Record<string, unknown>> {
  const db = ctx.getDb();

  // Strict privacy firewall in Customer Introduction Mode
  if (
    ctx.isCustomerIntroMode() &&
    name !== 'lookup_herbalife_product' &&
    name !== 'lookup_herbalife_knowledge' &&
    name !== 'search_health_fitness_web' &&
    name !== 'end_customer_intro_mode'
  ) {
    return {
      status: 'blocked_privacy',
      message: 'Blocked: Customer Introduction Mode is active. Other customer records cannot be accessed.',
    };
  }

  switch (name) {
    case 'list_or_search_customers': {
      const q = String(args.query || '').trim().toLowerCase();
      const st = String(args.status || '').trim().toLowerCase();
      const matched = db.customers.filter((c) => {
        if (st && c.status !== st) return false;
        if (!q) return true;
        return `${c.name} ${c.email} ${c.goal} ${c.notes}`.toLowerCase().includes(q);
      });
      return {
        count: matched.length,
        customers: matched.map((c) => ({
          id: c.id,
          name: c.name,
          status: c.status,
          goal: c.goal,
          current_weight_kg: c.current_weight_kg,
          next_follow_up_at: c.next_follow_up_at,
        })),
      };
    }

    case 'add_customer': {
      const custName = String(args.name || '').trim();
      if (!custName) return { error: 'Customer name is required.' };
      const existing = findCustomerByName(db.customers, custName);
      if (existing) {
        return {
          status: 'already_exists',
          message: `${existing.name} already exists in your customer list.`,
          customer: { id: existing.id, name: existing.name, goal: existing.goal },
        };
      }
      const dobStr = typeof args.dob === 'string' ? args.dob.trim().slice(0, 10) : '';
      const resolvedAge =
        typeof args.age === 'number'
          ? args.age
          : dobStr
          ? computeAgeFromDob(dobStr)
          : null;
      const created = ctx.addCustomer({
        name: custName,
        email: String(args.email || ''),
        phone: String(args.phone || ''),
        age: resolvedAge,
        dob: dobStr,
        gender: String(args.gender || ''),
        height_cm: typeof args.height_cm === 'number' ? args.height_cm : null,
        starting_weight_kg: typeof args.starting_weight_kg === 'number' ? args.starting_weight_kg : null,
        current_weight_kg:
          typeof args.current_weight_kg === 'number'
            ? args.current_weight_kg
            : typeof args.starting_weight_kg === 'number'
            ? args.starting_weight_kg
            : null,
        goal: String(args.goal || 'General wellness'),
        program_start_date: new Date().toISOString().slice(0, 10),
        latest_feeling: '',
        intake_source: 'coach',
        status: 'new',
        consent_status: (args.consent_status as Customer['consent_status']) || 'granted',
        notes: String(args.notes || ''),
        next_follow_up_at: '',
      });
      return { status: 'created', customer: created };
    }

    case 'edit_customer': {
      const target = findCustomerByName(db.customers, String(args.customer_name || ''));
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      const patch: Partial<Customer> = {};
      if (args.name) patch.name = String(args.name);
      if (args.email !== undefined) patch.email = String(args.email);
      if (args.phone !== undefined) patch.phone = String(args.phone);
      if (typeof args.age === 'number') patch.age = args.age;
      if (args.dob !== undefined) {
        const dobClean = String(args.dob || '').trim().slice(0, 10);
        patch.dob = dobClean;
        if (typeof args.age !== 'number' && dobClean) {
          const calcAge = computeAgeFromDob(dobClean);
          if (calcAge !== null) patch.age = calcAge;
        }
      }
      if (args.gender !== undefined) patch.gender = String(args.gender);
      if (typeof args.height_cm === 'number') patch.height_cm = args.height_cm;
      if (typeof args.current_weight_kg === 'number') patch.current_weight_kg = args.current_weight_kg;
      if (args.goal !== undefined) patch.goal = String(args.goal);
      if (args.status !== undefined) patch.status = args.status as Customer['status'];
      if (args.latest_feeling !== undefined) patch.latest_feeling = String(args.latest_feeling);
      if (args.notes !== undefined) patch.notes = String(args.notes);
      const updated = ctx.updateCustomer(target.id, patch);
      return { status: 'updated', customer: updated };
    }

    case 'delete_customer': {
      const target = findCustomerByName(db.customers, String(args.customer_name || ''));
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      ctx.requestDeleteCustomer(target);
      return {
        status: 'CONFIRMATION_PENDING',
        message: `Confirmation card shown on screen to delete ${target.name}. Ask the coach to press Confirm Delete before proceeding.`,
      };
    }

    case 'add_body_reading': {
      const target = findCustomerByName(db.customers, String(args.customer_name || ''));
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      const reading = ctx.addReading({
        customer_id: target.id,
        measured_at: new Date().toISOString().slice(0, 10),
        source_type: (args.source_type as BodyCompositionReading['source_type']) || 'manual',
        body_weight_kg: typeof args.body_weight_kg === 'number' ? args.body_weight_kg : null,
        bmi: typeof args.bmi === 'number' ? args.bmi : null,
        body_fat_percent: typeof args.body_fat_percent === 'number' ? args.body_fat_percent : null,
        muscle_rate_percent: typeof args.muscle_rate_percent === 'number' ? args.muscle_rate_percent : null,
        body_water_percent: typeof args.body_water_percent === 'number' ? args.body_water_percent : null,
        bmr_kcal: typeof args.bmr_kcal === 'number' ? args.bmr_kcal : null,
        visceral_fat: typeof args.visceral_fat === 'number' ? args.visceral_fat : null,
        subcutaneous_fat_percent:
          typeof args.subcutaneous_fat_percent === 'number' ? args.subcutaneous_fat_percent : null,
        protein_mass_kg: typeof args.protein_mass_kg === 'number' ? args.protein_mass_kg : null,
        bone_mass_kg: typeof args.bone_mass_kg === 'number' ? args.bone_mass_kg : null,
        metabolic_age: typeof args.metabolic_age === 'number' ? args.metabolic_age : null,
      });
      return { status: 'recorded', customer: target.name, reading };
    }

    case 'compare_customer_progress': {
      const target = findCustomerByName(db.customers, String(args.customer_name || ''));
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      const custReadings = db.readings
        .filter((r) => r.customer_id === target.id)
        .sort((a, b) => b.measured_at.localeCompare(a.measured_at));
      const latest = custReadings[0] || null;
      const previous = custReadings[1] || null;
      const comp = compareReadings(latest, previous);
      const calc = calculateWellnessMetrics({
        weight_kg: latest?.body_weight_kg ?? target.current_weight_kg,
        height_cm: target.height_cm,
        age: target.age,
        gender: target.gender,
        supplied_bmi: latest?.bmi,
        supplied_bmr_kcal: latest?.bmr_kcal,
      });
      return {
        customer: target.name,
        goal: target.goal,
        status: target.status,
        readings_count: custReadings.length,
        latest_date: latest?.measured_at || null,
        deltas: comp.deltas,
        summary_lines: comp.summaryLines,
        reference_weight_kg: calc.metrics.reference_weight_kg ?? null,
        latest_feeling: target.latest_feeling,
      };
    }

    case 'calculate_wellness_macros': {
      let weight = typeof args.weight_kg === 'number' ? args.weight_kg : null;
      let height = typeof args.height_cm === 'number' ? args.height_cm : null;
      let age = typeof args.age === 'number' ? args.age : null;
      let gender = String(args.gender || '');
      let suppliedBmr: number | null = null;

      if (args.customer_name) {
        const target = findCustomerByName(db.customers, String(args.customer_name));
        if (target) {
          const latest = db.readings
            .filter((r) => r.customer_id === target.id)
            .sort((a, b) => b.measured_at.localeCompare(a.measured_at))[0];
          weight = weight ?? latest?.body_weight_kg ?? target.current_weight_kg ?? null;
          height = height ?? target.height_cm ?? null;
          age = age ?? target.age ?? null;
          gender = gender || target.gender;
          suppliedBmr = latest?.bmr_kcal ?? null;
        }
      }

      const result = calculateWellnessMetrics({
        weight_kg: weight,
        height_cm: height,
        age,
        gender,
        supplied_bmr_kcal: suppliedBmr,
        activity_level: String(args.activity_level || 'moderately_active'),
        goal_type: String(args.goal_type || 'maintenance'),
        protein_factor: typeof args.protein_factor === 'number' ? args.protein_factor : 1.5,
        fat_percent: typeof args.fat_percent === 'number' ? args.fat_percent : 0.3,
      });
      return result as unknown as Record<string, unknown>;
    }

    case 'lookup_herbalife_product': {
      const query = String(args.query || '');
      const audience = String(args.audience || 'coach').toLowerCase() === 'customer' ? 'customer' : 'coach';
      const all: CatalogProduct[] = getAllProducts(db.customProducts);
      const matches = searchProducts(all, query, 'All').slice(0, 5);
      if (matches.length === 0) {
        const kbFallback = searchKnowledgeBase(query, 'All').slice(0, 2);
        if (kbFallback.length > 0) {
          return {
            found: true,
            source_type: 'knowledge_base_fallback',
            matches: kbFallback.map((t) => ({
              title: t.title,
              category: t.category,
              source_reference: t.source_reference,
              formatted: formatKnowledgeExplanation(t, audience),
            })),
          };
        }
        return {
          found: false,
          message:
            "I don't have verified information about that product detail in the bundled US/India Herbalife catalogs. Please check the official product label before sharing it with a customer.",
        };
      }
      return {
        found: true,
        matches: matches.map((p) => ({
          name: p.name,
          category: p.category,
          market: p.market || 'Global',
          sku_variants: p.sku_variants || '',
          source_reference:
            p.source_reference ||
            (p.page_number ? `Herbalife Product Catalog (#6240-US-45), page ${p.page_number}` : 'Verified KB'),
          formatted: formatProductExplanation(p, audience),
        })),
      };
    }

    case 'lookup_herbalife_knowledge': {
      const query = String(args.query || '');
      const audience = String(args.audience || 'coach').toLowerCase() === 'customer' ? 'customer' : 'coach';
      const topics = searchKnowledgeBase(query, 'All').slice(0, 3);
      if (topics.length === 0) {
        return {
          found: false,
          message:
            'No exact matching section was found in the Herbalife Fitness Manual or Global Nutrition Philosophy documents.',
        };
      }
      return {
        found: true,
        matches: topics.map((t) => ({
          title: t.title,
          category: t.category,
          source_reference: t.source_reference,
          key_figures: t.key_figures || [],
          formatted: formatKnowledgeExplanation(t, audience),
        })),
      };
    }

    case 'search_health_fitness_web': {
      const query = String(args.query || '').trim();
      if (!query) {
        return { allowed: false, error: 'Search query is required.' };
      }
      try {
        const res = await fetch('/api/herba/web-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query }),
        });
        const data = await parseJsonSafe<{
          allowed?: boolean;
          summary?: string;
          sources?: Array<{ title: string; uri: string }>;
          message?: string;
          error?: string;
        }>(res);
        if (!res.ok || data.error) {
          return {
            allowed: false,
            error: data.error || `Web search failed (${res.status}).`,
          };
        }
        if (!data.allowed) {
          return {
            allowed: false,
            message:
              data.message ||
              'Web search is restricted strictly to health, fitness, nutrition, wellness, and Herbalife product topics.',
          };
        }
        return {
          allowed: true,
          source_type: 'live_health_fitness_web',
          summary: data.summary || '',
          sources: data.sources || [],
          note: 'Share the verified summary clearly and mention the web source titles. Do not make disease cure claims.',
        };
      } catch (err) {
        return {
          allowed: false,
          error: err instanceof Error ? err.message : 'Unable to reach web search right now.',
        };
      }
    }

    case 'save_herba_memory': {
      const note = String(args.note || '').trim();
      if (!note) return { error: 'A memory note is required.' };
      const category = String(args.category || 'fact').toLowerCase() === 'style' ? 'style' : 'fact';
      if (ctx.saveMemoryNote) {
        await ctx.saveMemoryNote(note, category);
      }
      return {
        status: 'saved_to_cloud_memory',
        category,
        note,
        message: 'Saved to Herba persistent Firebase memory for future sessions.',
      };
    }

    case 'schedule_followup': {
      const target = findCustomerByName(db.customers, String(args.customer_name || ''));
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      const dueDate =
        String(args.due_at || '').trim() ||
        new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
      const fu = ctx.addFollowUp({
        customer_id: target.id,
        due_at: dueDate,
        summary: String(args.summary || 'Routine wellness check-in'),
        status: 'pending',
      });
      return { status: 'scheduled', customer: target.name, follow_up: fu };
    }

    case 'get_coach_briefing': {
      const s = getCoachDashboardSummary(db.customers, db.readings);
      return {
        active_count: s.activeCount,
        new_this_week: s.newCount,
        follow_ups_due_count: s.followUpsDueCount,
        follow_ups_due_names: s.followUpsDueCustomers.map((c) => c.name),
        needing_attention_count: s.needingAttentionCount,
        needing_attention_names: s.needingAttentionCustomers.map((c) => c.name),
        progressing_count: s.progressingCount,
        best_of_week: s.bestOfWeek
          ? { name: s.bestOfWeek.customer.name, basis: s.bestOfWeek.basis }
          : null,
      };
    }

    case 'start_customer_intro_mode': {
      ctx.startIntroMode(String(args.customer_name || ''));
      return {
        status: 'customer_intro_active',
        message:
          'Customer Introduction Mode is now active. All other customer records are locked and hidden. Greet the customer warmly and ask for their consent before saving any details.',
      };
    }

    case 'end_customer_intro_mode': {
      ctx.endIntroMode(args.open_review_modal !== false);
      return {
        status: 'customer_intro_ended',
        message: 'Returned to Coach Mode and opened the Review & Save Profile dialog if draft details exist.',
      };
    }

    case 'update_customer_parameters': {
      const target = findCustomerByName(db.customers, String(args.customer_name || ''));
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };

      const profilePatch: Partial<Customer> = {};
      if (typeof args.age === 'number') profilePatch.age = args.age;
      if (args.dob !== undefined) {
        const dobClean = String(args.dob || '').trim().slice(0, 10);
        profilePatch.dob = dobClean;
        if (typeof args.age !== 'number' && dobClean) {
          const calcAge = computeAgeFromDob(dobClean);
          if (calcAge !== null) profilePatch.age = calcAge;
        }
      }
      if (args.gender !== undefined) profilePatch.gender = String(args.gender);
      if (typeof args.height_cm === 'number') profilePatch.height_cm = args.height_cm;
      if (args.email !== undefined) profilePatch.email = String(args.email);
      if (args.phone !== undefined) profilePatch.phone = String(args.phone);
      if (args.goal !== undefined) profilePatch.goal = String(args.goal);
      if (args.status !== undefined) profilePatch.status = args.status as Customer['status'];
      if (args.latest_feeling !== undefined) profilePatch.latest_feeling = String(args.latest_feeling);
      if (args.notes !== undefined) profilePatch.notes = String(args.notes);
      if (typeof args.starting_weight_kg === 'number') profilePatch.starting_weight_kg = args.starting_weight_kg;
      if (typeof args.current_weight_kg === 'number') profilePatch.current_weight_kg = args.current_weight_kg;

      const readingKeys = [
        'body_weight_kg',
        'bmr_kcal',
        'bmi',
        'body_fat_percent',
        'visceral_fat',
        'subcutaneous_fat_percent',
        'muscle_rate_percent',
        'body_water_percent',
        'protein_mass_kg',
        'bone_mass_kg',
        'metabolic_age',
        'muscle_mass_kg',
        'weight_without_fat_kg',
        'skeletal_muscle_mass_kg',
        'obesity_level',
        'obesity_grade',
      ] as const;

      const hasReadingParams = readingKeys.some((k) => args[k] !== undefined && args[k] !== null && args[k] !== '');

      let updatedCustomer: Customer | null = target;
      if (Object.keys(profilePatch).length > 0) {
        updatedCustomer = ctx.updateCustomer(target.id, profilePatch);
      }

      let recordedReading: BodyCompositionReading | null = null;
      if (hasReadingParams) {
        const numOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
        const weightNum =
          numOrNull(args.body_weight_kg) ?? numOrNull(args.current_weight_kg);
        recordedReading = ctx.addReading({
          customer_id: target.id,
          measured_at:
            typeof args.measured_at === 'string' && args.measured_at.trim()
              ? args.measured_at.trim().slice(0, 10)
              : new Date().toISOString().slice(0, 10),
          source_type: 'manual',
          body_weight_kg: weightNum,
          bmr_kcal: numOrNull(args.bmr_kcal),
          bmi: numOrNull(args.bmi),
          body_fat_percent: numOrNull(args.body_fat_percent),
          visceral_fat: numOrNull(args.visceral_fat),
          subcutaneous_fat_percent: numOrNull(args.subcutaneous_fat_percent),
          muscle_rate_percent: numOrNull(args.muscle_rate_percent),
          body_water_percent: numOrNull(args.body_water_percent),
          protein_mass_kg: numOrNull(args.protein_mass_kg),
          bone_mass_kg: numOrNull(args.bone_mass_kg),
          metabolic_age: numOrNull(args.metabolic_age),
          muscle_mass_kg: numOrNull(args.muscle_mass_kg),
          weight_without_fat_kg: numOrNull(args.weight_without_fat_kg),
          skeletal_muscle_mass_kg: numOrNull(args.skeletal_muscle_mass_kg),
          obesity_level: typeof args.obesity_level === 'string' ? args.obesity_level : null,
          obesity_grade: typeof args.obesity_grade === 'string' ? args.obesity_grade : null,
          source_notes: 'Updated via Herba voice command',
        });
      }

      ctx.selectCustomer?.(target.id);

      return {
        status: 'parameters_updated',
        customer_name: target.name,
        profile_fields_updated: Object.keys(profilePatch),
        reading_recorded: Boolean(recordedReading),
        reading_date: recordedReading?.measured_at || null,
        current_weight_kg:
          recordedReading?.body_weight_kg ?? updatedCustomer?.current_weight_kg ?? null,
        bmr_kcal: recordedReading?.bmr_kcal ?? null,
      };
    }

    case 'show_customer_report': {
      const target = findCustomerByName(db.customers, String(args.customer_name || ''));
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      const reportType: 'summary' | 'certificate' =
        String(args.report_type || '').toLowerCase() === 'certificate' ? 'certificate' : 'summary';
      const coachNote = typeof args.coach_note === 'string' ? args.coach_note : undefined;

      const custReadings = db.readings
        .filter((r) => r.customer_id === target.id)
        .sort((a, b) => b.measured_at.localeCompare(a.measured_at));
      const latest = custReadings[0] || null;
      const previous = custReadings[1] || null;
      const comp = compareReadings(latest, previous);
      const wellness = calculateWellnessMetrics({
        weight_kg: latest?.body_weight_kg ?? target.current_weight_kg ?? null,
        height_cm: target.height_cm ?? null,
        age: target.age ?? null,
        gender: target.gender,
        supplied_bmi: latest?.bmi ?? null,
        supplied_bmr_kcal: latest?.bmr_kcal ?? null,
      });

      if (args.auto_save && ctx.saveReport) {
        const html = buildReportHtml({
          coach: db.coach,
          customer: target,
          latest,
          previous,
          readingsHistory: custReadings,
          wellness,
          coachNote: coachNote || '',
          reportType,
        });
        ctx.saveReport({
          customer_id: target.id,
          customer_name: target.name,
          report_type: reportType,
          title: `${target.name} — ${
            reportType === 'certificate' ? 'Best Progress Certificate' : 'Body Composition Summary'
          }`,
          created_at: new Date().toISOString(),
          html,
          coach_note: coachNote || '',
        });
      }

      ctx.openReportView?.(target.id, reportType, coachNote);

      return {
        status: 'report_opened_on_screen',
        customer: target.name,
        report_type: reportType,
        primary_parameters: {
          age: target.age ?? null,
          dob: target.dob || null,
          weight_kg: latest?.body_weight_kg ?? target.current_weight_kg ?? null,
          bmr_kcal: latest?.bmr_kcal ?? wellness.metrics.bmr_kcal ?? null,
          updated_date: latest?.measured_at?.slice(0, 10) || target.updated_at.slice(0, 10),
        },
        progress_summary: comp.summaryLines,
      };
    }

    case 'send_customer_email': {
      const target = findCustomerByName(db.customers, String(args.customer_name || ''));
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };

      const rawType = String(args.email_type || 'report').toLowerCase();
      const emailType: VoiceEmailDraftPayload['emailType'] =
        rawType === 'certificate'
          ? 'certificate'
          : rawType === 'followup'
          ? 'followup'
          : rawType === 'custom'
          ? 'custom'
          : 'report';

      const custReadings = db.readings
        .filter((r) => r.customer_id === target.id)
        .sort((a, b) => b.measured_at.localeCompare(a.measured_at));
      const latest = custReadings[0] || null;
      const previous = custReadings[1] || null;
      const wellness = calculateWellnessMetrics({
        weight_kg: latest?.body_weight_kg ?? target.current_weight_kg ?? null,
        height_cm: target.height_cm ?? null,
        age: target.age ?? null,
        gender: target.gender,
        supplied_bmi: latest?.bmi ?? null,
        supplied_bmr_kcal: latest?.bmr_kcal ?? null,
      });

      const coachNote = typeof args.coach_note === 'string' ? args.coach_note : '';
      const customMessage = typeof args.custom_message === 'string' ? args.custom_message : '';
      const studio = db.coach.businessName || 'HerbaRAJ Wellness Studio';

      let subject = typeof args.subject === 'string' ? args.subject.trim() : '';
      let body = '';
      let graphicalHtml: string | undefined;

      if (emailType === 'report' || emailType === 'certificate') {
        const repType = emailType === 'certificate' ? 'certificate' : 'summary';
        const draft = buildReportEmailDraft({
          coach: db.coach,
          customer: target,
          latest,
          previous,
          wellness,
          coachNote: coachNote || customMessage,
          reportType: repType,
        });
        subject = subject || draft.subject;
        body = draft.body;
        graphicalHtml = buildGraphicalEmailHtml({
          coach: db.coach,
          customer: target,
          latest,
          previous,
          readingsHistory: custReadings,
          wellness,
          coachNote: coachNote || customMessage,
          reportType: repType,
        });
      } else if (emailType === 'followup') {
        subject = subject || `${studio}: Quick Wellness Check-in for ${target.name}`;
        body = [
          `Hi ${target.name},`,
          '',
          customMessage ||
            `Just checking in on your wellness routine${target.goal ? ` toward ${target.goal}` : ''}! How are your energy, hydration, and meals feeling this week?`,
          target.next_follow_up_at
            ? `\nOur next scheduled check-in is ${target.next_follow_up_at.slice(0, 10)}.`
            : '',
          '',
          'Warm regards,',
          `${db.coach.name} — ${studio}`,
          db.coach.phone ? `Phone: ${db.coach.phone}` : '',
        ]
          .filter((l, idx, arr) => !(l === '' && arr[idx - 1] === ''))
          .join('\n');
      } else {
        subject = subject || `Message from ${db.coach.name} — ${studio}`;
        body = [
          `Hi ${target.name},`,
          '',
          customMessage || 'Hope you are having a wonderful and healthy week!',
          '',
          'Warm regards,',
          `${db.coach.name} — ${studio}`,
        ].join('\n');
      }

      ctx.selectCustomer?.(target.id);
      ctx.openEmailDispatch?.({
        customer: target,
        emailType,
        to: (target.email || '').trim(),
        subject,
        body,
        graphicalHtml,
        latest,
        previous,
        wellness,
        coachNote: coachNote || customMessage,
      });

      return {
        status: 'email_dispatch_opened',
        customer: target.name,
        to: target.email || '(missing — coach can enter email in dialog)',
        subject,
        email_type: emailType,
        message:
          'Opened the pre-filled Email Dispatch window on screen. Coach can review and tap Open Gmail or Download PNG & Open Gmail.',
      };
    }

    case 'navigate_to_section': {
      const section = String(args.section || '').trim().toLowerCase();
      const target = args.customer_name
        ? findCustomerByName(db.customers, String(args.customer_name))
        : undefined;

      if (target) {
        ctx.selectCustomer?.(target.id);
      }

      if (section === 'photos') {
        const photoCust = target || db.customers[0];
        if (!photoCust) return { error: 'No customer found to open photos for.' };
        ctx.navigateTo?.('customers', 'directory');
        ctx.openPhotoStudio?.(photoCust);
        return { status: 'opened_photos', customer: photoCust.name };
      }
      if (section === 'metrics' || section === 'body-comp') {
        ctx.navigateTo?.('customers', 'metrics');
        return { status: 'navigated', page: 'customers', sub_tab: 'metrics', customer: target?.name || null };
      }
      if (section === 'insights') {
        ctx.navigateTo?.('customers', 'insights');
        return { status: 'navigated', page: 'customers', sub_tab: 'insights' };
      }
      if (section === 'customers' || section === 'clients' || section === 'directory') {
        ctx.navigateTo?.('customers', 'directory');
        return { status: 'navigated', page: 'customers', sub_tab: 'directory', customer: target?.name || null };
      }
      const validPages: NavPage[] = ['home', 'customers', 'reports', 'followups', 'products', 'settings'];
      const page = validPages.includes(section as NavPage) ? (section as NavPage) : 'home';
      ctx.navigateTo?.(page);
      return { status: 'navigated', page, customer: target?.name || null };
    }

    case 'complete_followup': {
      const target = findCustomerByName(db.customers, String(args.customer_name || ''));
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      const hint = String(args.summary_hint || '').trim().toLowerCase();
      const pending = db.followUps
        .filter((f) => f.customer_id === target.id && f.status === 'pending')
        .sort((a, b) => a.due_at.localeCompare(b.due_at));
      const matched =
        (hint ? pending.find((f) => f.summary.toLowerCase().includes(hint)) : null) || pending[0];
      if (!matched) {
        return { status: 'none_pending', message: `${target.name} has no pending follow-ups to complete.` };
      }
      ctx.completeFollowUp?.(matched.id);
      return {
        status: 'followup_completed',
        customer: target.name,
        summary: matched.summary,
        due_at: matched.due_at,
      };
    }

    case 'export_customer_report': {
      const target = findCustomerByName(db.customers, String(args.customer_name || ''));
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      const format = String(args.format || 'pdf').toLowerCase() === 'png' ? 'png' : 'pdf';
      const reportType: 'summary' | 'certificate' =
        String(args.report_type || '').toLowerCase() === 'certificate' ? 'certificate' : 'summary';

      const custReadings = db.readings
        .filter((r) => r.customer_id === target.id)
        .sort((a, b) => b.measured_at.localeCompare(a.measured_at));
      const latest = custReadings[0] || null;
      const previous = custReadings[1] || null;
      const wellness = calculateWellnessMetrics({
        weight_kg: latest?.body_weight_kg ?? target.current_weight_kg ?? null,
        height_cm: target.height_cm ?? null,
        age: target.age ?? null,
        gender: target.gender,
        supplied_bmi: latest?.bmi ?? null,
        supplied_bmr_kcal: latest?.bmr_kcal ?? null,
      });

      if (format === 'png') {
        const filename = downloadReportAsPng({
          coach: db.coach,
          customer: target,
          latest,
          previous,
          wellness,
          reportType,
        });
        return { status: 'exported_png', customer: target.name, filename: filename || 'report.png' };
      }

      const beforePhoto =
        db.customerPhotos.find((p) => p.customer_id === target.id && p.photo_type === 'before') ||
        null;
      const afterPhoto =
        db.customerPhotos
          .filter((p) => p.customer_id === target.id && p.photo_type === 'after')
          .sort((a, b) => b.captured_date.localeCompare(a.captured_date))[0] || null;

      const html = buildReportHtml({
        coach: db.coach,
        customer: target,
        latest,
        previous,
        readingsHistory: custReadings,
        wellness,
        reportType,
        beforePhoto,
        afterPhoto,
      });
      printReportAsPdf(`${target.name} Wellness Report`, html);
      return { status: 'opened_pdf_print', customer: target.name, report_type: reportType };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
}

export class HerbaApiError extends Error {
  statusCode: number;
  retryable: boolean;
  authError: boolean;

  constructor(message: string, opts?: { statusCode?: number; retryable?: boolean; authError?: boolean }) {
    super(message);
    this.name = 'HerbaApiError';
    this.statusCode = opts?.statusCode ?? 500;
    this.retryable = Boolean(opts?.retryable);
    this.authError = Boolean(opts?.authError);
  }
}

async function parseJsonSafe<T>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    return { error: text.slice(0, 240) || `HTTP ${res.status}` } as unknown as T;
  }
}

export interface ChatTurnResult {
  reply: string;
  toolsUsed: string[];
  modelUsed: string;
  usage: { promptTokens: number; outputTokens: number; totalTokens: number };
}

export async function askHerbaBrain(params: {
  userText: string;
  imageBase64?: string;
  imageMimeType?: string;
  history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
  systemInstruction: string;
  isCustomerIntroMode: boolean;
  settings: EngineSettings;
  toolCtx: ToolExecutionContext;
  onToolStart?: (toolName: string) => void;
  signal?: AbortSignal;
}): Promise<ChatTurnResult> {
  const {
    userText,
    imageBase64,
    imageMimeType,
    history,
    systemInstruction,
    isCustomerIntroMode,
    settings,
    toolCtx,
    onToolStart,
    signal,
  } = params;

  // Immediate urgent-symptom safety check
  if (detectUrgentSymptoms(userText)) {
    return {
      reply:
        'This may need individual medical guidance. I am pausing wellness coaching right now — please seek qualified medical attention immediately if symptoms feel urgent or severe.',
      toolsUsed: ['urgent_safety_pause'],
      modelUsed: 'safety-guardrail',
      usage: { promptTokens: 0, outputTokens: 0, totalTokens: 0 },
    };
  }

  const userParts: Array<Record<string, unknown>> = [];
  if (imageBase64) {
    userParts.push({
      inlineData: {
        mimeType: imageMimeType || 'image/png',
        data: imageBase64,
      },
    });
  }
  userParts.push({ text: userText });

  const contents: unknown[] = [...history.slice(-10), { role: 'user', parts: userParts }];
  const toolsUsed: string[] = [];
  let totalPrompt = 0;
  let totalOutput = 0;
  let totalTokens = 0;
  let modelUsed = 'gemini-4-hydrogen';

  for (let step = 0; step < 5; step++) {
    const res = await fetch('/api/herba/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        contents,
        systemInstruction,
        isCustomerIntroMode,
      }),
    });

    const data = await parseJsonSafe<{
      error?: string;
      retryable?: boolean;
      authError?: boolean;
      text?: string;
      functionCalls?: Array<{ id?: string; name: string; args?: Record<string, unknown> }>;
      modelContent?: unknown;
      modelUsed?: string;
      usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
    }>(res);

    if (!res.ok || data.error) {
      throw new HerbaApiError(data.error || `Request failed (${res.status})`, {
        statusCode: res.status,
        retryable: data.retryable ?? (res.status === 503 || res.status === 429),
        authError: data.authError ?? (res.status === 401 || res.status === 403),
      });
    }

    modelUsed = data.modelUsed || modelUsed;
    if (data.usage) {
      totalPrompt += data.usage.promptTokens || 0;
      totalOutput += data.usage.outputTokens || 0;
      totalTokens += data.usage.totalTokens || 0;
    }

    if (data.functionCalls && data.functionCalls.length > 0 && data.modelContent) {
      contents.push(data.modelContent);
      const responseParts: Array<Record<string, unknown>> = [];
      for (const call of data.functionCalls) {
        toolsUsed.push(call.name);
        onToolStart?.(call.name);
        const result = await executeHerbaTool(call.name, call.args || {}, toolCtx);
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: result,
          },
        });
      }
      contents.push({ role: 'user', parts: responseParts });
      continue;
    }

    return {
      reply: (data.text || '').trim() || 'Done, Coach. Let me know what you would like next.',
      toolsUsed,
      modelUsed,
      usage: { promptTokens: totalPrompt, outputTokens: totalOutput, totalTokens },
    };
  }

  return {
    reply: 'I completed the requested coaching steps. Let me know if you would like a summary or report next.',
    toolsUsed,
    modelUsed,
    usage: { promptTokens: totalPrompt, outputTokens: totalOutput, totalTokens },
  };
}

export async function extractReadingFromImage(
  imageBase64: string,
  mimeType: string
): Promise<{
  reading: Partial<BodyCompositionReading>;
  modelUsed: string;
  usage: { promptTokens: number; outputTokens: number; totalTokens: number };
}> {
  const res = await fetch('/api/herba/extract-reading', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64, mimeType }),
  });
  const data = await parseJsonSafe<{
    error?: string;
    retryable?: boolean;
    authError?: boolean;
    reading?: Partial<BodyCompositionReading>;
    modelUsed?: string;
    usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
  }>(res);
  if (!res.ok || data.error) {
    throw new HerbaApiError(data.error || 'Vision extraction failed.', {
      statusCode: res.status,
      retryable: data.retryable ?? (res.status === 503 || res.status === 429),
      authError: data.authError ?? (res.status === 401 || res.status === 403),
    });
  }
  return {
    reading: data.reading || {},
    modelUsed: data.modelUsed || 'gemini-4-hydrogen',
    usage: data.usage || { promptTokens: 0, outputTokens: 0, totalTokens: 0 },
  };
}
