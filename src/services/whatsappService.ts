import type { BodyCompositionReading, CoachProfile, Customer, FollowUp } from '../types';
import {
  ALL_METRIC_SPECS,
  compareReadings,
  type WellnessCalculationResult,
} from './progressService';
import { getLocalTodayIso } from '../utils/readingUtils';

export const COMMON_COUNTRY_CODES: Array<{ code: string; label: string }> = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'United States / Canada (+1)' },
  { code: '+44', label: 'United Kingdom (+44)' },
  { code: '+971', label: 'United Arab Emirates (+971)' },
  { code: '+65', label: 'Singapore (+65)' },
  { code: '+60', label: 'Malaysia (+60)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+94', label: 'Sri Lanka (+94)' },
];

export function normalizeCountryCode(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 4);
  return digits ? `+${digits}` : '+91';
}

export interface NormalizedWhatsAppPhone {
  /** E.164 digits without leading +, e.g. "919876543210" */
  digits: string;
  /** Human-readable display, e.g. "+91 9876543210" */
  display: string;
  isValid: boolean;
  error?: string;
}

/**
 * Normalizes a customer phone number into E.164 digits for wa.me links.
 * Respects explicit international prefixes (+ or 00), avoids double-prefixing
 * numbers that already begin with the default country code, and prepends
 * defaultCountryCode (default +91) for domestic numbers.
 */
export function normalizePhoneForWhatsApp(
  rawPhone: string,
  defaultCountryCode = '+91'
): NormalizedWhatsAppPhone {
  const trimmed = String(rawPhone || '').trim();
  if (!trimmed) {
    return {
      digits: '',
      display: '',
      isValid: false,
      error: 'Enter a customer WhatsApp number to launch chat.',
    };
  }

  const ccDigits = normalizeCountryCode(defaultCountryCode).slice(1);
  const hasPlus = trimmed.startsWith('+');
  const hasDoubleZero = /^00\d/.test(trimmed.replace(/[\s\-().]/g, ''));
  let digits = trimmed.replace(/\D/g, '');

  if (hasPlus) {
    // Explicit international code provided by coach/customer
    digits = digits.replace(/^0+/, '');
  } else if (hasDoubleZero) {
    digits = digits.slice(2).replace(/^0+/, '');
  } else {
    // Strip domestic trunk prefix (e.g. 09876543210 -> 9876543210)
    const withoutLeadingZeros = digits.replace(/^0+/, '');
    if (
      withoutLeadingZeros.startsWith(ccDigits) &&
      withoutLeadingZeros.length >= 10 + ccDigits.length
    ) {
      digits = withoutLeadingZeros;
    } else if (withoutLeadingZeros.length > 0 && withoutLeadingZeros.length <= 10) {
      digits = `${ccDigits}${withoutLeadingZeros}`;
    } else {
      digits = withoutLeadingZeros;
    }
  }

  if (digits.length < 7 || digits.length > 15) {
    return {
      digits,
      display: digits ? `+${digits}` : '',
      isValid: false,
      error: 'Enter a valid phone number (7–15 digits including country code).',
    };
  }

  const display = digits.startsWith(ccDigits)
    ? `+${ccDigits} ${digits.slice(ccDigits.length)}`
    : `+${digits}`;

  return {
    digits,
    display,
    isValid: true,
  };
}

export function buildWhatsAppHref(phoneDigits: string, message: string): string {
  const cleanDigits = phoneDigits.replace(/\D/g, '');
  let safeMessage = String(message || '').trim();
  const base = cleanDigits ? `https://wa.me/${cleanDigits}` : 'https://wa.me/';
  if (!safeMessage) return base;

  // Keep WhatsApp URL safely within browser/WhatsApp Web limits (~3500 encoded chars)
  let encoded = encodeURIComponent(safeMessage);
  while (encoded.length > 3500 && safeMessage.length > 120) {
    safeMessage = `${safeMessage.slice(0, Math.floor(safeMessage.length * 0.85)).trimEnd()}\n...`;
    encoded = encodeURIComponent(safeMessage);
  }
  return `${base}?text=${encoded}`;
}

