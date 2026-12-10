import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared server-side Gemini clients (dynamically refreshed if secret updates)
function getApiKey(): string {
  const customKeyName = Object.keys(process.env).find(
    (k) => k.toLowerCase().replace(/-/g, '_') === 'herba_gemini_api_key' && Boolean(process.env[k]?.trim())
  );
  const raw =
    (customKeyName ? process.env[customKeyName] : '') ||
    process.env.GEMINI_API_KEY ||
    '';
  return raw
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
}

interface ClientBundle {
  key: string;
  ai: GoogleGenAI;
  aiBeta: GoogleGenAI;
  liveAi: GoogleGenAI;
  ttsAi: GoogleGenAI;
}

let cachedClients: ClientBundle | null = null;

function getClients(): ClientBundle {
  const key = getApiKey();
  if (cachedClients && cachedClients.key === key) {
    return cachedClients;
  }
  const httpOptions = { headers: { 'User-Agent': 'aistudio-build' } };
  cachedClients = {
    key,
    ai: new GoogleGenAI({ apiKey: key, httpOptions }),
    aiBeta: new GoogleGenAI({ apiKey: key, apiVersion: 'v1beta', httpOptions }),
    liveAi: new GoogleGenAI({ apiKey: key, apiVersion: 'v1beta', httpOptions }),
    ttsAi: new GoogleGenAI({ apiKey: key, apiVersion: 'v1beta', httpOptions }),
  };
  return cachedClients;
}

