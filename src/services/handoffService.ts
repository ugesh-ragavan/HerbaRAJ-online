import type { HandoffDraft } from '../types';

const URGENT_SYMPTOM_PATTERNS = [
  'chest pain',
  'shortness of breath',
  'trouble breathing',
  "can't breathe",
  'cannot breathe',
  'breathing difficulty',
  'fainting',
  'fainted',
  'passed out',
  'severe allergic reaction',
  'anaphylaxis',
  'swelling throat',
  'dizzy and faint',
  'severe pain',
];

const GOAL_CATEGORIES: Array<[string, string[]]> = [
  ['Weight loss', ['lose weight', 'weight loss', 'fat loss', 'slim', 'drop weight', 'shed']],
  ['Weight gain', ['gain weight', 'weight gain', 'put on weight', 'bulk']],
  ['Healthy body or general wellness', ['healthy', 'general wellness', 'wellness', 'fit', 'healthier']],
  ['Better energy', ['energy', 'energetic', 'less tired', 'fatigue', 'stamina']],
  ['Improved eating routine', ['eating', 'diet', 'nutrition', 'meals', 'breakfast', 'snack', 'food']],
  ['Improved hydration', ['water', 'hydration', 'hydrate', 'drink more']],
  ['More movement or fitness', ['exercise', 'workout', 'movement', 'walk', 'gym', 'fitness', 'active']],
  ['Body-composition improvement', ['body comp', 'body fat', 'inches', 'tone', 'lean']],
  ['Muscle support', ['muscle', 'strength', 'stronger', 'protein']],
  ['Consistency and habit building', ['consistent', 'consistency', 'habit', 'routine', 'discipline']],
];

export function detectUrgentSymptoms(text: string): boolean {
  const low = (text || '').toLowerCase();
  return URGENT_SYMPTOM_PATTERNS.some((pat) => low.includes(pat));
}

export function createEmptyHandoffDraft(initialName = ''): HandoffDraft {
  return {
    active: true,
    consent_status: 'pending',
    name: initialName,
    email: '',
    phone: '',
    age: null,
    gender: '',
    height_cm: null,
    starting_weight_kg: null,
    current_weight_kg: null,
    goal: '',
    latest_feeling: '',
    program_start_date: new Date().toISOString().slice(0, 10),
    notes: '',
    urgentTriggered: false,
  };
}

export function mergeExtractedIntake(draft: HandoffDraft, text: string): HandoffDraft {
  const raw = (text || '').trim();
  const low = raw.toLowerCase();
  const next = { ...draft };

  if (detectUrgentSymptoms(raw)) {
    next.urgentTriggered = true;
    return next;
  }

  // Consent signals
  if (/\b(yes|yeah|yep|sure|okay|ok|of course|go ahead|fine by me|record it|please do|consent)\b/i.test(low)) {
    if (next.consent_status === 'pending') next.consent_status = 'granted';
  } else if (/\b(no|nope|don't save|do not save|don't record|do not record|rather not|decline|not okay)\b/i.test(low)) {
    next.consent_status = 'declined';
  }

  // Name
  const nameMatch = raw.match(/(?:my name is|i am|i'm|this is|call me)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
  if (nameMatch) {
    const cand = nameMatch[1].trim();
    if (!['feeling', 'trying', 'starting', 'currently', 'here', 'ready', 'fine', 'good'].includes(cand.toLowerCase())) {
      next.name = cand;
    }
  }

  // Email
  const emailMatch = raw.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  if (emailMatch) next.email = emailMatch[0];

  // Phone
  const phoneMatch = raw.match(/\b(?:\+?\d[\d\s-]{8,14}\d)\b/);
  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 14) next.phone = phoneMatch[0].trim();
  }

  // Age
  const ageMatch = low.match(/\b(?:i am|i'm|age(?:\s+is)?)\s*(\d{2})\b|\b(\d{2})\s*(?:years old|yrs old|yo)\b/);
  if (ageMatch) {
    const parsed = Number(ageMatch[1] || ageMatch[2]);
    if (parsed >= 13 && parsed <= 105) next.age = parsed;
  }

  // Height
  const heightMatch = low.match(/\b(1[3-9]\d|2[0-2]\d)\s*cm\b/);
  if (heightMatch) {
    next.height_cm = Number(heightMatch[1]);
  }

  // Gender
  if (/\b(female|woman|girl|she\/her)\b/.test(low)) next.gender = 'Female';
  else if (/\b(male|man|boy|he\/him)\b/.test(low)) next.gender = 'Male';

  // Weight
  const weightMatch = low.match(/\b(\d{2,3}(?:\.\d+)?)\s*(?:kg|kilo|kilos|kilograms)\b/);
  if (weightMatch) {
    const w = Number(weightMatch[1]);
    if (w >= 30 && w <= 250) {
      if (!next.starting_weight_kg) next.starting_weight_kg = w;
      next.current_weight_kg = w;
    }
  }

  // Goal
  const matchedGoals: string[] = [];
  for (const [cat, kws] of GOAL_CATEGORIES) {
    if (kws.some((kw) => low.includes(kw))) {
      matchedGoals.push(cat);
    }
  }
  if (matchedGoals.length > 0) {
    next.goal = matchedGoals.join(', ');
  }

  // Feeling
  if (/\b(energetic|great|tired|exhausted|motivated|stressed|good|fine|hopeful|excited|struggling)\b/.test(low)) {
    next.latest_feeling = raw.slice(0, 120);
  }

  return next;
}
