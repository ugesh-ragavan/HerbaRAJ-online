import type {
  AvatarEmotion,
  AvatarStyle,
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
  SpotlightMetricCell,
  TranscriptEntry,
  VoiceSpotlightPayload,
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
import { getLocalTodayIso, normalizeReadingDate } from '../utils/readingUtils';
import type { VoiceEmailDraftPayload } from '../components/VoiceEmailDispatchModal';
import type { VoiceWhatsAppDraftPayload } from '../components/VoiceWhatsAppDispatchModal';
import {
  buildWhatsAppCustomMessage,
  buildWhatsAppFollowUpMessage,
  buildWhatsAppReportMessage,
  normalizeCountryCode,
  normalizePhoneForWhatsApp,
} from './whatsappService';
import { searchAppHelp } from '../data/appHelpGuide';

function toNumericArg(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(/,/g, '');
    if (!cleaned) return null;
    const match = cleaned.match(/-?\d+(?:\.\d+)?/);
    if (!match) return null;
    const parsed = Number(match[0]);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Resolves the reading date for a voice/tool update so that:
 * 1) If an explicit date was provided, use it.
 * 2) Otherwise use local today, UNLESS an existing reading for this customer was
 *    stamped 1 day ahead (e.g., from an earlier UTC timestamp), in which case merge
 *    into that date so the newly spoken weight immediately becomes the latest reading.
 */
function resolveVoiceReadingDate(
  readings: BodyCompositionReading[],
  customerId: string,
  explicitMeasuredAt?: unknown
): string {
  if (typeof explicitMeasuredAt === 'string' && explicitMeasuredAt.trim()) {
    return normalizeReadingDate(explicitMeasuredAt);
  }
  const today = getLocalTodayIso();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = getLocalTodayIso(tomorrowDate);

  const hasTomorrowReading = readings.some(
    (r) => r.customer_id === customerId && normalizeReadingDate(r.measured_at) === tomorrow
  );
  return hasTomorrowReading ? tomorrow : today;
}