const HERBA_TOOLS: FunctionDeclaration[] = [
  {
    name: 'list_or_search_customers',
    description:
      'List all customers or search customers by name, status, or goal. Only available in Coach/Assistant Mode (never in Customer Intro Mode).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Optional name, email, or keyword filter.' },
        status: {
          type: Type.STRING,
          description: 'Optional status filter: new, active, follow-up-due, needs-support, paused, completed-goal.',
        },
      },
    },
  },
  {
    name: 'add_customer',
    description: 'Create a new customer profile in the coach workspace.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Customer full name.' },
        email: { type: Type.STRING },
        phone: { type: Type.STRING },
        age: { type: Type.NUMBER },
        dob: { type: Type.STRING, description: 'Optional date of birth in YYYY-MM-DD format.' },
        gender: { type: Type.STRING, description: 'Male, Female, or Other.' },
        height_cm: { type: Type.NUMBER },
        starting_weight_kg: { type: Type.NUMBER },
        current_weight_kg: { type: Type.NUMBER },
        goal: { type: Type.STRING, description: 'Primary wellness goal.' },
        notes: { type: Type.STRING },
        consent_status: { type: Type.STRING, description: 'granted, pending, or declined.' },
      },
      required: ['name'],
    },
  },
  {
    name: 'edit_customer',
    description:
      'Update an existing customer profile by name (name, email, phone, age, dob, gender, height_cm, current_weight_kg, goal, status, latest_feeling, notes). If updating weight or body composition metrics, update_customer_parameters is preferred; calling edit_customer with current_weight_kg also syncs today body reading automatically.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING, description: 'Existing customer name to look up.' },
        name: { type: Type.STRING },
        email: { type: Type.STRING },
        phone: { type: Type.STRING },
        age: { type: Type.NUMBER },
        dob: { type: Type.STRING, description: 'Optional date of birth YYYY-MM-DD.' },
        gender: { type: Type.STRING },
        height_cm: { type: Type.NUMBER },
        current_weight_kg: { type: Type.NUMBER },
        goal: { type: Type.STRING },
        status: { type: Type.STRING },
        latest_feeling: { type: Type.STRING },
        notes: { type: Type.STRING },
      },
      required: ['customer_name'],
    },
  },
  {
    name: 'delete_customer',
    description:
      'Request deletion of a customer profile. Always requires explicit coach confirmation before removing data.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING, description: 'Name of the customer to delete.' },
      },
      required: ['customer_name'],
    },
  },
  {
    name: 'add_body_reading',
    description: 'Record a body composition reading for an existing customer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING },
        body_weight_kg: { type: Type.NUMBER },
        bmi: { type: Type.NUMBER },
        body_fat_percent: { type: Type.NUMBER },
        muscle_rate_percent: { type: Type.NUMBER },
        body_water_percent: { type: Type.NUMBER },
        bmr_kcal: { type: Type.NUMBER },
        visceral_fat: { type: Type.NUMBER },
        subcutaneous_fat_percent: { type: Type.NUMBER },
        protein_mass_kg: { type: Type.NUMBER },
        bone_mass_kg: { type: Type.NUMBER },
        metabolic_age: { type: Type.NUMBER },
        source_type: { type: Type.STRING, description: 'manual, device, or screenshot.' },
      },
      required: ['customer_name'],
    },
  },
  {
    name: 'compare_customer_progress',
    description:
      'Compare a customer latest body-composition reading against their previous reading and return duration, weight deltas, and reference weight comparison.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING },
      },
      required: ['customer_name'],
    },
  },
  {
    name: 'calculate_wellness_macros',
    description:
      'Calculate transparent Mifflin-St Jeor BMR, height-based reference weight, TDEE, and daily macro targets with guardrails.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING, description: 'Optional customer name to pull recorded stats.' },
        weight_kg: { type: Type.NUMBER },
        height_cm: { type: Type.NUMBER },
        age: { type: Type.NUMBER },
        gender: { type: Type.STRING, description: 'Male or Female.' },
        activity_level: {
          type: Type.STRING,
          description: 'sedentary, lightly_active, moderately_active, very_active, or highly_active.',
        },
        goal_type: {
          type: Type.STRING,
          description: 'maintenance, gentle_fat_loss, or gentle_gain.',
        },
        protein_factor: { type: Type.NUMBER, description: 'Grams of protein per kg (e.g. 1.4 or 1.6).' },
        fat_percent: { type: Type.NUMBER, description: 'Decimal fat share between 0.20 and 0.40 (default 0.30).' },
      },
    },
  },
  {
    name: 'lookup_herbalife_product',
    description:
      'Search the verified Herbalife Product Catalog (US #6240-US-45 and India Market Range: Afresh, Shakemate, Dinoshake, Beta Heart, Vritilife, etc.) by name, SKU, flavor, goal, or category. Always call this before answering product questions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Product name, SKU code, ingredient, goal, or category.' },
        audience: { type: Type.STRING, description: 'coach or customer.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'lookup_herbalife_knowledge',
    description:
      'Search the verified Herbalife Fitness Manual (Dr. David Heber & Dr. Luigi Gratton) and Global Nutrition Philosophy for coaching science: 40/30/30 macros, Cellular Nutrition, ShapeWorks pillars, protein targets (~1g/lb LBM), BIA body-composition & week-1 diuresis, heart rate zones, pre/post-workout recovery, ACSM hydration, GI/GL, Seven Colors of Health, NAB scientists, meal plans, recipes, and compliance/refund policy.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Nutrition science, BIA, exercise, hydration, recipe, or coaching topic.' },
        audience: { type: Type.STRING, description: 'coach or customer.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'search_health_fitness_web',
    description:
      'Search the live internet STRICTLY for health, fitness, nutrition, wellness, body composition, or Herbalife product information (such as Herbalife Niteworks, regional SKUs, ingredients, or exercise science) when the bundled catalogs/manuals do not cover the question. NEVER use for non-health/non-fitness topics.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Health, fitness, nutrition, wellness, or Herbalife product search query.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'save_herba_memory',
    description:
      'Persist a durable coach preference, communication style note, or coaching fact into Firebase cloud memory so Herba remembers it seamlessly in future conversations.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        note: {
          type: Type.STRING,
          description: 'Short, clear preference or fact to remember (e.g., "Coach prefers concise Tamil summaries" or "Coach primarily recommends India catalog products").',
        },
        category: {
          type: Type.STRING,
          description: 'Use "style" for overall coaching/response style preferences or "fact" for a specific remembered fact.',
        },
      },
      required: ['note'],
    },
  },
  {
    name: 'schedule_followup',
    description: 'Schedule a coaching follow-up check-in for a customer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING },
        due_at: { type: Type.STRING, description: 'ISO date YYYY-MM-DD (defaults to 3 days from today if omitted).' },
        summary: { type: Type.STRING, description: 'Short purpose of the follow-up.' },
      },
      required: ['customer_name', 'summary'],
    },
  },
  {
    name: 'get_coach_briefing',
    description:
      'Retrieve today coaching dashboard summary: active customer count, follow-ups due today, customers needing attention, and Best Progress of the Week.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'start_customer_intro_mode',
    description:
      'Switch Herba into strict privacy-locked Customer Introduction Mode to warmly onboard a new customer sitting with the coach.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING, description: 'Optional initial name if the coach already mentioned it.' },
      },
    },
  },
  {
    name: 'end_customer_intro_mode',
    description:
      'Finish Customer Introduction Mode, open the Review & Save Profile draft modal if details were collected, and return to Coach Mode.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        open_review_modal: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'update_customer_parameters',
    description:
      'PRIMARY tool to update a customer weight, body composition metrics, or profile fields immediately in one call. Always call this tool BEFORE confirming any weight or metric update to the coach. Syncs both the customer profile weight and today body reading immediately on screen.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING, description: 'Customer name to update.' },
        age: { type: Type.NUMBER },
        dob: { type: Type.STRING, description: 'Optional date of birth YYYY-MM-DD.' },
        gender: { type: Type.STRING },
        height_cm: { type: Type.NUMBER },
        email: { type: Type.STRING },
        phone: { type: Type.STRING },
        goal: { type: Type.STRING },
        status: { type: Type.STRING },
        latest_feeling: { type: Type.STRING },
        notes: { type: Type.STRING },
        starting_weight_kg: { type: Type.NUMBER },
        current_weight_kg: { type: Type.NUMBER },
        measured_at: { type: Type.STRING, description: 'Reading date YYYY-MM-DD (defaults to today).' },
        body_weight_kg: { type: Type.NUMBER },
        bmr_kcal: { type: Type.NUMBER },
        bmi: { type: Type.NUMBER },
        body_fat_percent: { type: Type.NUMBER },
        visceral_fat: { type: Type.NUMBER },
        subcutaneous_fat_percent: { type: Type.NUMBER },
        muscle_rate_percent: { type: Type.NUMBER },
        body_water_percent: { type: Type.NUMBER },
        protein_mass_kg: { type: Type.NUMBER },
        bone_mass_kg: { type: Type.NUMBER },
        metabolic_age: { type: Type.NUMBER },
        muscle_mass_kg: { type: Type.NUMBER },
        weight_without_fat_kg: { type: Type.NUMBER },
        skeletal_muscle_mass_kg: { type: Type.NUMBER },
        obesity_level: { type: Type.STRING },
        obesity_grade: { type: Type.STRING },
      },
      required: ['customer_name'],
    },
  },
  {
    name: 'show_customer_report',
    description:
      'Autonomously open the Reports page directly for a specific customer on screen, selecting them and loading their primary-metric wellness summary or progress certificate.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING, description: 'Customer name whose report should be displayed.' },
        report_type: { type: Type.STRING, description: 'summary or certificate (default summary).' },
        coach_note: { type: Type.STRING, description: 'Optional coach note to prefill on the report.' },
        auto_save: { type: Type.BOOLEAN, description: 'Set true to also save a snapshot of this report to Firestore.' },
      },
      required: ['customer_name'],
    },
  },
  {
    name: 'send_customer_email',
    description:
      'Prepare a ready-to-send email (wellness report, certificate, follow-up reminder, or custom coaching message) for a customer and immediately open the Email Dispatch dialog on screen with To, Subject, Body, and Gmail launch buttons pre-filled.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING, description: 'Customer name to email.' },
        email_type: {
          type: Type.STRING,
          description: 'report, certificate, followup, or custom (default report).',
        },
        subject: { type: Type.STRING, description: 'Optional custom subject line.' },
        custom_message: { type: Type.STRING, description: 'Optional custom email body or coaching message.' },
        coach_note: { type: Type.STRING, description: 'Optional coach note included inside a report/certificate email.' },
      },
      required: ['customer_name'],
    },
  },
  {
    name: 'send_customer_whatsapp',
    description:
      'Prepare a pre-filled WhatsApp message (wellness progress report, recognition certificate, follow-up reminder, or custom coaching message) for a customer using the coach WhatsApp account, normalizing their phone number with the coach default country code (+91 by default), and open the WhatsApp Dispatch dialog on screen with PNG/PDF report card export and 1-click Open in WhatsApp.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING, description: 'Customer name to message on WhatsApp (or "active" for current customer).' },
        message_type: {
          type: Type.STRING,
          description: 'report, certificate, followup, or custom (default report). Use followup for reminders/check-ins.',
        },
        custom_message: {
          type: Type.STRING,
          description: 'Optional custom reminder note or message body spoken by the coach.',
        },
        coach_note: {
          type: Type.STRING,
          description: 'Optional coach encouragement note appended to a report or certificate.',
        },
        language: {
          type: Type.STRING,
          description: 'Optional language override: "ta-IN" for Tamil or "en" for English. Defaults to coach speech language.',
        },
      },
      required: ['customer_name'],
    },
  },
  {
    name: 'navigate_to_section',
    description:
      'Hands-free navigation to any app section or customer subpage (home, customers, metrics, insights, photos, reports, followups, products, settings), optionally focusing a specific customer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        section: {
          type: Type.STRING,
          description: 'One of: home, customers, metrics, insights, photos, reports, followups, products, settings.',
        },
        customer_name: {
          type: Type.STRING,
          description: 'Optional customer name to select (or open Photo Studio / Metrics / Report for).',
        },
      },
      required: ['section'],
    },
  },
  {
    name: 'complete_followup',
    description: 'Mark a customer pending follow-up check-in as completed by voice command.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING, description: 'Customer whose follow-up should be marked completed.' },
        summary_hint: { type: Type.STRING, description: 'Optional keyword to match a specific follow-up.' },
      },
      required: ['customer_name'],
    },
  },
  {
    name: 'export_customer_report',
    description: 'Export a customer wellness report or certificate immediately as PDF (print dialog) or PNG download.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: { type: Type.STRING, description: 'Customer name.' },
        format: { type: Type.STRING, description: 'pdf or png.' },
        report_type: { type: Type.STRING, description: 'summary or certificate (default summary).' },
      },
      required: ['customer_name', 'format'],
    },
  },
  {
    name: 'show_customer_metrics',
    description:
      'Display a sleek 5-second floating spotlight window on screen showing a customer latest body composition metrics (weight, ideal progress, BMI, body fat, muscle rate, visceral fat, BMR, metabolic age, and deltas) without leaving the current screen. Call this whenever the coach asks to see, check, or show a customer metrics or stats.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: {
          type: Type.STRING,
          description: 'Customer name (leave blank or say "active" to show the currently active customer).',
        },
        pin: {
          type: Type.BOOLEAN,
          description: 'Set true only if the coach asks to pin or keep the metrics window open.',
        },
      },
    },
  },
  {
    name: 'get_followup_reminders',
    description:
      'Retrieve pending coaching follow-up reminders (overdue, due today, or upcoming) and pop up a 5-second floating reminder card on screen with quick Mark Done and Email buttons. Call whenever the coach asks to be reminded about follow-ups or who to check in with.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customer_name: {
          type: Type.STRING,
          description: 'Optional customer name to filter reminders for a specific person.',
        },
        timeframe: {
          type: Type.STRING,
          description: 'today, overdue, week, or all (default all).',
        },
      },
    },
  },
  {
    name: 'update_coach_app_settings',
    description:
      'Change HerbaRAJ app options hands-free by voice: switch workspace mode (Assistant Mode or Coach Mode), speech language (en-IN, en-US, ta-IN, tanglish), Herba voice (Zephyr, Aoede, Kore, Puck, Charon, Fenrir, Leda, Orus), avatar style (minimal_boy, handsome_boy, cute_robot, holo_blob), or toggle spoken replies on/off.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        workspace_mode: { type: Type.STRING, description: 'Assistant Mode or Coach Mode.' },
        speech_language: { type: Type.STRING, description: 'en-IN, en-US, ta-IN (Tamil), or tanglish.' },
        voice_name: { type: Type.STRING, description: 'Voice name such as Zephyr, Aoede, Kore, Puck, Charon, Fenrir.' },
        speak_responses: { type: Type.BOOLEAN, description: 'true to speak replies aloud, false to silence Herba replies.' },
        avatar_style: { type: Type.STRING, description: 'minimal_boy, handsome_boy, cute_robot, or holo_blob.' },
      },
    },
  },
  {
    name: 'start_lecture_time',
    description:
      'Launch Herba Lecture Time: a 3-to-5 minute structured, segment-by-segment spoken lecture on any health, wellness, human body, physique, organ, first-aid, nutrition, or lifestyle topic. Call this immediately whenever the user says "lecture time" with a topic or asks for a full lecture/speech on a health/body/first-aid topic.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: {
          type: Type.STRING,
          description: 'The health, wellness, human body, physique, organ, first-aid, or lifestyle topic to lecture on.',
        },
        duration_minutes: {
          type: Type.NUMBER,
          description: 'Preferred duration between 3 and 5 minutes (default 4).',
        },
      },
      required: ['topic'],
    },
  },
  {
    name: 'lookup_herbaraj_help',
    description:
      'Look up accurate step-by-step help, instructions, voice commands, button locations, and troubleshooting for ANY HerbaRAJ feature or option (Live Voice, Mute Mic vs Voice Reply Off, Quick Actions, Customers, 16 Body Metrics, Scale Screenshot Scanner, 5-Second Spotlight, WhatsApp reminders & reports, Gmail loader, Reports & Certificates, Follow-ups, Photo Studio, Lecture Time, Product Catalog, Customer Intro Mode, Cloud Memory, Avatars, Backups, PWA install). Call this whenever the user asks what Herba/HerbaRAJ can do, how to use any feature, where to find an option, or needs troubleshooting.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description:
            'Feature name, question, or "all" for a full overview of everything HerbaRAJ can do (e.g., "whatsapp", "photo studio", "lecture time", "mute mic", "backup", "all").',
        },
      },
      required: ['query'],
    },
  },
];