export function buildWhatsAppReportMessage(params: {
  coach: CoachProfile;
  customer: Customer;
  latest: BodyCompositionReading | null;
  previous: BodyCompositionReading | null;
  wellness?: WellnessCalculationResult | null;
  coachNote?: string;
  reportType: 'summary' | 'certificate';
  language?: string;
}): string {
  const {
    coach,
    customer,
    latest,
    previous,
    wellness,
    coachNote = '',
    reportType,
    language = 'auto',
  } = params;

  const isTamil = language === 'ta-IN';
  const { deltas, summaryLines } = compareReadings(latest, previous);
  const dateStr =
    latest?.measured_at?.slice(0, 10) ||
    customer.updated_at?.slice(0, 10) ||
    getLocalTodayIso();
  const studio = coach.businessName || 'HerbaRAJ Wellness Studio';
  const weightVal = latest?.body_weight_kg ?? customer.current_weight_kg ?? null;
  const weightDelta = deltas.body_weight_kg;
  const weightDeltaStr =
    typeof weightDelta === 'number' && weightDelta !== 0
      ? ` (${weightDelta > 0 ? '+' : ''}${weightDelta} kg)`
      : '';
  const bmrVal = latest?.bmr_kcal ?? wellness?.metrics.bmr_kcal ?? null;

  const lines: string[] = [];

  if (reportType === 'certificate') {
    if (isTamil) {
      lines.push(`*${studio} — சிறந்த முன்னேற்ற பாராட்டு*`);
      lines.push(`வணக்கம் *${customer.name}*,`);
      lines.push('');
      lines.push(
        `உங்கள் *${customer.goal || 'ஆரோக்கிய வாழ்க்கை முறை'}* இலக்கில் நீங்கள் காட்டும் தொடர்ச்சியான முயற்சிக்கு மனமார்ந்த வாழ்த்துக்கள்! (${dateStr})`
      );
      if (summaryLines.length > 0) {
        lines.push('');
        lines.push('*முக்கிய முன்னேற்றம்:*');
        summaryLines.slice(0, 4).forEach((l) => lines.push(`• ${l}`));
      }
    } else {
      lines.push(`*${studio} — Best Progress Recognition*`);
      lines.push(`Hi *${customer.name}*,`);
      lines.push('');
      lines.push(
        `Congratulations on your consistency toward *${customer.goal || 'your daily wellness goals'}* (${dateStr})!`
      );
      if (summaryLines.length > 0) {
        lines.push('');
        lines.push('*Progress Highlights:*');
        summaryLines.slice(0, 4).forEach((l) => lines.push(`• ${l}`));
      }
    }
  } else {
    if (isTamil) {
      lines.push(`*${studio} — ஆரோக்கிய அறிக்கை (${dateStr})*`);
      lines.push(`வணக்கம் *${customer.name}*,`);
      lines.push('');
      lines.push('உங்கள் சமீபத்திய உடல் அளவீடு விவரம்:');
      lines.push('');
      lines.push('*முக்கிய அளவுகள்:*');
      if (weightVal != null) lines.push(`• எடை (Weight): *${weightVal} kg*${weightDeltaStr}`);
      if (bmrVal != null) lines.push(`• BMR: *${Math.round(bmrVal)} kcal*`);
      if (latest?.bmi != null || wellness?.metrics.bmi != null) {
        lines.push(`• BMI: *${(latest?.bmi ?? wellness?.metrics.bmi)?.toFixed(1)}*`);
      }
      if (latest?.body_fat_percent != null) {
        lines.push(`• Body Fat: *${latest.body_fat_percent}%*`);
      }
      if (latest?.visceral_fat != null) {
        lines.push(`• Visceral Fat: *${latest.visceral_fat}*`);
      }
      if (latest?.muscle_rate_percent != null) {
        lines.push(`• Muscle Rate: *${latest.muscle_rate_percent}%*`);
      }
    } else {
      lines.push(`*${studio} — Wellness Report (${dateStr})*`);
      lines.push(`Hi *${customer.name}*,`);
      lines.push('');
      lines.push('Here is your latest body-composition & wellness snapshot:');
      lines.push('');
      lines.push('*Key Metrics:*');
      if (weightVal != null) lines.push(`• Weight: *${weightVal} kg*${weightDeltaStr}`);
      if (bmrVal != null) lines.push(`• BMR: *${Math.round(bmrVal)} kcal*`);

      const secondarySpecs = ALL_METRIC_SPECS.filter(
        (s) =>
          s.field !== 'body_weight_kg' &&
          s.field !== 'bmr_kcal' &&
          latest &&
          latest[s.field] != null &&
          latest[s.field] !== ''
      ).slice(0, 6);

      if (secondarySpecs.length > 0) {
        secondarySpecs.forEach((spec) => {
          const val = latest![spec.field];
          const d = deltas[spec.field];
          const dStr =
            typeof d === 'number' && d !== 0
              ? ` (${d > 0 ? '+' : ''}${d}${spec.unit ? ` ${spec.unit}` : ''})`
              : '';
          lines.push(`• ${spec.label}: *${val}${spec.unit ? ` ${spec.unit}` : ''}*${dStr}`);
        });
      } else if (wellness?.metrics.bmi != null) {
        lines.push(`• BMI (est.): *${wellness.metrics.bmi.toFixed(1)}*`);
      }

      if (summaryLines.length > 0) {
        lines.push('');
        lines.push('*Progress Summary:*');
        summaryLines.slice(0, 3).forEach((l) => lines.push(`• ${l}`));
      }

      if (wellness?.metrics.target_calories_kcal) {
        lines.push('');
        const wm = wellness.metrics;
        const macroPart = wm.macros
          ? ` | Protein ${wm.macros.protein_g}g · Carbs ${wm.macros.carbs_g}g · Fat ${wm.macros.fat_g}g`
          : '';
        lines.push(`*Daily Guide:* ~${wm.target_calories_kcal} kcal/day${macroPart}`);
      }
    }
  }

  if (coachNote.trim()) {
    lines.push('');
    lines.push(isTamil ? `*கோச் குறிப்பு:* ${coachNote.trim()}` : `*Coach Note:* ${coachNote.trim()}`);
  }

  lines.push('');
  lines.push(isTamil ? `அன்புடன்,\n*${coach.name}* — ${studio}` : `Warm regards,\n*${coach.name}* — ${studio}`);
  lines.push('');
  lines.push(
    isTamil
      ? '_குறிப்பு: இது பொதுவான ஆரோக்கிய வழிகாட்டல் மட்டுமே; மருத்துவ ஆலோசனை அல்ல._'
      : '_Note: General wellness coaching summary only; not medical advice._'
  );

  return lines.join('\n');
}

