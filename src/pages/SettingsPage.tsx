import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Upload,
  RefreshCw,
  Loader2,
  AlertCircle,
  Save,
  Volume2,
  Brain,
  Plus,
  Trash2,
  LogOut,
  Cloud,
  ArrowLeftRight,
  BookOpen,
  ChevronRight,
  Palette,
  Check,
} from 'lucide-react';
import type {
  AvatarStyle,
  CoachProfile,
  EngineSettings,
  HerbaDatabase,
  HerbaMemory,
  UsageTelemetry,
} from '../types';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { DocumentationSubPage } from '../components/DocumentationSubPage';
import {
  AccountAccessSettingsCard,
  AdminAccessManagerCard,
} from '../components/AdminAccessPanel';
import type { UserAccessRecord, UserRole } from '../services/activationService';
import { COMMON_COUNTRY_CODES, normalizeCountryCode } from '../services/whatsappService';
import {
  detectSmartTvBrowser,
  getStoredDeviceMicId,
  getStoredDeviceMicMode,
  resolveUseTvMicInput,
  setStoredDeviceMicId,
  setStoredDeviceMicMode,
  type DeviceMicMode,
} from '../services/voiceEngine';
import {
  UI_THEMES,
  getStoredUiTheme,
  setStoredUiTheme,
  type UiThemeId,
} from '../services/themeService';
import {
  FEMALE_VOICE_PERSONAS,
  MALE_VOICE_PERSONAS,
  getVoiceDisplayName,
} from '../services/voicePersonas';