const CUSTOMER_INTRO_TOOLS: FunctionDeclaration[] = [
  {
    name: 'lookup_herbalife_product',
    description: 'Look up verified Herbalife product details (US & India catalogs) for a customer without revealing any other customer data.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING },
        audience: { type: Type.STRING },
      },
      required: ['query'],
    },
  },
  {
    name: 'lookup_herbalife_knowledge',
    description: 'Look up verified Herbalife Fitness Manual & Global Nutrition Philosophy science for a customer without revealing any other customer data.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING },
        audience: { type: Type.STRING },
      },
      required: ['query'],
    },
  },
  {
    name: 'lookup_herbaraj_help',
    description:
      'Look up accurate help explaining what HerbaRAJ is and how its wellness journal features work (safe in Customer Intro Mode — never exposes any other customer data).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING },
      },
      required: ['query'],
    },
  },
  {
    name: 'search_health_fitness_web',
    description:
      'Search the live internet STRICTLY for health, fitness, nutrition, wellness, or Herbalife product information without revealing any customer data.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING },
      },
      required: ['query'],
    },
  },
  {
    name: 'start_lecture_time',
    description:
      'Launch Herba Lecture Time: a 3-to-5 minute structured spoken lecture on any health, wellness, body, physique, organ, first-aid, or lifestyle topic without exposing any other customer data.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: { type: Type.STRING },
        duration_minutes: { type: Type.NUMBER },
      },
      required: ['topic'],
    },
  },
  {
    name: 'end_customer_intro_mode',
    description: 'Complete onboarding and open the Review & Save Profile modal for the coach to review and save.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        open_review_modal: { type: Type.BOOLEAN },
      },
    },
  },
];

