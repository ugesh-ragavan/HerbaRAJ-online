export interface VoicePersona {
  /** Underlying Gemini Live / Neural TTS prebuilt voice ID */
  id: 'Zephyr' | 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Aoede' | 'Leda' | 'Orus';
  /** Friendly Tamil-touch display name shown across HerbaRAJ */
  displayName: string;
  gender: 'female' | 'male';
  tone: string;
}

export const VOICE_PERSONAS: VoicePersona[] = [
  // Female Voices
  { id: 'Zephyr', displayName: 'Selvi', gender: 'female', tone: 'Warm & Calm' },
  { id: 'Kore', displayName: 'Suba', gender: 'female', tone: 'Clear & Friendly' },
  { id: 'Aoede', displayName: 'Sree', gender: 'female', tone: 'Gentle & Expressive' },
  { id: 'Leda', displayName: 'Kavya', gender: 'female', tone: 'Smooth & Supportive' },

  // Male Voices
  { id: 'Puck', displayName: 'Arun', gender: 'male', tone: 'Upbeat & Energetic' },
  { id: 'Charon', displayName: 'Akhil', gender: 'male', tone: 'Deep & Steady' },
  { id: 'Fenrir', displayName: 'Bala', gender: 'male', tone: 'Crisp & Focused' },
  { id: 'Orus', displayName: 'Karthik', gender: 'male', tone: 'Confident & Grounded' },
];

export const FEMALE_VOICE_PERSONAS = VOICE_PERSONAS.filter((v) => v.gender === 'female');
export const MALE_VOICE_PERSONAS = VOICE_PERSONAS.filter((v) => v.gender === 'male');

const BY_ID = new Map<string, VoicePersona>(
  VOICE_PERSONAS.map((v) => [v.id.toLowerCase(), v])
);
const BY_DISPLAY = new Map<string, VoicePersona>(
  VOICE_PERSONAS.map((v) => [v.displayName.toLowerCase(), v])
);

/** Map an underlying Gemini voice ID (or Tamil name) to its Tamil display name. */
export function getVoiceDisplayName(voiceIdOrName?: string | null): string {
  const key = String(voiceIdOrName || 'Zephyr').trim().toLowerCase();
  const found = BY_ID.get(key) || BY_DISPLAY.get(key);
  return found ? found.displayName : String(voiceIdOrName || 'Selvi');
}

/** Resolve either a Tamil display name (e.g. "Arun", "Selvi") or Gemini ID ("Puck", "Zephyr") to the canonical Gemini voice ID. */
export function resolveVoiceIdFromInput(raw?: string | null): VoicePersona['id'] | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z]/g, '');
  if (!cleaned) return null;
  const exact = BY_DISPLAY.get(cleaned) || BY_ID.get(cleaned);
  if (exact) return exact.id;
  for (const v of VOICE_PERSONAS) {
    if (
      cleaned.includes(v.displayName.toLowerCase()) ||
      cleaned.includes(v.id.toLowerCase())
    ) {
      return v.id;
    }
  }
  return null;
}
