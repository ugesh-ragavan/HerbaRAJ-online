export type NavPage =
  | 'home'
  | 'customers'
  | 'reports'
  | 'followups'
  | 'products'
  | 'settings';

export type CustomerSubTab = 'directory' | 'metrics' | 'insights';

export type HerbaState =
  | 'idle'
  | 'listening'
  | 'muted'
  | 'thinking'
  | 'working'
  | 'speaking'
  | 'waiting_confirmation'
  | 'completed'
  | 'error';

export type AvatarStyle = 'minimal_boy' | 'handsome_boy' | 'cute_robot' | 'holo_blob';

export type AvatarEmotion =
  | 'neutral'
  | 'happy'
  | 'smile'
  | 'cheer'
  | 'fireworks'
  | 'thumbs_up'
  | 'dance'
  | 'laugh'
  | 'sarcastic'
  | 'caring'
  | 'excited'
  | 'thinking'
  | 'sleepy';

export type CustomerStatus =
  | 'new'
  | 'active'
  | 'follow-up-due'
  | 'needs-support'
  | 'paused'
  | 'completed-goal'
  | 'archived';

export type ConsentStatus = 'granted' | 'pending' | 'declined';

export interface CoachProfile {
  name: string;
  email: string;
  phone: string;
  businessName: string;
  preferredLanguage: string;
  preferredUnits: 'metric' | 'imperial';
  profileCompleted?: boolean;
}

export interface HerbaMemory {
  coachingStyleNotes: string;
  rememberedFacts: string[];
  lastSessionSummary: string;
  lastActiveCustomerId?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  age?: number | null;
  dob?: string;
  gender: string;
  height_cm?: number | null;
  goal: string;
  secondary_goals?: string;
  program_start_date: string;
  starting_weight_kg?: number | null;
  current_weight_kg?: number | null;
  latest_feeling: string;
  customer_words?: string;
  intake_source: 'coach' | 'customer_intro';
  status: CustomerStatus;
  consent_status: ConsentStatus;
  consent_date?: string;
  consent_note?: string;
  notes: string;
  created_at: string;
  updated_at: string;
  next_follow_up_at: string;
}

export type CustomerPhotoType = 'profile' | 'before' | 'after';

export interface CustomerPhoto {
  id: string;
  customer_id: string;
  photo_type: CustomerPhotoType;
  captured_date: string;
  caption?: string;
  image_data: string;
  created_at: string;
}

export interface BodyCompositionReading {
  id: string;
  customer_id: string;
  measured_at: string;
  source_type: 'manual' | 'imported' | 'device' | 'screenshot';
  body_weight_kg?: number | null;
  bmi?: number | null;
  body_fat_percent?: number | null;
  muscle_rate_percent?: number | null;
  body_water_percent?: number | null;
  bone_mass_kg?: number | null;
  bmr_kcal?: number | null;
  metabolic_age?: number | null;
  visceral_fat?: number | null;
  subcutaneous_fat_percent?: number | null;
  protein_mass_kg?: number | null;
  muscle_mass_kg?: number | null;
  weight_without_fat_kg?: number | null;
  skeletal_muscle_mass_kg?: number | null;
  obesity_level?: string | null;
  obesity_grade?: string | null;
  source_notes?: string;
  created_at: string;
}

export interface FollowUp {
  id: string;
  customer_id: string;
  due_at: string;
  completed_at?: string;
  summary: string;
  status: 'pending' | 'completed';
}

export interface CatalogProduct {
  id: string;
  name: string;
  category: string;
  market?: 'US' | 'India' | 'Global';
  sku_variants?: string;
  short_description: string;
  detailed_description: string;
  nutrition_highlights?: string;
  ingredients?: string;
  preparation?: string;
  usage_guidance?: string;
  allergen_information?: string;
  storage_information?: string;
  source_reference?: string;
  source_url?: string;
  page_number?: number | null;
  isCustom?: boolean;
}