const CHAT_MODEL_LADDER = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
];

const HEALTH_MODEL_LADDER = [
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
];

const LECTURE_MODEL_LADDER = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
];

function getFastThinkingConfig(model: string): { thinkingLevel: ThinkingLevel } | undefined {
  if (model === 'gemini-4-hydrogen') {
    return { thinkingLevel: ThinkingLevel.LOW };
  }
  if (model === 'gemini-3.5-flash-lite') {
    return { thinkingLevel: ThinkingLevel.MINIMAL };
  }
  return undefined;
}

const modelCooldownUntil = new Map<string, number>();

interface ParsedGeminiError {
  statusCode: number;
  message: string;
  isTransient: boolean;
  isAuth: boolean;
  isModelNotFound: boolean;
}

function parseGeminiError(err: unknown): ParsedGeminiError {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown error');
  let extractedMsg = raw;
  let code = 500;
  let statusText = '';

  const errObj = err as { status?: number; code?: number };
  if (typeof errObj?.status === 'number') code = errObj.status;
  else if (typeof errObj?.code === 'number') code = errObj.code;

  // Unwrap JSON error payload returned by @google/genai when present
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
        code?: number;
        status?: string;
      };
      const inner = parsed.error || parsed;
      if (typeof inner.code === 'number') code = inner.code;
      if (typeof inner.status === 'string') statusText = inner.status;
      if (typeof inner.message === 'string' && inner.message.trim()) {
        extractedMsg = inner.message.trim();
      }
    } catch {
      // Keep raw string if not valid JSON
    }
  }

  const combined = `${code} ${statusText} ${extractedMsg} ${raw}`.toLowerCase();
  const isInvalidKey =
    code === 401 ||
    combined.includes('api_key_invalid') ||
    combined.includes('api key not valid') ||
    combined.includes('unauthenticated') ||
    combined.includes('api key expired');

  const isAuth =
    isInvalidKey ||
    code === 403 ||
    combined.includes('permission_denied');

  const isModelNotFound =
    code === 404 ||
    combined.includes('not_found') ||
    combined.includes('is not found for api version') ||
    combined.includes('model not found') ||
    combined.includes('no longer available');

  const isQuota =
    code === 429 ||
    combined.includes('resource_exhausted') ||
    combined.includes('quota') ||
    combined.includes('rate limit');

  const isOverloaded =
    code === 503 ||
    code === 500 ||
    code === 502 ||
    code === 504 ||
    combined.includes('unavailable') ||
    combined.includes('high demand') ||
    combined.includes('overloaded') ||
    combined.includes('deadline_exceeded') ||
    combined.includes('econnreset') ||
    combined.includes('etimedout');

  const isTransient = !isAuth && (isQuota || isOverloaded);

  const isAccessTokenUnsupported = combined.includes('access_token_type_unsupported');

  const safeDetail = extractedMsg.replace(/AIza[0-9A-Za-z_-]+/g, '[redacted]').replace(/AQ\.[0-9A-Za-z._-]+/g, '[redacted]').slice(0, 220);

  let message = safeDetail;
  if (isAccessTokenUnsupported) {
    message =
      'Google rejected this API key with ACCESS_TOKEN_TYPE_UNSUPPORTED on generativelanguage.googleapis.com. Check that the key has "Generative Language API" enabled (no mismatched API restrictions) or create a fresh key in Google AI Studio and select it in Settings > Secrets.';
    code = 401;
  } else if (isAuth) {
    message = `Gemini authentication/permission error (${code}${statusText ? ` ${statusText}` : ''}): ${safeDetail}`;
    code = code === 403 ? 403 : 401;
  } else if (isQuota) {
    message = 'Gemini rate limit or quota was reached temporarily. Please wait a few seconds and try again.';
    code = 429;
  } else if (isOverloaded) {
    message = 'Gemini models are temporarily experiencing high demand. Please retry in a few seconds.';
    code = 503;
  }

  return { statusCode: code, message, isTransient, isAuth, isModelNotFound };
}