interface SettingsPageProps {
  coach: CoachProfile;
  settings: EngineSettings;
  telemetry: UsageTelemetry;
  fullDb: HerbaDatabase;
  memory: HerbaMemory;
  coachEmail?: string;
  userAccess: UserAccessRecord | null;
  isAdminUser: boolean;
  currentUserUid: string;
  focusAdminUsersNonce?: number;
  siteLive: boolean;
  site404Message: string;
  siteToggleBusy?: boolean;
  onSetSiteLive: (nextLive: boolean) => Promise<void>;
  onSaveSite404Message: (message: string) => Promise<void>;
  onApplyActivationKey: (keyCode: string) => Promise<{ role: UserRole; code: string }>;
  onUpdateCoach: (coach: CoachProfile) => void;
  onUpdateSettings: (settings: EngineSettings) => void;
  onUpdateMemory: (memory: HerbaMemory) => void;
  onClearChatHistory: () => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
  onPreviewVoice: (voiceName: string, language: 'en-IN' | 'ta-IN' | 'tanglish') => Promise<void>;
  onDeviceMicConfigChange?: () => void;
  onRestoreBackup: (db: HerbaDatabase) => void;
  onResetToSampleData: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  coach,
  settings,
  telemetry,
  fullDb,
  memory,
  coachEmail,
  userAccess,
  isAdminUser,
  currentUserUid,
  focusAdminUsersNonce = 0,
  siteLive,
  site404Message,
  siteToggleBusy = false,
  onSetSiteLive,
  onSaveSite404Message,
  onApplyActivationKey,
  onUpdateCoach,
  onUpdateSettings,
  onUpdateMemory,
  onClearChatHistory,
  onSwitchAccount,
  onSignOut,
  onPreviewVoice,
  onDeviceMicConfigChange,
  onRestoreBackup,
  onResetToSampleData,
}) => {
  const [coachForm, setCoachForm] = useState<CoachProfile>(coach);
  const [engineForm, setEngineForm] = useState<EngineSettings>(settings);
  const [styleNotes, setStyleNotes] = useState(memory.coachingStyleNotes || '');
  const [newFact, setNewFact] = useState('');
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [testing, setTesting] = useState(false);
  const [previewingLang, setPreviewingLang] = useState<'en-IN' | 'ta-IN' | 'tanglish' | null>(null);
  const [healthResult, setHealthResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [restoreError, setRestoreError] = useState('');
  const [showDocs, setShowDocs] = useState(false);
  const [deviceMicMode, setDeviceMicMode] = useState<DeviceMicMode>(() => getStoredDeviceMicMode());
  const [deviceMicId, setDeviceMicId] = useState<string>(() => getStoredDeviceMicId());
  const [activeTheme, setActiveTheme] = useState<UiThemeId>(() => getStoredUiTheme());
  const [audioInputs, setAudioInputs] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [loadingMics, setLoadingMics] = useState(false);
  const isTvDetected = detectSmartTvBrowser();
  const effectiveTvMic = resolveUseTvMicInput(deviceMicMode);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const loadAudioInputDevices = async (requestPermissionIfUnlabeled = false) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    setLoadingMics(true);
    try {
      let devices = await navigator.mediaDevices.enumerateDevices();
      let mics = devices.filter((d) => d.kind === 'audioinput');
      if (
        requestPermissionIfUnlabeled &&
        mics.length > 0 &&
        mics.every((m) => !m.label) &&
        navigator.mediaDevices.getUserMedia
      ) {
        try {
          const tempStream = await navigator.mediaDevices.getUserMedia({
            audio: effectiveTvMic
              ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
              : true,
          });
          tempStream.getTracks().forEach((t) => t.stop());
          devices = await navigator.mediaDevices.enumerateDevices();
          mics = devices.filter((d) => d.kind === 'audioinput');
        } catch {
          // permission declined or busy — keep unlabeled list
        }
      }
      setAudioInputs(
        mics
          .filter((m) => Boolean(m.deviceId))
          .map((m, idx) => ({
            deviceId: m.deviceId,
            label: m.label || `Microphone ${idx + 1}`,
          }))
      );
    } catch {
      // ignore enumeration errors on restricted browsers
    } finally {
      setLoadingMics(false);
    }
  };

  useEffect(() => {
    void loadAudioInputDevices(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setEngineForm(settings);
  }, [settings]);

  useEffect(() => {
    setCoachForm(coach);
  }, [coach]);

  useEffect(() => {
    setStyleNotes(memory.coachingStyleNotes || '');
  }, [memory.coachingStyleNotes]);

  const showNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const updateEngineImmediate = (patch: Partial<EngineSettings>, notice?: string) => {
    const next: EngineSettings = { ...engineForm, ...patch };
    setEngineForm(next);
    onUpdateSettings(next);
    if (notice) showNotice(notice);
  };

  const handlePreview = async (lang: 'en-IN' | 'ta-IN' | 'tanglish') => {
    setPreviewingLang(lang);
    try {
      await onPreviewVoice(engineForm.voiceName, lang);
    } finally {
      setPreviewingLang(null);
    }
  };

  const handleSaveCoach = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCoach(coachForm);
    showNotice('Coach profile saved.');
  };

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(engineForm);
    showNotice('Preferences saved & synced to cloud.');
  };

  const handleSaveMemoryStyle = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateMemory({
      ...memory,
      coachingStyleNotes: styleNotes.trim(),
    });
    showNotice('Herba cloud memory saved.');
  };

  const handleAddMemoryFact = () => {
    const trimmed = newFact.trim();
    if (!trimmed) return;
    const nextFacts = [...(memory.rememberedFacts || []), trimmed].slice(-25);
    onUpdateMemory({
      ...memory,
      rememberedFacts: nextFacts,
    });
    setNewFact('');
    showNotice('Fact added to Herba memory.');
  };

  const handleRemoveMemoryFact = (index: number) => {
    const nextFacts = (memory.rememberedFacts || []).filter((_, i) => i !== index);
    onUpdateMemory({
      ...memory,
      rememberedFacts: nextFacts,
    });
    showNotice('Fact removed from memory.');
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setHealthResult(null);
    try {
      const res = await fetch('/api/herba/health');
      const data = (await res.json()) as {
        ok?: boolean;
        model?: string;
        liveModel?: string;
        error?: string;
        message?: string;
      };
      if (data.ok) {
        setHealthResult({
          ok: true,
          message: `Connected cleanly via Server Proxy · Chat: ${data.model} · Live Voice: ${data.liveModel}`,
        });
      } else {
        setHealthResult({
          ok: false,
          message: data.error || data.message || 'Server Gemini key not configured in Secrets.',
        });
      }
    } catch (err) {
      setHealthResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Connection test failed.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(fullDb, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HerbaRAJ_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoreError('');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as HerbaDatabase;
        if (!parsed || !parsed.coach || !Array.isArray(parsed.customers)) {
          throw new Error('Invalid HerbaRAJ backup JSON file.');
        }
        const normalizedDb: HerbaDatabase = {
          ...parsed,
          settings: {
            engineMode: 'gemini_live',
            voiceName: parsed.settings?.voiceName || 'Zephyr',
            speechLanguage:
              parsed.settings?.speechLanguage && parsed.settings.speechLanguage !== 'auto'
                ? parsed.settings.speechLanguage
                : 'en-IN',
            avatarStyle: parsed.settings?.avatarStyle || 'minimal_boy',
            speakResponses: parsed.settings?.speakResponses ?? true,
          },
        };
        onRestoreBackup(normalizedDb);
        setCoachForm(normalizedDb.coach);
        setEngineForm(normalizedDb.settings);
        showNotice('Workspace restored from JSON backup.');
      } catch (err) {
        setRestoreError(err instanceof Error ? err.message : 'Could not parse backup file.');
      }
    };
    reader.readAsText(file);
  };

  const inputClass =
    'w-full rounded-xl border border-soft-border bg-white px-3.5 py-2 text-sm text-deep-forest focus:outline-none focus:border-rich-moss';

  if (showDocs) {
    return <DocumentationSubPage onBack={() => setShowDocs(false)} />;
  }

  return (
    <div className="h-full flex flex-col bg-inner-page text-deep-forest rounded-[18px] p-5 sm:p-6 overflow-y-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-deep-forest">
            Engine, Usage & Settings
          </h1>
          <p className="text-xs text-muted-text mt-0.5">
            Configure your coach profile, Gemini Live voice & Tamil language settings, avatar style, and JSON backups.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rich-moss">
              <CheckCircle2 className="w-4 h-4" />
              {savedNotice}
            </span>
          )}
          <PWAInstallButton variant="light" />
        </div>
      </div>

      {/* Account Activation & Access Role */}
      <AccountAccessSettingsCard
        userAccess={userAccess}
        isAdminUser={isAdminUser}
        onApplyActivationKey={onApplyActivationKey}
      />

      {/* Appearance & UI Theme */}
      <section className="rounded-2xl bg-white border border-soft-border p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-rich-moss" />
            <div>
              <h2 className="text-base font-bold text-deep-forest">Appearance &amp; UI Theme</h2>
              <p className="text-xs text-muted-text">
                Choose a color theme for your HerbaRAJ workspace. Changes apply instantly across all pages.
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-rich-moss">
            {UI_THEMES.find((t) => t.id === activeTheme)?.name || 'Herba Forest'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          {UI_THEMES.map((theme) => {
            const isSelected = activeTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setActiveTheme(theme.id);
                  setStoredUiTheme(theme.id);
                  showNotice(`UI theme switched to ${theme.name}.`);
                }}
                className={`group relative rounded-2xl border p-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rich-moss ${
                  isSelected
                    ? 'border-rich-moss bg-inner-page/75 ring-2 ring-rich-moss/35 shadow-sm'
                    : 'border-soft-border bg-inner-page/35 hover:bg-inner-page/80 hover:border-sage-pine'
                }`}
              >
                {isSelected && (
                  <span
                    className="absolute top-3.5 right-3.5 z-10 h-5 w-5 rounded-full bg-rich-moss text-light-text flex items-center justify-center shadow-sm"
                    aria-hidden="true"
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                )}

                <div className="rounded-xl overflow-hidden border border-black/8 bg-white shadow-2xs">
                  <div className="flex flex-col">
                    {theme.stripes.map((hex, idx) => (
                      <div
                        key={idx}
                        className="h-3.5 w-full"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="bg-white py-2.5 px-3 flex items-center justify-center">
                    <div
                      className="h-3.5 w-full max-w-[82px] rounded-full shadow-inner"
                      style={{ background: theme.gradientCss }}
                    />
                  </div>
                </div>

                <div className="pt-2.5 px-0.5">
                  <div className="text-[13px] font-extrabold text-deep-forest leading-tight truncate">
                    {theme.name}
                  </div>
                  <div className="text-[11px] text-muted-text leading-snug mt-0.5 truncate">
                    {theme.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Card 1: Conversation Engine & Voice */}
      <form onSubmit={handleSavePreferences} className="rounded-2xl bg-white border border-soft-border p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-deep-forest">Conversation Engine & Voice</h2>
          <span className="text-xs font-semibold text-rich-moss">
            Gemini Live (Real-time Cloud Audio + Tools)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">Active Engine</label>
            <div className="w-full rounded-xl border border-soft-border bg-inner-page/80 px-3.5 py-2 text-sm font-semibold text-deep-forest">
              Gemini Live (Real-time Cloud Audio + Tools)
            </div>
            <p className="text-[11px] text-muted-text mt-1 leading-snug">
              Default real-time native audio engine for natural Tamil & English voice conversations with instant barge-in interruption.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">
              Herba Reply Language
            </label>
            <select
              value={
                engineForm.speechLanguage && engineForm.speechLanguage !== 'auto'
                  ? engineForm.speechLanguage
                  : 'en-IN'
              }
              onChange={(e) =>
                updateEngineImmediate(
                  { speechLanguage: e.target.value as EngineSettings['speechLanguage'] },
                  'Reply language updated — Herba will now respond strictly in this language.'
                )
              }
              className={inputClass}
            >
              <option value="en-IN">English (India)</option>
              <option value="en-US">English (US)</option>
              <option value="ta-IN">Tamil (தமிழ் — Conversational Tamil Nadu Coach)</option>
              <option value="tanglish">Tanglish (Conversational Tamil + English)</option>
            </select>
            <p className="text-[11px] text-muted-text mt-1 leading-snug">
              Herba understands both Tamil and English when you speak or type, and always responds strictly in your selected language above.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">
              Voice Persona (Gemini Live & Neural TTS)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={engineForm.voiceName}
                onChange={(e) =>
                  updateEngineImmediate(
                    { voiceName: e.target.value },
                    `Voice changed to ${getVoiceDisplayName(e.target.value)}.`
                  )
                }
                className="flex-1 min-w-[160px] rounded-xl border border-soft-border bg-white px-3.5 py-2 text-sm text-deep-forest focus:outline-none focus:border-rich-moss"
              >
                <optgroup label="Female Voices">
                  {FEMALE_VOICE_PERSONAS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.displayName} ({v.tone})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Male Voices">
                  {MALE_VOICE_PERSONAS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.displayName} ({v.tone})
                    </option>
                  ))}
                </optgroup>
              </select>
              <button
                type="button"
                disabled={previewingLang !== null}
                onClick={() => void handlePreview('en-IN')}
                className="inline-flex items-center gap-1 rounded-xl border border-soft-border bg-inner-page px-2.5 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream disabled:opacity-50 cursor-pointer"
                title="Hear selected voice in English"
              >
                {previewingLang === 'en-IN' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                EN
              </button>
              <button
                type="button"
                disabled={previewingLang !== null}
                onClick={() => void handlePreview('ta-IN')}
                className="inline-flex items-center gap-1 rounded-xl border border-soft-border bg-inner-page px-2.5 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream disabled:opacity-50 cursor-pointer"
                title="Hear selected voice in Tamil"
              >
                {previewingLang === 'ta-IN' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                தமிழ்
              </button>
              <button
                type="button"
                disabled={previewingLang !== null}
                onClick={() => void handlePreview('tanglish')}
                className="inline-flex items-center gap-1 rounded-xl border border-soft-border bg-inner-page px-2.5 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream disabled:opacity-50 cursor-pointer"
                title="Hear selected voice in Tanglish"
              >
                {previewingLang === 'tanglish' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                Tanglish
              </button>
            </div>
            <p className="text-[11px] text-muted-text mt-1">
              Click <strong>Save Preferences</strong> to apply immediately on Home — active Live Voice sessions automatically switch to the new voice.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">Animated Avatar Style</label>
            <select
              value={engineForm.avatarStyle}
              onChange={(e) =>
                updateEngineImmediate(
                  { avatarStyle: e.target.value as AvatarStyle },
                  'Avatar style updated.'
                )
              }
              className={inputClass}
            >
              <option value="minimal_boy">Minimal Boy (Default — glasses, headphones, hoodie)</option>
              <option value="handsome_boy">Handsome Boy (fluffy hair, silver chain)</option>
              <option value="cute_robot">Cute Robot (floating dome & glowing cyan visor)</option>
              <option value="holo_blob">Holo Blob (liquid holographic audio waveform)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">
              WhatsApp Default Country Code
            </label>
            <div className="flex items-center gap-2">
              <select
                value={
                  COMMON_COUNTRY_CODES.some(
                    (c) => c.code === normalizeCountryCode(engineForm.defaultCountryCode)
                  )
                    ? normalizeCountryCode(engineForm.defaultCountryCode)
                    : 'custom'
                }
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    updateEngineImmediate(
                      { defaultCountryCode: e.target.value },
                      `Default WhatsApp country code set to ${e.target.value}.`
                    );
                  }
                }}
                className="flex-1 rounded-xl border border-soft-border bg-white px-3.5 py-2 text-sm text-deep-forest focus:outline-none focus:border-rich-moss"
              >
                {COMMON_COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
                <option value="custom">Custom country code...</option>
              </select>
              <input
                type="text"
                inputMode="tel"
                maxLength={6}
                value={engineForm.defaultCountryCode || '+91'}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^\d+]/g, '').slice(0, 6);
                  setEngineForm({ ...engineForm, defaultCountryCode: cleaned });
                }}
                onBlur={() => {
                  const normalized = normalizeCountryCode(engineForm.defaultCountryCode);
                  if (normalized !== engineForm.defaultCountryCode) {
                    updateEngineImmediate(
                      { defaultCountryCode: normalized },
                      `Default WhatsApp country code set to ${normalized}.`
                    );
                  } else {
                    updateEngineImmediate(
                      { defaultCountryCode: normalized },
                      `Default WhatsApp country code saved (${normalized}).`
                    );
                  }
                }}
                aria-label="Custom country code"
                placeholder="+91"
                className="w-20 rounded-xl border border-soft-border bg-white px-3 py-2 text-sm font-semibold text-deep-forest tabular-nums text-center focus:outline-none focus:border-rich-moss"
              />
            </div>
            <p className="text-[11px] text-muted-text mt-1 leading-snug">
              Applied automatically to 10-digit numbers when Herba drafts WhatsApp reminders or reports. Numbers with an explicit + prefix are kept as-is.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">
              Microphone Input Mode (This Device Only)
            </label>
            <select
              value={deviceMicMode}
              onChange={(e) => {
                const next = e.target.value as DeviceMicMode;
                setDeviceMicMode(next);
                setStoredDeviceMicMode(next);
                onDeviceMicConfigChange?.();
                showNotice(
                  resolveUseTvMicInput(next)
                    ? 'Standard MIC Input enabled for this TV browser (phone-call mode disabled).'
                    : 'Standard Call-Mode AEC active for this device.'
                );
              }}
              className={inputClass}
            >
              <option value="auto">
                Auto ({isTvDetected ? 'TV Detected → Standard MIC' : 'Phone/PC → Call-Mode AEC'})
              </option>
              <option value="tv_mic">Standard MIC Input (TV Mode — Disables Phone Call Mode)</option>
              <option value="standard">Call-Mode AEC (Phone / Laptop Default)</option>
            </select>
            <p className="text-[11px] text-muted-text mt-1 leading-snug">
              {effectiveTvMic
                ? 'Active: Standard MIC input (avoids Android phone-call mode so TV, USB & Bluetooth mics work cleanly).'
                : 'Active: Full-duplex Call-Mode AEC for phones & laptops. Switch to TV Mode if this Smart TV browser hides its TV user-agent.'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">
              Microphone Device (This Device Only)
            </label>
            <div className="flex items-center gap-2">
              <select
                value={deviceMicId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setDeviceMicId(nextId);
                  setStoredDeviceMicId(nextId);
                  onDeviceMicConfigChange?.();
                  showNotice('Microphone device updated for this browser.');
                }}
                className="flex-1 min-w-0 rounded-xl border border-soft-border bg-white px-3.5 py-2 text-sm text-deep-forest focus:outline-none focus:border-rich-moss"
              >
                <option value="">System Default Microphone</option>
                {audioInputs.map((mic) => (
                  <option key={mic.deviceId} value={mic.deviceId}>
                    {mic.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={loadingMics}
                onClick={() => void loadAudioInputDevices(true)}
                className="inline-flex items-center justify-center rounded-xl border border-soft-border bg-inner-page px-2.5 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream disabled:opacity-50 cursor-pointer shrink-0"
                title="Detect connected TV / USB / Bluetooth microphones"
              >
                {loadingMics ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <p className="text-[11px] text-muted-text mt-1 leading-snug">
              If your Android TV has a USB webcam/mic or Bluetooth mic attached, click Refresh and pick it here. Saved locally on this device only.
            </p>
          </div>

          <div className="md:col-span-2 flex items-center gap-2.5 pt-1">
            <input
              id="speak-resp"
              type="checkbox"
              checked={engineForm.speakResponses}
              onChange={(e) =>
                updateEngineImmediate(
                  { speakResponses: e.target.checked },
                  e.target.checked ? 'Spoken replies enabled.' : 'Spoken replies muted.'
                )
              }
              className="h-4 w-4 accent-rich-moss"
            />
            <label htmlFor="speak-resp" className="text-xs font-semibold text-deep-forest cursor-pointer">
              Speak text-chat replies aloud with Gemini Neural TTS & lip-sync animation
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-inner-page">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Preferences
          </button>
        </div>
      </form>

      {/* Card 2: Server-Managed Gemini Engine & Usage Telemetry */}
      <section className="rounded-2xl bg-white border border-soft-border p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-deep-forest">Gemini Engine & Usage Details</h2>
            <p className="text-xs text-muted-text mt-0.5">
              Powered by server-side Gemini proxy routes configured automatically via AI Studio Secrets.
            </p>
          </div>
          <button
            type="button"
            disabled={testing}
            onClick={handleTestConnection}
            className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-inner-page px-3.5 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream disabled:opacity-50 cursor-pointer"
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Test Connection
          </button>
        </div>

        {healthResult && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
              healthResult.ok
                ? 'bg-botanical-cream/75 border border-sage-pine text-deep-forest'
                : 'bg-attn-coral/15 border border-attn-coral text-deep-forest'
            }`}
          >
            {healthResult.ok ? (
              <CheckCircle2 className="w-4 h-4 text-rich-moss shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-attn-coral shrink-0" />
            )}
            <span>{healthResult.message}</span>
          </div>
        )}

        <div className="rounded-xl bg-inner-page/80 border border-soft-border p-4 text-xs font-mono text-deep-forest space-y-1.5 tabular-nums">
          <div>
            <strong>Provider Mode:</strong> Gemini Server Proxy (@google/genai) |{' '}
            <strong>Status:</strong> {telemetry.lastStatus}
          </div>
          <div>
            <strong>Requests:</strong> {telemetry.totalRequests} total · {telemetry.succeededRequests}{' '}
            succeeded · {telemetry.errorCount} errors
          </div>
          <div>
            <strong>Tokens Used:</strong> {telemetry.totalTokens.toLocaleString()} total (Prompt:{' '}
            {telemetry.promptTokens.toLocaleString()} · Output: {telemetry.outputTokens.toLocaleString()})
          </div>
          <div>
            <strong>Last Active Model:</strong> {telemetry.lastModel}
          </div>
          <div>
            <strong>Model Ladder:</strong> Live: gemini-4-live (Minimal Thinking) · Fast Chat &amp; Vision:
            gemini-3.5-flash-lite → gemini-4-hydrogen · Neural TTS: gemini-3.8-flash-lite-tts
          </div>
        </div>
      </section>

      {/* Card 3: Coach Profile */}
      <form onSubmit={handleSaveCoach} className="rounded-2xl bg-white border border-soft-border p-5 space-y-4">
        <h2 className="text-base font-bold text-deep-forest">Coach Profile</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">Coach Display Name</label>
            <input
              required
              value={coachForm.name}
              onChange={(e) => setCoachForm({ ...coachForm, name: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">Wellness Studio / Business Name</label>
            <input
              value={coachForm.businessName}
              onChange={(e) => setCoachForm({ ...coachForm, businessName: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">Coach Email</label>
            <input
              type="email"
              value={coachForm.email}
              onChange={(e) => setCoachForm({ ...coachForm, email: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-text mb-1">Coach Phone</label>
            <input
              value={coachForm.phone}
              onChange={(e) => setCoachForm({ ...coachForm, phone: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Coach Profile
          </button>
        </div>
      </form>

      {/* Card 3b: Herba Cloud Memory & Coach Account */}
      <section className="rounded-2xl bg-white border border-soft-border p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-rich-moss" />
            <div>
              <h2 className="text-base font-bold text-deep-forest">Herba Cloud Memory &amp; Coach Account</h2>
              <p className="text-xs text-muted-text">
                Stored in Firebase Firestore so Herba continues your coaching conversations and remembers preferences across devices.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {coachEmail && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rich-moss bg-inner-page border border-soft-border rounded-xl px-3 py-1.5">
                <Cloud className="w-3.5 h-3.5" />
                {coachEmail}
              </span>
            )}
            <button
              type="button"
              onClick={onSwitchAccount}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rich-moss bg-inner-page px-3 py-1.5 text-xs font-bold text-deep-forest hover:bg-botanical-cream cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-rich-moss" />
              Switch Account
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-3 py-1.5 text-xs font-bold text-deep-forest hover:bg-botanical-cream/60 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveMemoryStyle} className="space-y-2.5">
          <label className="block text-xs font-semibold text-muted-text">
            Coaching Style &amp; Conversation Preferences (Always loaded into Herba)
          </label>
          <textarea
            rows={2}
            maxLength={2000}
            value={styleNotes}
            onChange={(e) => setStyleNotes(e.target.value)}
            placeholder="e.g., Speak warmly in Tamil + English mix, prioritize India Herbalife catalog (Afresh, Shakemate, Formula 1), always highlight protein and hydration tips."
            className={inputClass}
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-3.5 py-2 text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save Memory Preferences
            </button>
          </div>
        </form>

        <div className="space-y-2 pt-2 border-t border-inner-page">
          <label className="block text-xs font-semibold text-muted-text">
            Remembered Facts ({memory.rememberedFacts?.length || 0}/25)
          </label>
          <div className="flex gap-2">
            <input
              value={newFact}
              onChange={(e) => setNewFact(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddMemoryFact();
                }
              }}
              maxLength={300}
              placeholder="Add a note for Herba to remember (or just tell Herba in chat)..."
              className={inputClass}
            />
            <button
              type="button"
              onClick={handleAddMemoryFact}
              className="inline-flex items-center gap-1 rounded-xl border border-soft-border bg-inner-page px-3 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
          {memory.rememberedFacts && memory.rememberedFacts.length > 0 ? (
            <ul className="space-y-1.5 pt-1">
              {memory.rememberedFacts.map((fact, idx) => (
                <li
                  key={`${idx}-${fact.slice(0, 16)}`}
                  className="flex items-center justify-between gap-2 rounded-xl bg-inner-page/80 border border-soft-border/80 px-3 py-2 text-xs text-deep-forest"
                >
                  <span>{fact}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveMemoryFact(idx)}
                    className="text-muted-text hover:text-red-700 p-1 cursor-pointer"
                    title="Remove fact"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-muted-text">
              No saved facts yet. You can add notes here or tell Herba &ldquo;Remember that I prefer...&rdquo; anytime.
            </p>
          )}
        </div>

        {memory.lastSessionSummary && (
          <div className="rounded-xl bg-inner-page/80 border border-soft-border px-3.5 py-2.5 text-xs text-deep-forest">
            <span className="font-bold text-rich-moss">Last Session Context: </span>
            {memory.lastSessionSummary}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-inner-page">
          <span className="text-[11px] text-muted-text">
            Keeps your latest 100 messages synced in Firebase automatically (older messages auto-prune to stay free-tier friendly).
          </span>
          {!confirmClearHistory ? (
            <button
              type="button"
              onClick={() => setConfirmClearHistory(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-inner-page px-3 py-1.5 text-xs font-semibold text-muted-text hover:text-deep-forest cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Cloud Chat History
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearChatHistory();
                  setConfirmClearHistory(false);
                  showNotice('Cloud chat history cleared.');
                }}
                className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
              >
                Confirm Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearHistory(false)}
                className="rounded-xl border border-soft-border bg-white px-3 py-1.5 text-xs font-semibold text-deep-forest cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Card 4: JSON Backup & Restore */}
      <section className="rounded-2xl bg-white border border-soft-border p-5 space-y-3">
        <h2 className="text-base font-bold text-deep-forest">Cloud Sync &amp; Portable JSON Backup</h2>
        <p className="text-xs text-muted-text">
          Your customers, body-composition readings, follow-ups, saved reports, custom products, and Herba memory sync automatically to Firebase Firestore (with local browser cache). Export or restore a portable JSON snapshot anytime.
        </p>
        {restoreError && (
          <div className="rounded-xl bg-attn-coral/15 border border-attn-coral px-3.5 py-2 text-xs text-deep-forest">
            {restoreError}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Full JSON Backup
          </button>

          <input
            ref={restoreInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-4 py-2 text-xs font-semibold text-deep-forest hover:bg-botanical-cream/50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Restore JSON Backup
          </button>

          <button
            type="button"
            onClick={onResetToSampleData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-inner-page px-3.5 py-2 text-xs font-semibold text-muted-text hover:text-deep-forest cursor-pointer"
          >
            Reset Sample Workspace
          </button>
        </div>
      </section>

      {/* Admin Access Control (Users, Keys & 404 Mode) */}
      {isAdminUser && (
        <AdminAccessManagerCard
          currentAdminUid={currentUserUid}
          focusUsersNonce={focusAdminUsersNonce}
          siteLive={siteLive}
          site404Message={site404Message}
          siteToggleBusy={siteToggleBusy}
          onSetSiteLive={onSetSiteLive}
          onSaveSite404Message={onSaveSite404Message}
        />
      )}

      {/* Compact Documentation Sub-page Link */}
      <div className="flex items-center justify-center pt-1 pb-2">
        <button
          type="button"
          onClick={() => setShowDocs(true)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-rich-moss hover:text-deep-forest hover:underline underline-offset-4 cursor-pointer transition"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>HerbaRAJ Documentation &amp; Quick-Start Guide</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