export function buildWhatsAppFollowUpMessage(params: {
  coach: CoachProfile;
  customer: Customer;
  followUp?: FollowUp | null;
  customNote?: string;
  language?: string;
}): string {
  const { coach, customer, followUp, customNote = '', language = 'auto' } = params;
  const isTamil = language === 'ta-IN';
  const studio = coach.businessName || 'HerbaRAJ Wellness Studio';
  const dueText = followUp?.due_at?.slice(0, 10) || customer.next_follow_up_at?.slice(0, 10) || '';
  const summary = followUp?.summary?.trim() || '';

  if (isTamil) {
    const lines = [
      `வணக்கம் *${customer.name}*,`,
      '',
      dueText
        ? `உங்கள் *${dueText}* ஆரோக்கிய செக்-இன் நினைவூட்டல்${summary ? ` — ${summary}` : ''}.`
        : `உங்கள் அடுத்த ஆரோக்கிய செக்-இன் நினைவூட்டல்${summary ? ` — ${summary}` : ''}.`,
    ];
    if (customNote.trim()) {
      lines.push('', customNote.trim());
    } else {
      lines.push(
        '',
        'உங்கள் இன்றைய எடை, உணவு பழக்கம் மற்றும் ஆற்றல் எப்படி உள்ளது என்பதை பகிரவும். உங்களுக்கு வசதியான நேரத்தைச் சொல்லுங்கள்!'
      );
    }
    lines.push('', `அன்புடன்,\n*${coach.name}* — ${studio}`);
    return lines.join('\n');
  }

  const lines = [
    `Hi *${customer.name}*,`,
    '',
    dueText
      ? `Friendly reminder for your wellness check-in on *${dueText}*${summary ? ` — ${summary}` : ''}.`
      : `Checking in on your *${customer.goal || 'wellness'}* journey${summary ? ` — ${summary}` : ''}!`,
  ];
  if (customNote.trim()) {
    lines.push('', customNote.trim());
  } else {
    lines.push(
      '',
      'How are your energy, hydration, and routine feeling this week? Reply with your latest weight or a good time to connect.'
    );
  }
  lines.push('', `Warm regards,\n*${coach.name}* — ${studio}`);
  return lines.join('\n');
}

export function buildWhatsAppCustomMessage(params: {
  coach: CoachProfile;
  customer: Customer;
  customMessage: string;
  language?: string;
}): string {
  const { coach, customer, customMessage, language = 'auto' } = params;
  const isTamil = language === 'ta-IN';
  const studio = coach.businessName || 'HerbaRAJ Wellness Studio';
  const body = customMessage.trim();
  const hasGreeting = /^(hi|hello|hey|dear|vanakkam|வணக்கம்)\b/i.test(body);

  const lines: string[] = [];
  if (!hasGreeting) {
    lines.push(isTamil ? `வணக்கம் *${customer.name}*,` : `Hi *${customer.name}*,`, '');
  }
  lines.push(
    body ||
      (isTamil
        ? 'உங்கள் ஆரோக்கிய பயணம் எப்படி செல்கிறது என்பதை அறிய தொடர்பு கொள்கிறேன்!'
        : `Hope you're having a great week! Checking in on your ${customer.goal || 'wellness'} goals.`)
  );
  lines.push('', isTamil ? `அன்புடன்,\n*${coach.name}* — ${studio}` : `Warm regards,\n*${coach.name}* — ${studio}`);
  return lines.join('\n');
}