function getOrderedModels(ladder: string[]): string[] {
  const now = Date.now();
  const ready = ladder.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
  const cooling = ladder.filter((m) => (modelCooldownUntil.get(m) || 0) > now);
  return [...ready, ...cooling];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithFallback<T>(
  ladder: string[],
  runner: (client: GoogleGenAI, model: string) => Promise<T>
): Promise<{ result: T; modelUsed: string }> {
  const bundle = getClients();
  const clientsToTry: Array<{ label: string; client: GoogleGenAI }> = [
    { label: 'v1', client: bundle.ai },
    { label: 'v1beta', client: bundle.aiBeta },
  ];
  let lastError: unknown = null;

  for (const entry of clientsToTry) {
    const maxPasses = 2;
    let shouldTryNextClient = false;

    for (let pass = 0; pass < maxPasses; pass++) {
      if (pass > 0) {
        await sleep(900 * pass);
      }
      const ordered = getOrderedModels(ladder);
      let sawTransient = false;

      for (const model of ordered) {
        try {
          const result = await runner(entry.client, model);
          modelCooldownUntil.delete(model);
          return { result, modelUsed: model };
        } catch (err) {
          lastError = err;
          const parsed = parseGeminiError(err);
          console.warn(`[HerbaRAJ fallback] ${entry.label}/${model} -> ${parsed.statusCode}: ${parsed.message}`);
          if (parsed.isAuth && parsed.statusCode === 401) {
            shouldTryNextClient = true;
            break;
          }
          if (parsed.isModelNotFound || (parsed.isAuth && parsed.statusCode === 403)) {
            modelCooldownUntil.set(model, Date.now() + 5 * 60_000);
            continue;
          }
          if (parsed.isTransient) {
            sawTransient = true;
            modelCooldownUntil.set(model, Date.now() + 30_000);
            continue;
          }
          throw err;
        }
      }

      if (shouldTryNextClient || !sawTransient) {
        break;
      }
    }

    if (!shouldTryNextClient) {
      break;
    }
  }

  throw lastError || new Error('All Gemini models are temporarily unavailable.');
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // 0. Lightweight liveness probe for Google Cloud Run
  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  // 1. Health & Diagnostics
  app.get('/api/herba/health', async (_req, res) => {
    const key = getApiKey();
    const configured = Boolean(key);
    if (!configured) {
      return res.json({
        ok: false,
        configured: false,
        model: 'gemini-4-hydrogen',
        liveModel: 'gemini-4-live',
        ttsModel: 'gemini-3.8-flash-lite-tts',
        message: 'GEMINI_API_KEY is not configured in server secrets.',
      });
    }
    try {
      const { result: response, modelUsed } = await generateWithFallback(
        HEALTH_MODEL_LADDER,
        (client, model) =>
          client.models.generateContent({
            model,
            contents: 'Reply with OK',
            config: {
              thinkingConfig: getFastThinkingConfig(model),
            },
          })
      );
      return res.json({
        ok: true,
        configured: true,
        model: modelUsed,
        ladder: CHAT_MODEL_LADDER,
        liveModel: 'gemini-4-live',
        ttsModel: 'gemini-3.8-flash-lite-tts',
        reply: (response.text || 'OK').trim(),
      });
    } catch (err: unknown) {
      const parsed = parseGeminiError(err);
      return res.status(parsed.statusCode).json({
        ok: false,
        configured: true,
        model: 'gemini-4-hydrogen',
        retryable: parsed.isTransient,
        authError: parsed.isAuth,
        error: parsed.message,
      });
    }
  });

  // 2. Chat & Multi-Step Function Calling Proxy
  app.post('/api/herba/chat', async (req, res) => {
    try {
      const {
        contents,
        systemInstruction,
        isCustomerIntroMode = false,
      } = req.body as {
        contents: unknown[];
        systemInstruction: string;
        isCustomerIntroMode?: boolean;
      };

      if (!getApiKey()) {
        return res.status(401).json({
          error: 'GEMINI_API_KEY is missing in Settings > Secrets.',
          authError: true,
          retryable: false,
        });
      }

      const activeTools = isCustomerIntroMode ? CUSTOMER_INTRO_TOOLS : HERBA_TOOLS;
      const { result: response, modelUsed } = await generateWithFallback(
        CHAT_MODEL_LADDER,
        (client, model) =>
          client.models.generateContent({
            model,
            contents: contents as never,
            config: {
              systemInstruction,
              thinkingConfig: getFastThinkingConfig(model),
              tools: [{ functionDeclarations: activeTools }],
            },
          })
      );

      const modelContent = response.candidates?.[0]?.content || null;
      const functionCalls = response.functionCalls || [];
      const usage = response.usageMetadata;

      return res.json({
        text: response.text || '',
        functionCalls,
        modelContent,
        modelUsed,
        usage: {
          promptTokens: usage?.promptTokenCount || 0,
          outputTokens: usage?.candidatesTokenCount || 0,
          totalTokens: usage?.totalTokenCount || 0,
        },
      });
    } catch (err: unknown) {
      const parsed = parseGeminiError(err);
      console.error('[HerbaRAJ /api/herba/chat]', parsed.statusCode, parsed.message);
      return res.status(parsed.statusCode).json({
        error: parsed.message,
        retryable: parsed.isTransient,
        authError: parsed.isAuth,
      });
    }
  });

  // 2b. Restricted Health, Fitness, Nutrition & Herbalife Live Web Search (Google Search Grounding)
  const STRICT_HEALTH_WEB_SEARCH_INSTRUCTION = [
    'You are a strict health, fitness, nutrition, wellness, and Herbalife product web research verifier for HerbaRAJ.',
    'ALLOWED TOPICS ONLY: human health, fitness, exercise, nutrition, macros, hydration, sleep, body composition, wellness habits, dietary supplements, and Herbalife Nutrition products (including Niteworks, Formula 1, Afresh, Herbalife24, etc.).',
    'STRICT GUARDRAIL: If the user query is NOT genuinely about health, fitness, nutrition, wellness, or Herbalife products (for example: politics, news, movies, music, coding, programming, finance, stocks, crypto, travel, weather, cars, sports scores, celebrity gossip, or general trivia), output EXACTLY the single token: BLOCKED_OFF_TOPIC',
    'When the query IS on-topic, use Google Search to retrieve accurate, up-to-date facts.',
    'Summarize clearly in 2-4 crisp, factual sentences (under ~75 words) covering key ingredients or practical guidance plus a brief wellness disclaimer only when relevant. Never claim any product diagnoses, treats, cures, or prevents disease.',
  ].join('\n');

  const OFF_TOPIC_FAST_BLOCK =
    /\b(stock price|bitcoin|crypto|election|president|prime minister|movie review|box office|netflix|ipl score|cricket score|football score|write python|javascript code|html code|car price|flight ticket|hotel booking|weather forecast|horoscope|astrology)\b/i;

  app.post('/api/herba/web-search', async (req, res) => {
    try {
      if (!getApiKey()) {
        return res.status(401).json({
          allowed: false,
          error: 'GEMINI_API_KEY is missing in Settings > Secrets.',
        });
      }
      const rawQuery = String((req.body as { query?: string })?.query || '').trim();
      if (!rawQuery || rawQuery.length < 2) {
        return res.status(400).json({ allowed: false, error: 'Search query is required.' });
      }
      const query = rawQuery.slice(0, 350);

      if (OFF_TOPIC_FAST_BLOCK.test(query)) {
        return res.json({
          allowed: false,
          message:
            'Internet search is restricted strictly to health, fitness, nutrition, wellness, and Herbalife product topics.',
          sources: [],
        });
      }

      const { result: response, modelUsed } = await generateWithFallback(
        CHAT_MODEL_LADDER,
        (client, model) =>
          client.models.generateContent({
            model,
            contents: `Search query (health/fitness/nutrition/Herbalife only): ${query}`,
            config: {
              systemInstruction: STRICT_HEALTH_WEB_SEARCH_INSTRUCTION,
              thinkingConfig: getFastThinkingConfig(model),
              tools: [{ googleSearch: {} }],
            },
          })
      );

      const text = (response.text || '').trim();
      if (!text || /^BLOCKED_OFF_TOPIC\b/i.test(text) || text.includes('BLOCKED_OFF_TOPIC')) {
        return res.json({
          allowed: false,
          message:
            'Internet search is restricted strictly to health, fitness, nutrition, wellness, and Herbalife product topics.',
          sources: [],
        });
      }

      const rawChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const seenUris = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];
      for (const chunk of rawChunks) {
        const web = (chunk as { web?: { uri?: string; title?: string } })?.web;
        if (web?.uri && !seenUris.has(web.uri)) {
          seenUris.add(web.uri);
          sources.push({
            title: String(web.title || web.uri).slice(0, 140),
            uri: web.uri,
          });
        }
        if (sources.length >= 5) break;
      }

      return res.json({
        allowed: true,
        summary: text,
        sources,
        modelUsed,
      });
    } catch (err: unknown) {
      const parsed = parseGeminiError(err);
      console.error('[HerbaRAJ /api/herba/web-search]', parsed.statusCode, parsed.message);
      return res.status(parsed.statusCode).json({
        allowed: false,
        error: parsed.message,
      });
    }
  });

  // 3. Multimodal Vision Extraction for Body Composition Scale Screenshots
  app.post('/api/herba/extract-reading', async (req, res) => {
    try {
      if (!getApiKey()) {
        return res.status(401).json({
          error: 'GEMINI_API_KEY is missing in Settings > Secrets.',
          authError: true,
          retryable: false,
        });
      }
      const { imageBase64, mimeType = 'image/png' } = req.body as {
        imageBase64: string;
        mimeType?: string;
      };
      if (!imageBase64) {
        return res.status(400).json({ error: 'imageBase64 is required.' });
      }

      const { result: response, modelUsed } = await generateWithFallback(
        CHAT_MODEL_LADDER,
        (client, model) =>
          client.models.generateContent({
            model,
            contents: {
              parts: [
                { inlineData: { mimeType, data: imageBase64 } },
                {
                  text:
                    'Extract all visible body-composition scale measurements from this screenshot. ' +
                    'Return ONLY values clearly printed in the image. Omit or return null for any metric not visible. Never guess or fabricate numbers.',
                },
              ],
            },
            config: {
              thinkingConfig: getFastThinkingConfig(model),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  body_weight_kg: { type: Type.NUMBER, nullable: true },
                  bmi: { type: Type.NUMBER, nullable: true },
                  body_fat_percent: { type: Type.NUMBER, nullable: true },
                  muscle_rate_percent: { type: Type.NUMBER, nullable: true },
                  body_water_percent: { type: Type.NUMBER, nullable: true },
                  bone_mass_kg: { type: Type.NUMBER, nullable: true },
                  bmr_kcal: { type: Type.NUMBER, nullable: true },
                  metabolic_age: { type: Type.INTEGER, nullable: true },
                  visceral_fat: { type: Type.NUMBER, nullable: true },
                  subcutaneous_fat_percent: { type: Type.NUMBER, nullable: true },
                  protein_mass_kg: { type: Type.NUMBER, nullable: true },
                  muscle_mass_kg: { type: Type.NUMBER, nullable: true },
                  weight_without_fat_kg: { type: Type.NUMBER, nullable: true },
                  skeletal_muscle_mass_kg: { type: Type.NUMBER, nullable: true },
                  obesity_level: { type: Type.STRING, nullable: true },
                  obesity_grade: { type: Type.STRING, nullable: true },
                  source_notes: { type: Type.STRING, nullable: true },
                },
              },
            },
          })
      );

      const parsed = JSON.parse((response.text || '{}').trim());
      const usage = response.usageMetadata;
      return res.json({
        reading: parsed,
        modelUsed,
        usage: {
          promptTokens: usage?.promptTokenCount || 0,
          outputTokens: usage?.candidatesTokenCount || 0,
          totalTokens: usage?.totalTokenCount || 0,
        },
      });
    } catch (err: unknown) {
      const parsed = parseGeminiError(err);
      console.error('[HerbaRAJ /api/herba/extract-reading]', parsed.statusCode, parsed.message);
      return res.status(parsed.statusCode).json({
        error: parsed.message,
        retryable: parsed.isTransient,
        authError: parsed.isAuth,
      });
    }
  });

  // 3b. Token-Optimized Single-Shot Lecture Time Generator (1 lightweight Flash-Lite call -> 5 spoken 45-60s segments)
  const LECTURE_SYSTEM_INSTRUCTION = [
    'You are HerbaRAJ (Herba), an engaging, accurate wellness educator delivering "Lecture Time".',
    'STRICT TOPIC SCOPE: ONLY topics related to human health, wellness, human body, anatomy, organs, physique, exercise, fitness, nutrition, hydration, sleep, mental wellbeing, first aid, or healthy lifestyle habits.',
    'If the requested topic is clearly outside this scope (e.g., politics, coding, crypto, movies, celebrity news, finance, cars, sports scores), set allowed=false, explain politely in rejection_reason, and return an empty segments array.',
    'When allowed=true, create a single cohesive spoken lecture divided into exactly 5 sequential segments (or 4 if duration_minutes is 3):',
    '  - Segment 1: Warm hook & why this topic matters in everyday life.',
    '  - Segment 2: How the body / physiology / core mechanism works in clear everyday language.',
    '  - Segment 3: Practical real-world habits, signs to watch, or step-by-step technique (for first aid: clear safe steps).',
    '  - Segment 4: Common myths, mistakes to avoid, and smart optimizations.',
    '  - Segment 5: Actionable 7-day takeaway plan & encouraging closing.',
    'SPEECH PACING & TOKEN BUDGET:',
    '  - Each segment spoken_script MUST be 105 to 135 words (~45 to 55 seconds of natural speech, totaling ~4 to 5 minutes across all 5 segments).',
    '  - Write strictly for spoken delivery: natural contractions, warm transitions ("Now let us look at...", "Next..."), zero markdown bullets, zero asterisks, zero headings inside spoken_script.',
    '  - Never diagnose, prescribe medication, or claim cures. For First Aid topics, always remind listeners to call emergency services immediately for severe or life-threatening emergencies.',
  ].join('\n');

  app.post('/api/herba/lecture', async (req, res) => {
    try {
      if (!getApiKey()) {
        return res.status(401).json({
          allowed: false,
          error: 'GEMINI_API_KEY is missing in Settings > Secrets.',
        });
      }

      const body = req.body as {
        topic?: string;
        durationMinutes?: number;
        language?: string;
      };
      const rawTopic = String(body.topic || '').trim().slice(0, 220);
      if (!rawTopic || rawTopic.length < 2) {
        return res.status(400).json({ allowed: false, error: 'Please specify a health or wellness lecture topic.' });
      }

      if (OFF_TOPIC_FAST_BLOCK.test(rawTopic)) {
        return res.json({
          allowed: false,
          rejection_reason:
            'Lecture Time is dedicated to health, wellness, human body, organs, physique, first aid, and lifestyle topics. Pick any topic in those areas and I will deliver a full 3 to 5 minute talk!',
          segments: [],
        });
      }

      const durationMinutes = Math.max(3, Math.min(5, Math.round(Number(body.durationMinutes) || 4)));
      const segmentCount = durationMinutes <= 3 ? 4 : 5;
      const lang = String(body.language || 'en-IN');
      const langInstruction =
        lang === 'ta-IN'
          ? 'STRICT OUTPUT LANGUAGE: Write ALL headings, spoken_script, and takeaways strictly in warm, natural, everyday spoken Tamil (தமிழ் script, authentic Tamil Nadu educator tone, keeping medical terms clear).'
          : lang === 'tanglish'
          ? 'STRICT OUTPUT LANGUAGE: Write ALL headings, spoken_script, and takeaways strictly in warm, natural conversational Tanglish (everyday spoken Tamil written in English/Latin letters mixed naturally with clear English health terms; do NOT use Tamil Unicode script).'
          : 'STRICT OUTPUT LANGUAGE: Write ALL headings, spoken_script, and takeaways strictly in warm, clear, natural spoken English suitable for a wellness audience, even if the topic was requested in Tamil.';

      const { result: response, modelUsed } = await generateWithFallback(
        LECTURE_MODEL_LADDER,
        (client, model) =>
          client.models.generateContent({
            model,
            contents: `Lecture topic: "${rawTopic}"\nTarget duration: ${durationMinutes} minutes (${segmentCount} spoken segments of ~45-55 seconds each).\n${langInstruction}`,
            config: {
              systemInstruction: LECTURE_SYSTEM_INSTRUCTION,
              thinkingConfig: getFastThinkingConfig(model),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  allowed: { type: Type.BOOLEAN },
                  rejection_reason: { type: Type.STRING, nullable: true },
                  title: { type: Type.STRING },
                  category: { type: Type.STRING },
                  estimated_minutes: { type: Type.NUMBER },
                  disclaimer: { type: Type.STRING, nullable: true },
                  segments: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        index: { type: Type.INTEGER },
                        heading: { type: Type.STRING },
                        spoken_script: { type: Type.STRING },
                        takeaway: { type: Type.STRING },
                      },
                      required: ['index', 'heading', 'spoken_script', 'takeaway'],
                    },
                  },
                },
                required: ['allowed', 'title', 'category', 'estimated_minutes', 'segments'],
              },
            },
          })
      );

      const parsed = JSON.parse((response.text || '{}').trim()) as {
        allowed?: boolean;
        rejection_reason?: string | null;
        title?: string;
        category?: string;
        estimated_minutes?: number;
        disclaimer?: string | null;
        segments?: Array<{ index: number; heading: string; spoken_script: string; takeaway: string }>;
      };

      const usage = response.usageMetadata;
      return res.json({
        allowed: Boolean(parsed.allowed && Array.isArray(parsed.segments) && parsed.segments.length > 0),
        rejection_reason: parsed.rejection_reason || null,
        title: parsed.title || rawTopic,
        category: parsed.category || 'Health & Wellness',
        estimated_minutes: parsed.estimated_minutes || durationMinutes,
        disclaimer: parsed.disclaimer || null,
        segments: (parsed.segments || []).slice(0, 6).map((s, idx) => ({
          index: idx + 1,
          heading: String(s.heading || `Part ${idx + 1}`).trim(),
          spoken_script: String(s.spoken_script || '').trim(),
          takeaway: String(s.takeaway || '').trim(),
        })),
        modelUsed,
        usage: {
          promptTokens: usage?.promptTokenCount || 0,
          outputTokens: usage?.candidatesTokenCount || 0,
          totalTokens: usage?.totalTokenCount || 0,
        },
      });
    } catch (err: unknown) {
      const parsed = parseGeminiError(err);
      console.error('[HerbaRAJ /api/herba/lecture]', parsed.statusCode, parsed.message);
      return res.status(parsed.statusCode).json({
        allowed: false,
        error: parsed.message,
      });
    }
  });

  // 4. Gemini 3.8 Neural TTS Endpoint (WAV 24kHz mono 16-bit)
  app.post('/api/herba/tts', async (req, res) => {
    try {
      if (!getApiKey()) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is missing.' });
      }
      const { text, voiceName = 'Zephyr', language = 'auto' } = req.body as {
        text: string;
        voiceName?: string;
        language?: string;
      };
      const rawText = String(text || '').trim();
      let cleanText = rawText;
      if (cleanText.length > 3000) {
        const sliced = cleanText.slice(0, 3000);
        const lastSentenceEnd = Math.max(
          sliced.lastIndexOf('. '),
          sliced.lastIndexOf('? '),
          sliced.lastIndexOf('! '),
          sliced.lastIndexOf('\n')
        );
        cleanText =
          lastSentenceEnd > 1600
            ? sliced.slice(0, lastSentenceEnd + 1).trim()
            : sliced.slice(0, sliced.lastIndexOf(' ') > 0 ? sliced.lastIndexOf(' ') : 3000).trim();
      }
      if (!cleanText) {
        return res.status(400).json({ error: 'Text is required.' });
      }
      const hasTamilScript = /[\u0B80-\u0BFF]/.test(cleanText);
      const speechStyle =
        language === 'ta-IN' || (hasTamilScript && language !== 'en-IN' && language !== 'en-US')
          ? 'Natural, fluent native Tamil speaker from Tamil Nadu speaking warm, clear conversational Tamil with friendly wellness coach cadence and authentic pronunciation'
          : language === 'tanglish'
          ? 'Natural, fluent Tamil Nadu wellness coach speaking warm, friendly conversational Tanglish (spoken Tamil words written in English letters mixed with natural Indian English) with authentic Tamil pronunciation and encouraging cadence'
          : language === 'en-US'
          ? 'Warm, calm, encouraging American English wellness coaching assistant with clear, natural pronunciation'
          : 'Warm, calm, natural Indian English wellness coaching assistant with clear pronunciation and encouraging cadence';

      const response = await getClients().ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: speechStyle,
                },
              } as never,
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });
      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'No audio returned by TTS model.' });
      }
      return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (err: unknown) {
      const parsed = parseGeminiError(err);
      console.error('[HerbaRAJ /api/herba/tts]', parsed.statusCode, parsed.message);
      return res.status(parsed.statusCode).json({ error: parsed.message });
    }
  });

  const server = http.createServer(app);

  // Static / Vite Frontend Setup
  if (IS_PROD) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    // HMR & Vite WebSocket are disabled in this runtime; serve a clean /@vite/client
    // module implementing style injection & no-op HMR hooks so Vite 8 never attempts
    // a doomed HMR WebSocket connection.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + (search ? search.slice(1) + '&' : '') + queryToInject + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  // 5. Gemini Live Real-Time Audio WebSocket Bridge (/ws/live)
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    const urlPath = request.url || '';
    if (urlPath.startsWith('/ws/live')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    let isClosed = false;
    let isAlive = true;
    let suppressModelTurnAudio = false;

    const sendJson = (payload: Record<string, unknown>) => {
      if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
        try {
          clientWs.send(JSON.stringify(payload));
        } catch {
          // ignore broken pipe on closing socket
        }
      }
    };

    // Keep WebSocket alive across Cloud Run / Render proxies (~60s idle timeout)
    clientWs.on('pong', () => {
      isAlive = true;
    });
    const heartbeatTimer = setInterval(() => {
      if (isClosed || clientWs.readyState !== WebSocket.OPEN) return;
      if (!isAlive) {
        try {
          clientWs.terminate();
        } catch {
          // ignore
        }
        return;
      }
      isAlive = false;
      try {
        clientWs.ping();
      } catch {
        // ignore
      }
    }, 25_000);

    clientWs.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          systemInstruction?: string;
          voiceName?: string;
          isCustomerIntroMode?: boolean;
          audio?: string;
          text?: string;
          functionResponses?: Array<{ id?: string; name: string; response: Record<string, unknown> }>;
        };

        if (msg.type === 'ping') {
          isAlive = true;
          sendJson({ type: 'pong' });
          return;
        }

        if (msg.type === 'init') {
          if (!getApiKey()) {
            sendJson({ type: 'error', message: 'GEMINI_API_KEY is not configured.' });
            return;
          }
          suppressModelTurnAudio = false;
          if (liveSession) {
            try {
              liveSession.close();
            } catch {
              // ignore
            }
            liveSession = null;
          }
          const tools = msg.isCustomerIntroMode ? CUSTOMER_INTRO_TOOLS : HERBA_TOOLS;
          liveSession = await getClients().liveAi.live.connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: msg.voiceName || 'Zephyr' },
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              tools: [{ functionDeclarations: tools }],
              systemInstruction:
                msg.systemInstruction ||
                'You are Herba, a calm, warm JARVIS-style wellness coaching assistant.',
            },
            callbacks: {
              onopen: () => {
                sendJson({ type: 'ready', model: 'gemini-4-live' });
              },
              onmessage: (liveMsg: LiveServerMessage) => {
                const sc = liveMsg.serverContent;
                if (sc?.interrupted) {
                  // Genuine barge-in confirmed by Gemini Live backend
                  suppressModelTurnAudio = false;
                  sendJson({ type: 'interrupted' });
                }
                if (sc?.inputTranscription?.text) {
                  // Gemini recognized new user speech -> resume forwarding next model response
                  suppressModelTurnAudio = false;
                  sendJson({ type: 'input_transcript', text: sc.inputTranscription.text });
                }
                if (!suppressModelTurnAudio) {
                  if (sc?.outputTranscription?.text) {
                    sendJson({ type: 'output_transcript', text: sc.outputTranscription.text });
                  }
                  for (const part of sc?.modelTurn?.parts ?? []) {
                    if (part.inlineData?.data) {
                      sendJson({ type: 'audio', data: part.inlineData.data });
                    }
                  }
                }
                if (sc?.turnComplete) {
                  suppressModelTurnAudio = false;
                  sendJson({ type: 'turn_complete' });
                }
                if (liveMsg.toolCall?.functionCalls?.length) {
                  suppressModelTurnAudio = false;
                  sendJson({ type: 'tool_call', functionCalls: liveMsg.toolCall.functionCalls });
                }
              },
              onerror: (e: unknown) => {
                const errMsg = e instanceof Error ? e.message : String(e);
                sendJson({ type: 'error', message: errMsg });
              },
              onclose: () => {
                liveSession = null;
                sendJson({ type: 'closed' });
              },
            },
          });
          return;
        }

        if (msg.type === 'audio' && liveSession && msg.audio) {
          try {
            liveSession.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } catch {
            liveSession = null;
            sendJson({ type: 'closed' });
          }
          return;
        }

        if (msg.type === 'text' && liveSession && msg.text) {
          suppressModelTurnAudio = false;
          try {
            liveSession.sendRealtimeInput({ text: msg.text });
          } catch {
            liveSession = null;
            sendJson({ type: 'closed' });
          }
          return;
        }

        if (msg.type === 'interrupt') {
          // Immediately suppress any remaining audio/transcript chunks of the current model turn
          suppressModelTurnAudio = true;
          return;
        }

        if (msg.type === 'tool_response' && liveSession && msg.functionResponses) {
          try {
            liveSession.sendToolResponse({
              functionResponses: msg.functionResponses,
            });
          } catch {
            liveSession = null;
            sendJson({ type: 'closed' });
          }
          return;
        }

        if (msg.type === 'close' && liveSession) {
          try {
            liveSession.close();
          } catch {
            // ignore
          }
          liveSession = null;
        }
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        sendJson({ type: 'error', message: errMsg });
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      clearInterval(heartbeatTimer);
      try {
        liveSession?.close();
      } catch {
        // ignore close errors
      }
      liveSession = null;
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`HerbaRAJ server running at http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start HerbaRAJ server:', err);
  process.exit(1);
});