export interface KnowledgeTopic {
  id: string;
  title: string;
  category: string;
  summary: string;
  coach_guidance: string;
  customer_explanation: string;
  key_figures?: string[];
  source_reference: string;
  source_url: string;
  page_number?: number | null;
  tags: string[];
}

export interface ReferenceDocument {
  id: string;
  title: string;
  subtitle: string;
  documentCode: string;
  pages: number;
  url: string;
  highlights: string[];
}

export interface SavedReport {
  id: string;
  customer_id: string;
  customer_name: string;
  report_type: 'summary' | 'certificate';
  title: string;
  created_at: string;
  html: string;
  coach_note?: string;
}

export interface TranscriptEntry {
  id: string;
  role: 'herba' | 'user' | 'system';
  text: string;
  timestamp: string;
  toolsUsed?: string[];
  imagePreview?: string;
}

export interface PendingConfirmation {
  id: string;
  actionType: 'delete_customer';
  customerId: string;
  customerName: string;
  message: string;
}

export interface HandoffDraft {
  active: boolean;
  consent_status: ConsentStatus;
  name: string;
  email: string;
  phone: string;
  age?: number | null;
  gender: string;
  height_cm?: number | null;
  starting_weight_kg?: number | null;
  current_weight_kg?: number | null;
  goal: string;
  latest_feeling: string;
  program_start_date: string;
  notes: string;
  urgentTriggered?: boolean;
}

export interface EngineSettings {
  engineMode: 'gemini_live';
  voiceName: string;
  speechLanguage?: 'auto' | 'ta-IN' | 'en-IN' | 'en-US' | 'tanglish';
  avatarStyle: AvatarStyle;
  speakResponses: boolean;
  defaultCountryCode?: string;
}

export interface UsageTelemetry {
  totalRequests: number;
  succeededRequests: number;
  errorCount: number;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  lastModel: string;
  lastStatus: string;
}

export interface LectureSegment {
  index: number;
  heading: string;
  spoken_script: string;
  takeaway: string;
}

export interface ActiveLecture {
  id: string;
  topic: string;
  title: string;
  category: string;
  estimatedMinutes: number;
  disclaimer?: string | null;
  segments: LectureSegment[];
  currentIndex: number;
  status: 'loading' | 'playing' | 'paused' | 'completed';
  tokensUsed?: number;
}

export interface SpotlightMetricCell {
  label: string;
  value: string;
  delta?: string;
  updated?: boolean;
}

export interface SpotlightFollowUpRow {
  id: string;
  customerId: string;
  customerName: string;
  dueAt: string;
  summary: string;
  urgency: 'overdue' | 'today' | 'upcoming';
}

export type VoiceSpotlightPayload =
  | {
      id: string;
      kind: 'metrics';
      customerId: string;
      customerName: string;
      subtitle: string;
      statusLabel: string;
      measuredAt?: string | null;
      idealProgressPercent?: number | null;
      idealProgressDetail?: string | null;
      metrics: SpotlightMetricCell[];
      pinned?: boolean;
    }
  | {
      id: string;
      kind: 'customer_updated';
      customerId: string;
      customerName: string;
      actionLabel: string;
      subtitle: string;
      fields: Array<{ label: string; value: string }>;
      pinned?: boolean;
    }
  | {
      id: string;
      kind: 'followups';
      title: string;
      subtitle: string;
      items: SpotlightFollowUpRow[];
      pinned?: boolean;
    }
  | {
      id: string;
      kind: 'action_notice';
      title: string;
      subtitle: string;
      details: string[];
      pinned?: boolean;
    };

export interface HerbaDatabase {
  coach: CoachProfile;
  customers: Customer[];
  readings: BodyCompositionReading[];
  followUps: FollowUp[];
  customProducts: CatalogProduct[];
  savedReports: SavedReport[];
  customerPhotos: CustomerPhoto[];
  settings: EngineSettings;
  telemetry: UsageTelemetry;
}