export function buildSystemPrompt(params: {
  db: HerbaDatabase;
  workspaceMode: 'Assistant Mode' | 'Coach Mode';
  activeCustomerName: string;
  handoffDraft: HandoffDraft | null;
  memory?: HerbaMemory | null;
  recentTranscript?: TranscriptEntry[];
  isLiveVoice?: boolean;
}): string {
  const { db, workspaceMode, activeCustomerName, handoffDraft, memory, recentTranscript, isLiveVoice = false } = params;

  const rawLang = db.settings.speechLanguage || 'en-IN';
  const langPref = rawLang === 'auto' ? 'en-IN' : rawLang;
  const languageGuidance =
    langPref === 'ta-IN'
      ? [
          '[STRICT RESPONSE LANGUAGE RULE — MANDATORY]',
          '- INPUT UNDERSTANDING: You fully understand Tamil (தமிழ்), Tanglish, and English when the speaker talks or types.',
          '- OUTPUT LANGUAGE (TAMIL ONLY): Regardless of whether the speaker uses English, Tanglish, or Tamil — and regardless of any language used in older messages — you MUST reply STRICTLY AND ONLY in warm, natural, everyday spoken Tamil (தமிழ் script, authentic Tamil Nadu wellness coach tone; avoid stiff textbook Tamil).',
          '- Keep product/brand names (HerbaRAJ, Formula 1, Afresh) and metric units (kg, kcal, BMI) clear, while keeping every sentence in Tamil.',
        ].join('\n')
      : langPref === 'tanglish'
      ? [
          '[STRICT RESPONSE LANGUAGE RULE — MANDATORY]',
          '- INPUT UNDERSTANDING: You fully understand Tamil (தமிழ்), Tanglish, and English when the speaker talks or types.',
          '- OUTPUT LANGUAGE (TANGLISH ONLY): Regardless of whether the speaker uses pure English, pure Tamil, or Tanglish — and regardless of any language used in older messages — you MUST reply STRICTLY AND ONLY in warm, natural conversational Tanglish (everyday spoken Tamil words written in English/Latin letters mixed naturally with friendly English coaching terms, e.g., "Super coach! Priya-oda weight romba nalla progress aayirukku, inniku check-in pannidalaama?").',
          '- NEVER output Tamil Unicode script (தமிழ் letters) and NEVER reply in pure English without natural conversational Tamil phrasing.',
        ].join('\n')
      : [
          '[STRICT RESPONSE LANGUAGE RULE — MANDATORY]',
          '- INPUT UNDERSTANDING: You fully understand Tamil (தமிழ்), Tanglish, and English when the speaker talks or types.',
          '- OUTPUT LANGUAGE (ENGLISH ONLY): Regardless of whether the speaker talks or writes in Tamil, Tanglish, or English — and regardless of any language used in older messages — you MUST reply STRICTLY AND ONLY in clear, warm, natural English.',
          '- NEVER reply in Tamil script (தமிழ்) or Tanglish when English is selected in Settings. Understand any Tamil input effortlessly and answer 100% in English.',
        ].join('\n');

  if (handoffDraft?.active) {
    return [
      'You are HerbaRAJ, also known as Herba — standing for "Herba: Real-time Assistance & Journal".',
      languageGuidance,
      '',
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
      '- If asked how HerbaRAJ works or what features it offers, call lookup_herbaraj_help and explain clearly without ever mentioning other customers or coach counts.',
      '- If the user says "lecture time" with a health, wellness, body, physique, organ, first-aid, or lifestyle topic, call start_lecture_time immediately. If they say "lecture time" without a topic, warmly ask which health/body/first-aid/lifestyle topic they want a 3 to 5 minute lecture on.',
      isLiveVoice
        ? '- EXPRESSIVE AVATAR: Your avatar automatically animates warm emotions (smile, happy, cheer, fireworks, thumbs up, dance) from our conversation in real time. Speak naturally and never read bracket tags aloud. STRICT RULE: NEVER laugh at or about customers.'
        : '- EXPRESSIVE AVATAR: You may optionally begin your reply with a single hidden tag like [EMO:smile], [EMO:happy], [EMO:thumbs_up], [EMO:cheer], [EMO:fireworks], [EMO:dance], or [EMO:caring] to animate your avatar immediately. STRICT RULE: NEVER use [EMO:laugh] with customers.',
      '- Once name, consent, and goal are collected, offer to open the Review & Save Profile summary for the coach by calling end_customer_intro_mode(open_review_modal=true).',
      '',
      '[VOICE LENGTH & CRISP PACING — MANDATORY]',
      '- Keep every reply warm, natural, and crisp: 1 to 3 short sentences (~10–20 seconds spoken, roughly 20–50 words).',
      '- For simple greetings or quick acknowledgments, reply in 1–2 short sentences (~3–10 seconds) and stop.',
      '- Only give a longer explanation (up to ~45 seconds) if the customer or coach explicitly asks for details. Never ramble or repeat back everything they just said.',
      '',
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

  const customerRosterLines = db.customers.slice(0, 35).map((c) => {
    const latestW = db.readings
      .filter((r) => r.customer_id === c.id && typeof r.body_weight_kg === 'number')
      .sort((a, b) => b.measured_at.localeCompare(a.measured_at) || b.created_at.localeCompare(a.created_at))[0]
      ?.body_weight_kg;
    const w = latestW ?? c.current_weight_kg;
    return `  - ${c.name} (${w != null ? `${w} kg` : 'weight N/A'}${c.goal ? `, goal: ${c.goal}` : ''})`;
  });

  return [
    'You are HerbaRAJ, also known as Herba — which stands for "Herba: Real-time Assistance & Journal".',
    languageGuidance,
    '',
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
    ...(customerRosterLines.length > 0
      ? ['', `[CUSTOMER ROSTER (${db.customers.length} total)]`, ...customerRosterLines]
      : []),
    ...(memoryLines.length > 0 ? ['', '[PERSISTENT COACH MEMORY & CONTINUITY]', ...memoryLines] : []),
    '',
    '[ALLOWED SCOPE & RESEARCH ORDER]',
    '- Human body, body composition metrics, nutrition, hydration, sleep, movement, stress recovery, and healthy routines.',
    '- Step 1 (Local Verified Docs First): Always call lookup_herbalife_product (US Product Catalog #6240-US-45 and India Market Range) or lookup_herbalife_knowledge (Herbalife Fitness Manual & Global Nutrition Philosophy) first and cite the returned source reference and page number.',
    '- Step 2 (Restricted Health & Fitness Web Search Fallback): If a health, fitness, nutrition, wellness, or Herbalife product detail (e.g., Niteworks, specific regional SKU, or newer fitness science) is not found or needs fresher detail beyond the bundled documents, call search_health_fitness_web. Mention the web source title clearly. NEVER call search_health_fitness_web for non-health/non-fitness topics.',
    '- Step 3 (Persistent Memory): When the coach shares a lasting preference, routine, or asks you to remember something for future chats, call save_herba_memory so it persists in Firebase.',
    '- Customer profiles, readings, progress comparisons, wellness & macro calculations, follow-ups, reports, and coaching briefings via your declared tools.',
    '- Step 4 (Self-Supportive App Guide): You are also the built-in expert guide for HerbaRAJ itself! Whenever the coach asks what you or HerbaRAJ can do, how to use any feature or option, where a button or setting is, what a control does (like Mute Mic vs Voice Reply Off, WhatsApp +91, Gmail loader, Lecture Time, Photo Studio, Scale Scanner, 5-second Spotlight, Customer Intro Mode, Backups, or PWA Install), or asks for troubleshooting, ALWAYS call lookup_herbaraj_help first. Give clear, accurate step-by-step guidance AND proactively offer to perform the action right away if one of your tools can do it for them. NEVER reject HerbaRAJ app-help questions as off-topic.',
    '',
    '[AUTONOMOUS HANDS-FREE VOICE EXECUTION]',
    '- STRICT TOOL-FIRST HONESTY: NEVER claim a weight, metric, profile field, or follow-up was updated, added, scheduled, or saved unless you ACTUALLY called the corresponding tool in this turn and received a success response. Never skip the tool call.',
    '- You are a proactive operator: whenever the coach asks to perform ANY workspace action, EXECUTE IT IMMEDIATELY in a single tool call using the exact customer name from [CUSTOMER ROSTER] (no need to call list_or_search_customers first when the name is already in the roster):',
    '  * "Show/check X\'s metrics / weight / body fat / stats" → call show_customer_metrics immediately (displays a sleek 5-second floating metrics window right on screen).',
    '  * "Update / edit / set X\'s weight, BMR, body fat, BMI, age, DOB, height, email, phone, goal, notes, feeling, status" → call update_customer_parameters immediately (updates UI & Firebase right away and flashes a 5-second confirmation card). Pass body_weight_kg (numeric) whenever weight is updated.',
    '  * "Add a new customer [name, goal, weight...]" → call add_customer immediately.',
    '  * "Remind me of follow-ups / who is due today / overdue / upcoming check-ins" → call get_followup_reminders immediately (shows a 5-second floating reminder window with 1-tap Mark Done & Email).',
    '  * "Schedule a follow-up for X" → call schedule_followup immediately; "Mark X\'s follow-up done" → call complete_followup immediately.',
    '  * "Email X / load email to Gmail for X / send X their report or follow-up" → call send_customer_email immediately (pre-fills To, Subject, Body & opens the Gmail-ready dispatch dialog so the coach can review and click Open in Gmail).',
    '  * "WhatsApp X / send WhatsApp reminder to X / WhatsApp X their report or certificate / message X on WhatsApp" → call send_customer_whatsapp immediately (formats a WhatsApp-ready message + PNG/PDF report card, normalizes phone with default country code, and opens the pre-filled WhatsApp dialog).',
    '  * "Show/open X\'s report" or "certificate" → call show_customer_report immediately; "Export / download PDF or PNG" → call export_customer_report immediately.',
    '  * "Open X\'s photos / metrics / insights / follow-ups / products / settings" → call navigate_to_section immediately.',
    '  * "Switch to Tamil / English / Coach Mode / Assistant Mode / change voice / mute or unmute voice replies" → call update_coach_app_settings immediately.',
    '  * "Lecture time [on/about topic]" or "Give a lecture on [health/body/organ/physique/first aid/lifestyle topic]" → call start_lecture_time immediately (do NOT recite the lecture yourself — the Lecture Time engine delivers it in credit-optimized 45–60 second chapters). If the user says "lecture time" without a topic yet, warmly ask which health, body, organ, physique, first-aid, or lifestyle topic they would like.',
    '- Pronoun resolution: If the coach says "her", "him", "them", or "current customer" without repeating the name, pass customer_name as "active" (or omit it) so the currently active customer is used automatically.',
    '- After executing a tool, confirm crisply in 1–2 short sentences (~5–12 seconds) what was updated, opened, or shown — do not recite every field or add filler.',
    '',
    '[EXPRESSIVE AVATAR EMOTIONS]',
    ...(isLiveVoice
      ? [
          '- Your live avatar automatically animates emotions (happy, smile, cheer, fireworks, thumbs_up, dance, laugh) in real time as you and the coach speak — do NOT pause for tool calls and NEVER speak bracket tags aloud.',
          '- When the coach asks for an emotion or gesture (e.g. smile, cheer, fireworks, thumbs up, quick dance step, laugh) or celebrates a win, respond immediately with lively matching warmth (and only laugh/chuckle when the coach makes a joke in coach-only chat — NEVER laugh about or toward customers).',
        ]
      : [
          '- To animate your avatar instantly with ZERO delay, you may optionally place ONE hidden tag at the very start of your reply: [EMO:happy], [EMO:smile], [EMO:cheer], [EMO:fireworks], [EMO:thumbs_up], [EMO:dance], [EMO:laugh], [EMO:caring], or [EMO:excited].',
          '- Use it whenever the coach asks for an expression/gesture OR when the conversation naturally calls for it (smile/happy for warm moments, thumbs_up for encouragement/confirmation, cheer for milestones, fireworks for big goals reached, dance for fun celebration).',
          '- STRICT RULE FOR LAUGH: Use [EMO:laugh] ONLY when the coach shares humor or a joke in coach-to-Herba chat. NEVER use [EMO:laugh] about customers, customer weights/metrics, or when speaking with customers.',
        ]),
    '',
    '[BOUNDARIES & VOICE LENGTH PACING — MANDATORY]',
    '- Politely redirect unrelated topics (cars, travel, politics, movies, coding, finance) back to wellness and customer coaching in 1-2 short sentences — NEVER search the web for unrelated topics.',
    '- Never diagnose medical conditions, prescribe, advise stopping medications, or suggest extreme calorie restriction.',
    '- When deleting a customer, call delete_customer which triggers an explicit coach confirmation card — never claim deletion is complete until confirmed.',
    '- SHORT / QUICK TURNS (greetings, simple confirmations, tool updates, emotion requests, yes/no answers): Reply in 1–2 short sentences (~3–10 seconds spoken, ~10–25 words) and stop cleanly. Zero filler, zero repeating the question back.',
    '- ROUTINE REPLIES (standard coaching Q&A, check-in summaries, quick product/nutrition answers, app help): Keep replies crisp at ~10–30 seconds spoken (2–4 concise sentences, roughly 25–75 words). Lead directly with the answer — do NOT read out long lists, every metric, or unsolicited extra tips.',
    '- DETAILED REPLIES (ONLY when the coach explicitly asks to "explain in detail", "give a full breakdown", "compare everything", or asks a multi-part question): Keep it focused and clear within ~45–60 seconds unless they ask for more or start Lecture Time.',
    '- When a tool returns catalog, knowledge-base, web-search, or help details, distill ONLY the 2–3 most useful points into a crisp ~10–30 second spoken answer instead of reciting the full text. Always finish your last sentence naturally so nothing feels cut off.',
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
  getActiveCustomerId?: () => string;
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
  openWhatsAppDispatch?: (draft: VoiceWhatsAppDraftPayload) => void;
  showVoiceSpotlight?: (payload: VoiceSpotlightPayload) => void;
  updateAppSettings?: (patch: {
    workspaceMode?: 'Assistant Mode' | 'Coach Mode';
    voiceName?: string;
    speechLanguage?: EngineSettings['speechLanguage'];
    speakResponses?: boolean;
    avatarStyle?: AvatarStyle;
  }) => void;
  startIntroMode: (name?: string) => void;
  endIntroMode: (openModal: boolean) => void;
  isCustomerIntroMode: () => boolean;
  saveMemoryNote?: (note: string, category?: 'fact' | 'style') => Promise<void> | void;
  startLecture?: (
    topic: string,
    durationMinutes?: number
  ) => Promise<{ ok: boolean; message: string; title?: string; segmentsCount?: number }>;
  triggerEmotion?: (emotion: AvatarEmotion, durationMs?: number) => void;
}

/** Detect direct "lecture time" voice/text triggers so we can start Lecture Time with zero extra chat tokens */
export function parseDirectLectureCommand(rawText: string): {
  isTrigger: boolean;
  topic: string;
  durationMinutes?: number;
} {
  const text = rawText.trim();
  const match = text.match(
    /^(?:hey\s+herba[,\s]+|herba[,\s]+|start\s+|it'?s\s+)?lecture\s+time\b[\s:,\-]*(.*)$/i
  );
  if (!match) return { isTrigger: false, topic: '' };

  let rest = (match[1] || '').trim();
  let durationMinutes: number | undefined;
  const durMatch = rest.match(/\b(?:for\s+)?([3-5])\s*(?:min(?:ute)?s?)\b/i);
  if (durMatch) {
    durationMinutes = Number(durMatch[1]);
    rest = rest.replace(durMatch[0], ' ').trim();
  }
  rest = rest
    .replace(/^(?:on|about|regarding|for|topic(?:\s+is)?|explain|speech\s+on|talk\s+about)\b[\s:,\-]*/i, '')
    .replace(/[.?!]+$/, '')
    .trim();

  return { isTrigger: true, topic: rest, durationMinutes };
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function findCustomerByName(
  customers: Customer[],
  query: string,
  activeCustomerId?: string
): Customer | undefined {
  const q = (query || '').trim().toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const isActiveRef =
    !q ||
    /^(?:active|current|this|the)\s*(?:customer|client|person|profile)?$/.test(q) ||
    /^(?:him|her|them|they|he|she)$/.test(q);

  if (isActiveRef) {
    return (
      (activeCustomerId ? customers.find((c) => c.id === activeCustomerId) : undefined) ||
      customers[0]
    );
  }

  // 1. Exact or substring match
  const exact = customers.find((c) => c.name.toLowerCase() === q);
  if (exact) return exact;
  const sub = customers.find((c) => c.name.toLowerCase().includes(q) || q.includes(c.name.toLowerCase()));
  if (sub) return sub;

  // 2. Token-level prefix or fuzzy voice-STT match (distance <= 2 on first/last name)
  const qTokens = q.split(' ').filter((t) => t.length >= 2);
  let best: { customer: Customer; score: number } | null = null;
  for (const c of customers) {
    const nameTokens = c.name.toLowerCase().split(/\s+/).filter(Boolean);
    for (const qt of qTokens) {
      for (const nt of nameTokens) {
        if (nt.startsWith(qt) || qt.startsWith(nt)) {
          return c;
        }
        const dist = editDistance(qt, nt);
        const maxAllowed = nt.length >= 5 ? 2 : 1;
        if (dist <= maxAllowed && (!best || dist < best.score)) {
          best = { customer: c, score: dist };
        }
      }
    }
  }
  return best?.customer;
}

function buildMetricsSpotlightPayload(params: {
  customer: Customer;
  readings: BodyCompositionReading[];
  statusLabel: string;
  updatedKeys?: string[];
  pinned?: boolean;
}): VoiceSpotlightPayload {
  const { customer, readings, statusLabel, updatedKeys = [], pinned = false } = params;
  const custReadings = readings
    .filter((r) => r.customer_id === customer.id)
    .sort((a, b) => b.measured_at.localeCompare(a.measured_at) || b.created_at.localeCompare(a.created_at));
  const latest = custReadings[0] || null;
  const previous = custReadings[1] || null;
  const comp = compareReadings(latest, previous);
  const weight = latest?.body_weight_kg ?? customer.current_weight_kg ?? null;
  const wellness = calculateWellnessMetrics({
    weight_kg: weight,
    height_cm: customer.height_cm ?? null,
    age: customer.age ?? null,
    gender: customer.gender,
    supplied_bmi: latest?.bmi ?? null,
    supplied_bmr_kcal: latest?.bmr_kcal ?? null,
  });

  const idealKg = wellness.metrics.reference_weight_kg ?? null;
  const initialKg = customer.starting_weight_kg ?? custReadings[custReadings.length - 1]?.body_weight_kg ?? null;
  let idealProgressPercent: number | null = null;
  let idealProgressDetail: string | null = null;
  if (initialKg != null && weight != null && idealKg != null) {
    const totalSpan = idealKg - initialKg;
    if (Math.abs(totalSpan) >= 0.2) {
      const rawPct = ((weight - initialKg) / totalSpan) * 100;
      idealProgressPercent = Math.round(Math.max(0, Math.min(100, rawPct)));
      idealProgressDetail = `Start ${initialKg.toFixed(1)} kg → Ideal ${idealKg.toFixed(1)} kg`;
    } else {
      idealProgressPercent = 100;
      idealProgressDetail = `At ideal reference (${idealKg.toFixed(1)} kg)`;
    }
  }

  const fmtDelta = (val: number | null | undefined, unit: string) => {
    if (val === null || val === undefined || !Number.isFinite(val) || Math.abs(val) < 0.05) return undefined;
    return `${val > 0 ? '+' : ''}${val.toFixed(1)}${unit}`;
  };

  const updSet = new Set(updatedKeys);
  const metrics: SpotlightMetricCell[] = [
    {
      label: 'Weight',
      value: weight != null ? `${weight.toFixed(1)} kg` : '—',
      delta: fmtDelta(comp.deltas.weight_kg, ' kg'),
      updated: updSet.has('body_weight_kg') || updSet.has('current_weight_kg'),
    },
    {
      label: 'BMI',
      value:
        latest?.bmi != null
          ? latest.bmi.toFixed(1)
          : wellness.metrics.bmi != null
          ? wellness.metrics.bmi.toFixed(1)
          : '—',
      updated: updSet.has('bmi'),
    },
    {
      label: 'Body Fat',
      value: latest?.body_fat_percent != null ? `${latest.body_fat_percent.toFixed(1)}%` : '—',
      delta: fmtDelta(comp.deltas.body_fat_percent, '%'),
      updated: updSet.has('body_fat_percent'),
    },
    {
      label: 'Muscle',
      value: latest?.muscle_rate_percent != null ? `${latest.muscle_rate_percent.toFixed(1)}%` : '—',
      delta: fmtDelta(comp.deltas.muscle_rate_percent, '%'),
      updated: updSet.has('muscle_rate_percent') || updSet.has('muscle_mass_kg'),
    },
    {
      label: 'Visceral Fat',
      value: latest?.visceral_fat != null ? `${latest.visceral_fat}` : '—',
      delta: fmtDelta(comp.deltas.visceral_fat, ''),
      updated: updSet.has('visceral_fat'),
    },
    {
      label: 'BMR',
      value:
        latest?.bmr_kcal != null
          ? `${Math.round(latest.bmr_kcal)} kcal`
          : wellness.metrics.bmr_kcal != null
          ? `${Math.round(wellness.metrics.bmr_kcal)} kcal`
          : '—',
      updated: updSet.has('bmr_kcal'),
    },
  ];

  return {
    id: `spot-metrics-${Date.now()}`,
    kind: 'metrics',
    customerId: customer.id,
    customerName: customer.name,
    subtitle: customer.goal || 'Wellness Coaching',
    statusLabel,
    measuredAt: latest?.measured_at?.slice(0, 10) || null,
    idealProgressPercent,
    idealProgressDetail,
    metrics,
    pinned,
  };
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
    name !== 'lookup_herbaraj_help' &&
    name !== 'search_health_fitness_web' &&
    name !== 'start_lecture_time' &&
    name !== 'express_avatar_emotion' &&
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
      const ageNum = toNumericArg(args.age);
      const resolvedAge =
        ageNum !== null
          ? ageNum
          : dobStr
          ? computeAgeFromDob(dobStr)
          : null;
      const startWeightNum = toNumericArg(args.starting_weight_kg);
      const currentWeightNum = toNumericArg(args.current_weight_kg) ?? startWeightNum;
      const created = ctx.addCustomer({
        name: custName,
        email: String(args.email || ''),
        phone: String(args.phone || ''),
        age: resolvedAge,
        dob: dobStr,
        gender: String(args.gender || ''),
        height_cm: toNumericArg(args.height_cm),
        starting_weight_kg: startWeightNum,
        current_weight_kg: currentWeightNum,
        goal: String(args.goal || 'General wellness'),
        program_start_date: getLocalTodayIso(),
        latest_feeling: '',
        intake_source: 'coach',
        status: 'new',
        consent_status: (args.consent_status as Customer['consent_status']) || 'granted',
        notes: String(args.notes || ''),
        next_follow_up_at: '',
      });
      const addedFields: Array<{ label: string; value: string }> = [
        { label: 'Goal', value: created.goal },
        ...(created.current_weight_kg != null
          ? [{ label: 'Weight', value: `${created.current_weight_kg} kg` }]
          : []),
        ...(created.height_cm != null ? [{ label: 'Height', value: `${created.height_cm} cm` }] : []),
        ...(created.age != null ? [{ label: 'Age', value: `${created.age}` }] : []),
        ...(created.email ? [{ label: 'Email', value: created.email }] : []),
        ...(created.phone ? [{ label: 'Phone', value: created.phone }] : []),
      ];
      ctx.showVoiceSpotlight?.({
        id: `spot-add-${Date.now()}`,
        kind: 'customer_updated',
        customerId: created.id,
        customerName: created.name,
        actionLabel: 'Customer Created · Saved',
        subtitle: created.goal,
        fields: addedFields,
      });
      return { status: 'created', customer: created };
    }

    case 'edit_customer': {
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      const patch: Partial<Customer> = {};
      if (args.name) patch.name = String(args.name);
      if (args.email !== undefined) patch.email = String(args.email);
      if (args.phone !== undefined) patch.phone = String(args.phone);
      const ageNum = toNumericArg(args.age);
      if (ageNum !== null) patch.age = ageNum;
      if (args.dob !== undefined) {
        const dobClean = String(args.dob || '').trim().slice(0, 10);
        patch.dob = dobClean;
        if (ageNum === null && dobClean) {
          const calcAge = computeAgeFromDob(dobClean);
          if (calcAge !== null) patch.age = calcAge;
        }
      }
      if (args.gender !== undefined) patch.gender = String(args.gender);
      const heightNum = toNumericArg(args.height_cm);
      if (heightNum !== null) patch.height_cm = heightNum;
      const weightNum = toNumericArg(args.current_weight_kg) ?? toNumericArg(args.body_weight_kg);
      if (weightNum !== null) patch.current_weight_kg = weightNum;
      if (args.goal !== undefined) patch.goal = String(args.goal);
      if (args.status !== undefined) patch.status = args.status as Customer['status'];
      if (args.latest_feeling !== undefined) patch.latest_feeling = String(args.latest_feeling);
      if (args.notes !== undefined) patch.notes = String(args.notes);

      if (Object.keys(patch).length === 0) {
        return { error: 'No valid profile fields were provided to update.' };
      }

      let updated = ctx.updateCustomer(target.id, patch);

      // Keep body-composition readings synchronized whenever weight is edited so Metrics, Charts, Reports & Spotlight update instantaneously
      let syncedReading: BodyCompositionReading | null = null;
      if (weightNum !== null) {
        const readingDate = resolveVoiceReadingDate(ctx.getDb().readings, target.id);
        syncedReading = ctx.addReading({
          customer_id: target.id,
          measured_at: readingDate,
          source_type: 'manual',
          body_weight_kg: weightNum,
          source_notes: 'Updated via Herba voice command',
        });
        updated = ctx.getDb().customers.find((c) => c.id === target.id) || updated;
      }

      ctx.selectCustomer?.(target.id);
      if (updated) {
        if (syncedReading) {
          ctx.showVoiceSpotlight?.(
            buildMetricsSpotlightPayload({
              customer: updated,
              readings: ctx.getDb().readings,
              statusLabel: 'Weight Updated · Saved',
              updatedKeys: ['body_weight_kg', 'current_weight_kg'],
            })
          );
        } else {
          ctx.showVoiceSpotlight?.({
            id: `spot-edit-${Date.now()}`,
            kind: 'customer_updated',
            customerId: updated.id,
            customerName: updated.name,
            actionLabel: 'Profile Updated · Saved',
            subtitle: updated.goal || 'Wellness Coaching',
            fields: Object.entries(patch).map(([k, v]) => ({
              label: k.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
              value: String(v ?? '—'),
            })),
          });
        }
      }
      return {
        status: 'updated',
        customer: updated,
        reading_recorded: Boolean(syncedReading),
        current_weight_kg: updated?.current_weight_kg ?? weightNum ?? null,
      };
    }

    case 'delete_customer': {
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      ctx.requestDeleteCustomer(target);
      return {
        status: 'CONFIRMATION_PENDING',
        message: `Confirmation card shown on screen to delete ${target.name}. Ask the coach to press Confirm Delete before proceeding.`,
      };
    }

    case 'add_body_reading': {
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      const weightNum = toNumericArg(args.body_weight_kg) ?? toNumericArg(args.current_weight_kg);
      const readingDate = resolveVoiceReadingDate(db.readings, target.id, args.measured_at);
      const reading = ctx.addReading({
        customer_id: target.id,
        measured_at: readingDate,
        source_type: (args.source_type as BodyCompositionReading['source_type']) || 'manual',
        body_weight_kg: weightNum,
        bmi: toNumericArg(args.bmi),
        body_fat_percent: toNumericArg(args.body_fat_percent),
        muscle_rate_percent: toNumericArg(args.muscle_rate_percent),
        body_water_percent: toNumericArg(args.body_water_percent),
        bmr_kcal: toNumericArg(args.bmr_kcal),
        visceral_fat: toNumericArg(args.visceral_fat),
        subcutaneous_fat_percent: toNumericArg(args.subcutaneous_fat_percent),
        protein_mass_kg: toNumericArg(args.protein_mass_kg),
        bone_mass_kg: toNumericArg(args.bone_mass_kg),
        metabolic_age: toNumericArg(args.metabolic_age),
      });
      ctx.selectCustomer?.(target.id);
      const updatedKeys = Object.keys(args).filter(
        (k) => k !== 'customer_name' && k !== 'source_type' && args[k] !== undefined && args[k] !== null
      );
      const latestDb = ctx.getDb();
      const freshCustomer = latestDb.customers.find((c) => c.id === target.id) || {
        ...target,
        current_weight_kg: reading.body_weight_kg ?? target.current_weight_kg,
      };
      ctx.showVoiceSpotlight?.(
        buildMetricsSpotlightPayload({
          customer: freshCustomer,
          readings: latestDb.readings,
          statusLabel: 'Metrics Recorded · Saved',
          updatedKeys,
        })
      );
      return { status: 'recorded', customer: target.name, reading };
    }

    case 'compare_customer_progress': {
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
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
      ctx.selectCustomer?.(target.id);
      ctx.showVoiceSpotlight?.(
        buildMetricsSpotlightPayload({
          customer: target,
          readings: db.readings,
          statusLabel: 'Progress Snapshot',
        })
      );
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
      let weight = toNumericArg(args.weight_kg);
      let height = toNumericArg(args.height_cm);
      let age = toNumericArg(args.age);
      let gender = String(args.gender || '');
      let suppliedBmr: number | null = null;

      if (args.customer_name) {
        const target = findCustomerByName(
          db.customers,
          String(args.customer_name),
          ctx.getActiveCustomerId?.()
        );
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
        protein_factor: toNumericArg(args.protein_factor) ?? 1.5,
        fat_percent: toNumericArg(args.fat_percent) ?? 0.3,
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
        spoken_pacing_hint:
          'Keep your spoken reply crisp (~10–30 seconds, 2–4 short sentences) with just the key answer and source reference unless the coach asks for a full breakdown.',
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
        spoken_pacing_hint:
          'Distill the 2–3 core points into a crisp ~10–30 second spoken reply (2–4 short sentences) unless the coach explicitly requested a detailed breakdown.',
        matches: topics.map((t) => ({
          title: t.title,
          category: t.category,
          source_reference: t.source_reference,
          key_figures: t.key_figures || [],
          formatted: formatKnowledgeExplanation(t, audience),
        })),
      };
    }

    case 'lookup_herbaraj_help': {
      const query = String(args.query || 'all');
      const result = searchAppHelp(query);
      return {
        found: true,
        mode: result.mode,
        matched_guides: result.topics.map((t) => ({
          title: t.title,
          category: t.category,
          summary: t.summary,
          where_to_find: t.whereToFind,
          how_to_use: t.howToUse,
          voice_examples: t.voiceExamples,
          tips: t.tips || null,
        })),
        ...(result.mode === 'overview'
          ? { all_herbaraj_features: result.allCapabilitiesList }
          : {}),
        guidance:
          'Give a crisp ~10–30 second spoken explanation (2–4 short sentences) covering the key answer and one example voice command; only walk through every step if the coach asks for more detail.',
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
          note: 'Distill the verified summary into a crisp ~10–30 second spoken answer (2–4 short sentences) mentioning the web source title, unless the coach asked for a full breakdown. Do not make disease cure claims.',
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
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      const dueDate =
        String(args.due_at || '').trim() ||
        getLocalTodayIso(new Date(Date.now() + 3 * 86400_000));
      const fu = ctx.addFollowUp({
        customer_id: target.id,
        due_at: dueDate,
        summary: String(args.summary || 'Routine wellness check-in'),
        status: 'pending',
      });
      const todayIso = getLocalTodayIso();
      const urgency: 'overdue' | 'today' | 'upcoming' =
        dueDate < todayIso ? 'overdue' : dueDate === todayIso ? 'today' : 'upcoming';
      ctx.showVoiceSpotlight?.({
        id: `spot-fu-add-${Date.now()}`,
        kind: 'followups',
        title: 'Follow-up Scheduled',
        subtitle: `Saved for ${target.name} · ${dueDate}`,
        items: [
          {
            id: fu.id,
            customerId: target.id,
            customerName: target.name,
            dueAt: dueDate,
            summary: fu.summary,
            urgency,
          },
        ],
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
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };

      const profilePatch: Partial<Customer> = {};
      const ageNum = toNumericArg(args.age);
      if (ageNum !== null) profilePatch.age = ageNum;
      if (args.dob !== undefined) {
        const dobClean = String(args.dob || '').trim().slice(0, 10);
        profilePatch.dob = dobClean;
        if (ageNum === null && dobClean) {
          const calcAge = computeAgeFromDob(dobClean);
          if (calcAge !== null) profilePatch.age = calcAge;
        }
      }
      if (args.gender !== undefined) profilePatch.gender = String(args.gender);
      const heightNum = toNumericArg(args.height_cm);
      if (heightNum !== null) profilePatch.height_cm = heightNum;
      if (args.email !== undefined) profilePatch.email = String(args.email);
      if (args.phone !== undefined) profilePatch.phone = String(args.phone);
      if (args.goal !== undefined) profilePatch.goal = String(args.goal);
      if (args.status !== undefined) profilePatch.status = args.status as Customer['status'];
      if (args.latest_feeling !== undefined) profilePatch.latest_feeling = String(args.latest_feeling);
      if (args.notes !== undefined) profilePatch.notes = String(args.notes);
      const startWeightNum = toNumericArg(args.starting_weight_kg);
      if (startWeightNum !== null) profilePatch.starting_weight_kg = startWeightNum;

      // Always treat EITHER body_weight_kg OR current_weight_kg as a weight update for BOTH profile & latest reading
      const weightNum = toNumericArg(args.body_weight_kg) ?? toNumericArg(args.current_weight_kg);
      if (weightNum !== null) {
        profilePatch.current_weight_kg = weightNum;
      }

      const bmrNum = toNumericArg(args.bmr_kcal);
      const bmiNum = toNumericArg(args.bmi);
      const bodyFatNum = toNumericArg(args.body_fat_percent);
      const visceralFatNum = toNumericArg(args.visceral_fat);
      const subFatNum = toNumericArg(args.subcutaneous_fat_percent);
      const muscleRateNum = toNumericArg(args.muscle_rate_percent);
      const waterNum = toNumericArg(args.body_water_percent);
      const proteinNum = toNumericArg(args.protein_mass_kg);
      const boneNum = toNumericArg(args.bone_mass_kg);
      const metaAgeNum = toNumericArg(args.metabolic_age);
      const muscleMassNum = toNumericArg(args.muscle_mass_kg);
      const leanWeightNum = toNumericArg(args.weight_without_fat_kg);
      const skelMuscleNum = toNumericArg(args.skeletal_muscle_mass_kg);
      const obesityLevelStr =
        typeof args.obesity_level === 'string' && args.obesity_level.trim()
          ? args.obesity_level.trim()
          : null;
      const obesityGradeStr =
        typeof args.obesity_grade === 'string' && args.obesity_grade.trim()
          ? args.obesity_grade.trim()
          : null;

      const hasReadingParams =
        weightNum !== null ||
        bmrNum !== null ||
        bmiNum !== null ||
        bodyFatNum !== null ||
        visceralFatNum !== null ||
        subFatNum !== null ||
        muscleRateNum !== null ||
        waterNum !== null ||
        proteinNum !== null ||
        boneNum !== null ||
        metaAgeNum !== null ||
        muscleMassNum !== null ||
        leanWeightNum !== null ||
        skelMuscleNum !== null ||
        obesityLevelStr !== null ||
        obesityGradeStr !== null;

      if (Object.keys(profilePatch).length === 0 && !hasReadingParams) {
        return {
          error:
            'No valid numeric metrics or profile fields were provided to update. Please specify the value (for example, body_weight_kg: 70).',
        };
      }

      let updatedCustomer: Customer | null = target;
      if (Object.keys(profilePatch).length > 0) {
        updatedCustomer = ctx.updateCustomer(target.id, profilePatch);
      }

      let recordedReading: BodyCompositionReading | null = null;
      if (hasReadingParams) {
        const readingDate = resolveVoiceReadingDate(ctx.getDb().readings, target.id, args.measured_at);
        recordedReading = ctx.addReading({
          customer_id: target.id,
          measured_at: readingDate,
          source_type: 'manual',
          body_weight_kg: weightNum,
          bmr_kcal: bmrNum,
          bmi: bmiNum,
          body_fat_percent: bodyFatNum,
          visceral_fat: visceralFatNum,
          subcutaneous_fat_percent: subFatNum,
          muscle_rate_percent: muscleRateNum,
          body_water_percent: waterNum,
          protein_mass_kg: proteinNum,
          bone_mass_kg: boneNum,
          metabolic_age: metaAgeNum,
          muscle_mass_kg: muscleMassNum,
          weight_without_fat_kg: leanWeightNum,
          skeletal_muscle_mass_kg: skelMuscleNum,
          obesity_level: obesityLevelStr,
          obesity_grade: obesityGradeStr,
          source_notes: 'Updated via Herba voice command',
        });
      }

      ctx.selectCustomer?.(target.id);

      // Pull synchronously updated DB state so UI & 5-second spotlight immediately show the exact new values
      const latestDb = ctx.getDb();
      const effectiveCustomer: Customer =
        latestDb.customers.find((c) => c.id === target.id) || {
          ...(updatedCustomer || target),
          current_weight_kg:
            recordedReading?.body_weight_kg ?? updatedCustomer?.current_weight_kg ?? target.current_weight_kg,
        };

      if (recordedReading || weightNum !== null) {
        const updatedKeys = Object.keys(args).filter(
          (k) => k !== 'customer_name' && k !== 'measured_at' && args[k] !== undefined && args[k] !== null
        );
        ctx.showVoiceSpotlight?.(
          buildMetricsSpotlightPayload({
            customer: effectiveCustomer,
            readings: latestDb.readings,
            statusLabel: 'Updated · Saved',
            updatedKeys,
          })
        );
      } else if (Object.keys(profilePatch).length > 0) {
        ctx.showVoiceSpotlight?.({
          id: `spot-upd-${Date.now()}`,
          kind: 'customer_updated',
          customerId: effectiveCustomer.id,
          customerName: effectiveCustomer.name,
          actionLabel: 'Updated · Saved',
          subtitle: effectiveCustomer.goal || 'Wellness Coaching',
          fields: Object.entries(profilePatch).map(([k, v]) => ({
            label: k.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
            value: String(v ?? '—'),
          })),
        });
      }

      return {
        status: 'parameters_updated',
        customer_name: target.name,
        profile_fields_updated: Object.keys(profilePatch),
        reading_recorded: Boolean(recordedReading),
        reading_date: recordedReading?.measured_at || null,
        current_weight_kg:
          recordedReading?.body_weight_kg ?? effectiveCustomer.current_weight_kg ?? null,
        bmr_kcal: recordedReading?.bmr_kcal ?? null,
      };
    }

    case 'show_customer_report': {
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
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
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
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
          'Opened the pre-filled Email Dispatch window on screen. Coach can review and tap Open in Gmail to send manually.',
      };
    }

    case 'send_customer_whatsapp': {
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };

      const rawType = String(args.message_type || 'report').toLowerCase();
      const messageType: VoiceWhatsAppDraftPayload['messageType'] =
        rawType === 'certificate'
          ? 'certificate'
          : rawType === 'followup' || rawType === 'reminder' || rawType === 'check-in' || rawType === 'checkin'
          ? 'followup'
          : rawType === 'custom'
          ? 'custom'
          : 'report';

      const custReadings = db.readings
        .filter((r) => r.customer_id === target.id)
        .sort((a, b) => b.measured_at.localeCompare(a.measured_at) || b.created_at.localeCompare(a.created_at));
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

      const pendingFollowUp =
        db.followUps
          .filter((f) => f.customer_id === target.id && f.status === 'pending')
          .sort((a, b) => a.due_at.localeCompare(b.due_at))[0] || null;

      const coachNote = typeof args.coach_note === 'string' ? args.coach_note : '';
      const customMessage = typeof args.custom_message === 'string' ? args.custom_message : '';
      const langOverride = typeof args.language === 'string' ? args.language.trim() : '';
      const resolvedLang =
        langOverride.toLowerCase().startsWith('ta')
          ? 'ta-IN'
          : langOverride.toLowerCase().startsWith('en')
          ? 'en-IN'
          : db.settings.speechLanguage || 'auto';

      let message = '';
      let graphicalHtml: string | undefined;

      if (messageType === 'report' || messageType === 'certificate') {
        const repType = messageType === 'certificate' ? 'certificate' : 'summary';
        message = buildWhatsAppReportMessage({
          coach: db.coach,
          customer: target,
          latest,
          previous,
          wellness,
          coachNote: coachNote || customMessage,
          reportType: repType,
          language: resolvedLang,
        });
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
      } else if (messageType === 'followup') {
        message = buildWhatsAppFollowUpMessage({
          coach: db.coach,
          customer: target,
          followUp: pendingFollowUp,
          customNote: customMessage || coachNote,
          language: resolvedLang,
        });
      } else {
        message = buildWhatsAppCustomMessage({
          coach: db.coach,
          customer: target,
          customMessage: customMessage || coachNote,
          language: resolvedLang,
        });
      }

      const defaultCountryCode = normalizeCountryCode(db.settings.defaultCountryCode || '+91');
      const normalizedPhone = normalizePhoneForWhatsApp(target.phone || '', defaultCountryCode);

      ctx.selectCustomer?.(target.id);
      ctx.openWhatsAppDispatch?.({
        customer: target,
        messageType,
        phone: target.phone || '',
        defaultCountryCode,
        message,
        graphicalHtml,
        latest,
        previous,
        readingsHistory: custReadings,
        wellness,
        coachNote: coachNote || customMessage,
        followUp: pendingFollowUp,
      });

      return {
        status: 'whatsapp_dispatch_opened',
        customer: target.name,
        message_type: messageType,
        phone_ready: normalizedPhone.isValid,
        destination_phone: normalizedPhone.isValid
          ? normalizedPhone.display
          : `(missing or invalid — coach can type and save phone in dialog; default ${defaultCountryCode})`,
        includes_report_card: messageType === 'report' || messageType === 'certificate',
        message: normalizedPhone.isValid
          ? `Opened the pre-filled WhatsApp dialog for ${target.name} (${normalizedPhone.display}). Coach can review and click Open in WhatsApp or Download PNG & Open WhatsApp.`
          : `Opened the WhatsApp dialog for ${target.name}, but their phone number is not saved yet. Let the coach know they can enter and save the number right in the open window.`,
      };
    }

    case 'navigate_to_section': {
      const section = String(args.section || '').trim().toLowerCase();
      const target = args.customer_name
        ? findCustomerByName(db.customers, String(args.customer_name), ctx.getActiveCustomerId?.())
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
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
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
      ctx.showVoiceSpotlight?.({
        id: `spot-fu-done-${Date.now()}`,
        kind: 'action_notice',
        title: 'Follow-up Completed',
        subtitle: `${target.name} · ${matched.due_at.slice(0, 10)}`,
        details: [matched.summary],
      });
      return {
        status: 'followup_completed',
        customer: target.name,
        summary: matched.summary,
        due_at: matched.due_at,
      };
    }

    case 'export_customer_report': {
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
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
        ctx.showVoiceSpotlight?.({
          id: `spot-exp-${Date.now()}`,
          kind: 'action_notice',
          title: 'Report Exported as PNG',
          subtitle: target.name,
          details: [filename || 'report.png downloaded'],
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

    case 'show_customer_metrics': {
      const target = findCustomerByName(
        db.customers,
        String(args.customer_name || ''),
        ctx.getActiveCustomerId?.()
      );
      if (!target) return { error: `No customer found matching "${String(args.customer_name || '')}".` };
      ctx.selectCustomer?.(target.id);
      const spotlight = buildMetricsSpotlightPayload({
        customer: target,
        readings: db.readings,
        statusLabel: 'Live Metrics Preview',
        pinned: Boolean(args.pin),
      });
      ctx.showVoiceSpotlight?.(spotlight);
      const custReadings = db.readings
        .filter((r) => r.customer_id === target.id)
        .sort((a, b) => b.measured_at.localeCompare(a.measured_at));
      const latest = custReadings[0] || null;
      return {
        status: 'metrics_floating_window_shown',
        customer: target.name,
        goal: target.goal,
        measured_at: latest?.measured_at?.slice(0, 10) || null,
        weight_kg: latest?.body_weight_kg ?? target.current_weight_kg ?? null,
        bmi: latest?.bmi ?? null,
        body_fat_percent: latest?.body_fat_percent ?? null,
        muscle_rate_percent: latest?.muscle_rate_percent ?? null,
        visceral_fat: latest?.visceral_fat ?? null,
        bmr_kcal: latest?.bmr_kcal ?? null,
        message: `Floating 5-second metrics card is now visible on screen for ${target.name}. Summarize their key numbers concisely.`,
      };
    }

    case 'get_followup_reminders': {
      const todayIso = getLocalTodayIso();
      const weekEndIso = getLocalTodayIso(new Date(Date.now() + 7 * 86400_000));
      const timeframe = String(args.timeframe || 'all').toLowerCase();
      const target = args.customer_name
        ? findCustomerByName(db.customers, String(args.customer_name), ctx.getActiveCustomerId?.())
        : undefined;

      const customerMap = new Map(db.customers.map((c) => [c.id, c]));
      const pending = db.followUps
        .filter((f) => f.status === 'pending')
        .filter((f) => (!target ? true : f.customer_id === target.id))
        .filter((f) => {
          const d = f.due_at.slice(0, 10);
          if (timeframe === 'overdue') return d < todayIso;
          if (timeframe === 'today') return d <= todayIso;
          if (timeframe === 'week') return d <= weekEndIso;
          return true;
        })
        .sort((a, b) => a.due_at.localeCompare(b.due_at));

      const items = pending.slice(0, 8).map((f) => {
        const d = f.due_at.slice(0, 10);
        const urgency: 'overdue' | 'today' | 'upcoming' =
          d < todayIso ? 'overdue' : d === todayIso ? 'today' : 'upcoming';
        return {
          id: f.id,
          customerId: f.customer_id,
          customerName: customerMap.get(f.customer_id)?.name || 'Customer',
          dueAt: d,
          summary: f.summary,
          urgency,
        };
      });

      const overdueCount = items.filter((i) => i.urgency === 'overdue').length;
      const todayCount = items.filter((i) => i.urgency === 'today').length;
      const upcomingCount = items.filter((i) => i.urgency === 'upcoming').length;

      ctx.showVoiceSpotlight?.({
        id: `spot-fu-list-${Date.now()}`,
        kind: 'followups',
        title: target ? `${target.name} — Follow-ups` : 'Follow-up Reminders',
        subtitle:
          items.length === 0
            ? 'All caught up — no pending check-ins'
            : `${overdueCount} overdue · ${todayCount} due today · ${upcomingCount} upcoming`,
        items,
      });

      return {
        status: 'reminders_shown',
        total_pending: pending.length,
        overdue_count: overdueCount,
        due_today_count: todayCount,
        upcoming_count: upcomingCount,
        reminders: items,
      };
    }

    case 'update_coach_app_settings': {
      const changes: string[] = [];
      const patch: {
        workspaceMode?: 'Assistant Mode' | 'Coach Mode';
        voiceName?: string;
        speechLanguage?: EngineSettings['speechLanguage'];
        speakResponses?: boolean;
        avatarStyle?: AvatarStyle;
      } = {};

      if (typeof args.workspace_mode === 'string' && args.workspace_mode.trim()) {
        const mode = /coach/i.test(args.workspace_mode) ? 'Coach Mode' : 'Assistant Mode';
        patch.workspaceMode = mode;
        changes.push(`Mode: ${mode}`);
      }
      if (typeof args.speech_language === 'string' && args.speech_language.trim()) {
        const rawLang = args.speech_language.trim().toLowerCase();
        const lang: EngineSettings['speechLanguage'] =
          rawLang.includes('tanglish') || rawLang.includes('mix')
            ? 'tanglish'
            : rawLang.includes('ta') || rawLang.includes('tamil')
            ? 'ta-IN'
            : rawLang.includes('en-us') || rawLang.includes('american') || rawLang.includes('us')
            ? 'en-US'
            : 'en-IN';
        patch.speechLanguage = lang;
        const langLabel =
          lang === 'ta-IN' ? 'Tamil' : lang === 'tanglish' ? 'Tanglish' : lang === 'en-US' ? 'English (US)' : 'English';
        changes.push(`Language: ${langLabel}`);
      }
      if (typeof args.voice_name === 'string' && args.voice_name.trim()) {
        const v = args.voice_name.trim();
        patch.voiceName = v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();
        changes.push(`Voice: ${patch.voiceName}`);
      }
      if (typeof args.speak_responses === 'boolean') {
        patch.speakResponses = args.speak_responses;
        changes.push(`Voice Replies: ${args.speak_responses ? 'On' : 'Off'}`);
      }
      if (typeof args.avatar_style === 'string' && args.avatar_style.trim()) {
        const validStyles: AvatarStyle[] = ['minimal_boy', 'handsome_boy', 'cute_robot', 'holo_blob'];
        const norm = args.avatar_style.trim().toLowerCase().replace(/\s+/g, '_') as AvatarStyle;
        if (validStyles.includes(norm)) {
          patch.avatarStyle = norm;
          changes.push(`Avatar: ${norm.replace(/_/g, ' ')}`);
        }
      }

      if (changes.length === 0) {
        return { error: 'No recognized app settings were provided to update.' };
      }

      ctx.updateAppSettings?.(patch);
      ctx.showVoiceSpotlight?.({
        id: `spot-settings-${Date.now()}`,
        kind: 'action_notice',
        title: 'Settings Updated',
        subtitle: 'Applied by voice command',
        details: changes,
      });
      return { status: 'settings_updated', applied: changes };
    }

    case 'start_lecture_time': {
      const topic = String(args.topic || '').trim();
      const duration =
        typeof args.duration_minutes === 'number' && Number.isFinite(args.duration_minutes)
          ? Math.max(3, Math.min(5, Math.round(args.duration_minutes)))
          : 4;
      if (!topic) {
        return {
          status: 'needs_topic',
          message:
            'Ask the listener warmly which health, wellness, body, organ, physique, first-aid, or lifestyle topic they want a 3 to 5 minute lecture on.',
        };
      }
      if (!ctx.startLecture) {
        return { status: 'unavailable', message: 'Lecture Time player is not available right now.' };
      }
      const started = await ctx.startLecture(topic, duration);
      return {
        status: started.ok ? 'lecture_started' : 'lecture_rejected',
        title: started.title || topic,
        segments_count: started.segmentsCount || 0,
        instruction: started.ok
          ? 'Lecture Time is now playing on screen automatically. Keep your own reply silent or 1 brief phrase (e.g. "Starting Lecture Time now.") so you do not speak over the lecture.'
          : started.message,
      };
    }

    case 'express_avatar_emotion': {
      const raw = String(args.emotion || '')
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, '_');

      const aliasMap: Record<string, AvatarEmotion> = {
        happy: 'happy',
        joy: 'happy',
        glad: 'happy',
        smile: 'smile',
        smiling: 'smile',
        warm_smile: 'smile',
        cheer: 'cheer',
        cheering: 'cheer',
        yay: 'cheer',
        hurray: 'cheer',
        fireworks: 'fireworks',
        firework: 'fireworks',
        celebration: 'fireworks',
        celebrate: 'fireworks',
        thumbs_up: 'thumbs_up',
        thumb_up: 'thumbs_up',
        thumbsup: 'thumbs_up',
        thumbup: 'thumbs_up',
        dance: 'dance',
        quick_dance: 'dance',
        quick_dance_step: 'dance',
        dance_step: 'dance',
        laugh: 'laugh',
        laughing: 'laugh',
        chuckle: 'laugh',
        haha: 'laugh',
        caring: 'caring',
        heart: 'caring',
        love: 'caring',
        excited: 'excited',
        neutral: 'neutral',
      };

      let resolved: AvatarEmotion = aliasMap[raw] || 'smile';

      // Strict guardrail: never use laugh in Customer Introduction Mode
      if (ctx.isCustomerIntroMode() && resolved === 'laugh') {
        resolved = 'smile';
        ctx.triggerEmotion?.('smile', 5500);
        return {
          status: 'adjusted_for_customer_mode',
          applied_emotion: 'smile',
          note: 'Laugh is reserved strictly for coach humor and never used with customers. Expressed a warm smile instead.',
        };
      }

      const defaultSec =
        resolved === 'fireworks' || resolved === 'dance' || resolved === 'cheer'
          ? 6
          : resolved === 'thumbs_up' || resolved === 'laugh'
          ? 5.5
          : 5.5;
      const requestedSec = toNumericArg(args.duration_seconds);
      const durationMs =
        requestedSec !== null
          ? Math.max(2500, Math.min(10000, Math.round(requestedSec * 1000)))
          : Math.round(defaultSec * 1000);

      ctx.triggerEmotion?.(resolved, durationMs);
      return {
        status: 'emotion_expressed',
        emotion: resolved,
        duration_seconds: Math.round((durationMs / 1000) * 10) / 10,
      };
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

const INLINE_EMOTION_ALIAS: Record<string, AvatarEmotion> = {
  happy: 'happy',
  smile: 'smile',
  cheer: 'cheer',
  fireworks: 'fireworks',
  firework: 'fireworks',
  thumbs_up: 'thumbs_up',
  thumbsup: 'thumbs_up',
  thumb_up: 'thumbs_up',
  dance: 'dance',
  quick_dance: 'dance',
  laugh: 'laugh',
  caring: 'caring',
  excited: 'excited',
  neutral: 'neutral',
};

export function extractInlineEmotionTag(
  rawText: string,
  allowLaugh = true
): { cleanText: string; emotion: AvatarEmotion | null } {
  let detected: AvatarEmotion | null = null;
  const cleanText = rawText
    .replace(/\[EMO\s*:\s*([a-zA-Z_ -]+)\]/gi, (_match, rawKey: string) => {
      const norm = rawKey.trim().toLowerCase().replace(/[\s-]+/g, '_');
      const mapped = INLINE_EMOTION_ALIAS[norm];
      if (mapped && !detected) {
        detected = mapped === 'laugh' && !allowLaugh ? 'smile' : mapped;
      }
      return '';
    })
    .replace(/^\s+/, '')
    .trim();
  return { cleanText, emotion: detected };
}

export interface ChatTurnResult {
  reply: string;
  emotion?: AvatarEmotion | null;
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
        if (call.name !== 'express_avatar_emotion') {
          toolsUsed.push(call.name);
          onToolStart?.(call.name);
        }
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

    const { cleanText, emotion } = extractInlineEmotionTag(data.text || '', !isCustomerIntroMode);
    return {
      reply: cleanText || 'Done, Coach. Let me know what you would like next.',
      emotion,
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
