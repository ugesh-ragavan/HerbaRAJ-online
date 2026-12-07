import React, { useEffect, useRef, useState } from 'react';
import {
  Paperclip,
  Mic,
  MicOff,
  Hand,
  Send,
  ShieldCheck,
  UserPlus,
  UserCheck,
  SlidersHorizontal,
  X,
  AlertTriangle,
} from 'lucide-react';
import type {
  AvatarEmotion,
  AvatarStyle,
  Customer,
  HandoffDraft,
  HerbaState,
  NavPage,
  PendingConfirmation,
  TranscriptEntry,
} from '../types';
import type { CoachDashboardSummary } from '../services/progressService';
import { HerbaAvatar } from '../components/HerbaAvatar';

interface HomePageProps {
  coachName: string;
  workspaceMode: 'Assistant Mode' | 'Coach Mode';
  onSetWorkspaceMode: (m: 'Assistant Mode' | 'Coach Mode') => void;
  herbaState: HerbaState;
  statusDetail: string;
  avatarStyle: AvatarStyle;
  voiceName: string;
  speechLanguage: string;
  onChangeAvatarStyle: (style: AvatarStyle) => void;
  avatarEmotion: AvatarEmotion;
  audioLevelRef: React.MutableRefObject<number>;
  transcript: TranscriptEntry[];
  pendingConfirmation: PendingConfirmation | null;
  onConfirmAction: () => void;
  onCancelAction: () => void;
  isVoiceActive: boolean;
  isMuted: boolean;
  onSendMessage: (text: string, image?: { base64: string; mimeType: string; preview: string }) => void;
  onToggleVoice: () => void;
  onToggleMute: () => void;
  onInterrupt: () => void;
  activeCustomer: Customer | null;
  dashboardSummary: CoachDashboardSummary;
  handoffDraft: HandoffDraft | null;
  onStartIntroMode: () => void;
  onOpenHandoffReview: () => void;
  onCancelIntroMode: () => void;
  onOpenAddCustomer: () => void;
  onNavigate: (page: NavPage) => void;
}

const QUICK_CHIPS = [
  { label: 'Add customer', prompt: 'I want to add a new customer. Ask me for their details.' },
  { label: 'Review today', prompt: "Give me today's coaching briefing, follow-ups due, and who needs attention." },
  { label: 'Prepare report', prompt: 'Compare progress for my active customer and summarize their latest metrics.' },
  { label: 'Explain product', prompt: 'Explain Formula 1 Nutritional Shake Mix for a customer with catalog citation.' },
  { label: 'Find support needs', prompt: 'Which customers currently need support or a follow-up?' },
  { label: 'Show best progress', prompt: 'Who has the best progress this week based on recorded body composition changes?' },
];

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export const HomePage: React.FC<HomePageProps> = ({
  coachName,
  workspaceMode,
  onSetWorkspaceMode,
  herbaState,
  statusDetail,
  avatarStyle,
  voiceName,
  speechLanguage,
  onChangeAvatarStyle,
  avatarEmotion,
  audioLevelRef,
  transcript,
  pendingConfirmation,
  onConfirmAction,
  onCancelAction,
  isVoiceActive,
  isMuted,
  onSendMessage,
  onToggleVoice,
  onToggleMute,
  onInterrupt,
  activeCustomer,
  dashboardSummary,
  handoffDraft,
  onStartIntroMode,
  onOpenHandoffReview,
  onCancelIntroMode,
  onOpenAddCustomer,
  onNavigate,
}) => {
  const [input, setInput] = useState('');
  const [attachedImg, setAttachedImg] = useState<{ base64: string; mimeType: string; preview: string } | null>(null);
  const [nowText, setNowText] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      const dateStr = d.toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: 'short' });
      const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      setNowText(`${dateStr} · ${timeStr}`);
    };
    updateClock();
    const id = window.setInterval(updateClock, 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, pendingConfirmation]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx > 0) {
        setAttachedImg({
          base64: dataUrl.slice(commaIdx + 1),
          mimeType: file.type || 'image/png',
          preview: dataUrl,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed && !attachedImg) return;
    onSendMessage(
      trimmed || 'Extract the body composition scale metrics from this attached screenshot.',
      attachedImg || undefined
    );
    setInput('');
    setAttachedImg(null);
  };

  const isIntro = Boolean(handoffDraft?.active);

  return (
    <div className="flex flex-col lg:flex-row gap-3.5 h-full min-h-0">
      {/* Center Column: Hero Mascot Stage + Transcript & Command Bar */}
      <div className="flex-1 flex flex-col gap-3.5 min-w-0 min-h-0">
        {/* Hero Stage */}
        <section className="herba-hero-shell relative rounded-[20px] border border-[#AEC3B0]/30 px-6 pt-5 pb-4 flex flex-col items-center justify-between min-h-[340px] lg:flex-[1.15]">
          <div className="w-full flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#F5F9EF] leading-tight">
                {isIntro ? `Welcome! Meeting with ${coachName}.` : `${getGreeting()}, ${coachName}.`}
              </h1>
              <p className="text-sm text-[#AEC3B0] mt-1">
                {isIntro
                  ? 'Privacy Shield Active — only this onboarding conversation is visible.'
                  : 'Ready to move your customers forward?'}
              </p>
            </div>
            <div className="shrink-0 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#0F2A1D]/65 border border-[#AEC3B0]/25 px-3 py-1.5 text-xs font-semibold text-[#AEC3B0] hover:text-[#F5F9EF] hover:border-[#AEC3B0]/50 transition-colors cursor-pointer"
                title="Change Herba voice & speech language in Settings"
              >
                <span>Voice: {voiceName}</span>
                {speechLanguage && speechLanguage !== 'auto' && (
                  <span className="text-[#E3EED4]">· {speechLanguage === 'ta-IN' ? 'தமிழ்' : speechLanguage}</span>
                )}
              </button>
              <select
                aria-label="Avatar style"
                value={avatarStyle}
                onChange={(e) => onChangeAvatarStyle(e.target.value as AvatarStyle)}
                className="rounded-xl bg-[#0F2A1D]/75 border border-[#AEC3B0]/30 px-3 py-1.5 text-xs font-semibold text-[#E3EED4] focus:outline-none focus:border-[#E3EED4] cursor-pointer"
              >
                <option value="minimal_boy">Minimal Boy</option>
                <option value="handsome_boy">Handsome Boy</option>
                <option value="cute_robot">Cute Robot</option>
                <option value="holo_blob">Holo Blob</option>
              </select>
            </div>
          </div>

          <div className="my-1 flex items-center justify-center">
            <HerbaAvatar
              state={herbaState}
              statusDetail={statusDetail}
              style={avatarStyle}
              emotion={avatarEmotion}
              audioLevelRef={audioLevelRef}
              size={255}
            />
          </div>
        </section>

        {/* Bottom Command & Transcript Panel */}
        <section className="herba-command-bar rounded-[18px] border border-[#AEC3B0]/25 p-3.5 flex flex-col gap-3 flex-1 min-h-[245px]">
          {/* Scrolling Transcript */}
          <div className="flex-1 overflow-y-auto rounded-xl bg-[#0F2A1D] border border-[#AEC3B0]/20 px-4 py-3 space-y-2.5 min-h-[115px] max-h-[220px]">
            {transcript.map((entry) => (
              <div key={entry.id} className="text-sm leading-relaxed">
                {entry.role === 'herba' ? (
                  <div className="text-[#F5F9EF]">
                    <span className="font-bold text-[#E3EED4]">Herba: </span>
                    <span className="whitespace-pre-wrap">{entry.text}</span>
                    {entry.toolsUsed && entry.toolsUsed.length > 0 && (
                      <div className="mt-1 text-[11px] text-[#AEC3B0]">
                        Actions executed: {entry.toolsUsed.join(' · ')}
                      </div>
                    )}
                  </div>
                ) : entry.role === 'user' ? (
                  <div className="text-[#AEC3B0]">
                    <span className="font-bold text-[#F5F9EF]">{isIntro ? 'Customer' : coachName}: </span>
                    <span>{entry.text}</span>
                    {entry.imagePreview && (
                      <img
                        src={entry.imagePreview}
                        alt="Attached scale screenshot"
                        className="mt-1.5 h-16 w-auto rounded-lg border border-[#AEC3B0]/30 object-cover"
                      />
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-[#AEC3B0] italic">{entry.text}</div>
                )}
              </div>
            ))}

            {pendingConfirmation && (
              <div className="rounded-xl border border-[#D97757] bg-[#D97757]/15 p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#F5F9EF]">
                  <AlertTriangle className="w-4 h-4 text-[#D97757] shrink-0" />
                  <span>{pendingConfirmation.message}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onCancelAction}
                    className="px-3 py-1.5 rounded-lg bg-[#0F2A1D] border border-[#AEC3B0]/30 text-xs font-semibold text-[#AEC3B0] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={onConfirmAction}
                    className="px-3 py-1.5 rounded-lg bg-[#D97757] text-xs font-bold text-white hover:bg-[#c36446] cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                </div>
              </div>
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Quick-Action Chips */}
          {!isIntro && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => onSendMessage(chip.prompt)}
                  className="rounded-full border border-[#AEC3B0]/25 bg-[#223D2B]/70 px-3.5 py-1.5 text-xs font-medium text-[#E3EED4] hover:bg-[#375534] hover:border-[#E3EED4]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}

          {/* Attached Image Preview */}
          {attachedImg && (
            <div className="flex items-center gap-2.5 rounded-xl bg-[#0F2A1D] border border-[#6B9071] px-3 py-1.5">
              <img
                src={attachedImg.preview}
                alt="Scale screenshot preview"
                className="h-9 w-9 rounded-lg object-cover border border-[#AEC3B0]/30"
              />
              <span className="text-xs text-[#E3EED4] flex-1 truncate">
                Scale screenshot attached — Gemini Vision will extract metrics on send
              </span>
              <button
                type="button"
                onClick={() => setAttachedImg(null)}
                className="p-1 text-[#AEC3B0] hover:text-white cursor-pointer"
                aria-label="Remove attached image"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Command Input Bar */}
          <form onSubmit={handleSubmit} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#AEC3B0]/25 bg-[#0F2A1D]/80 px-3 py-2.5 text-xs font-semibold text-[#E3EED4] hover:bg-[#223D2B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Attach body-composition scale screenshot for Vision extraction"
            >
              <Paperclip className="w-3.5 h-3.5 text-[#AEC3B0]" />
              Attach Image
            </button>

            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isIntro
                  ? "Type the customer's response or speak via Start Voice..."
                  : "Ask Herba by text or voice — e.g. 'Prepare Ravi's update for today'..."
              }
              className="flex-1 min-w-[180px] rounded-xl border border-[#AEC3B0]/25 bg-[#0F2A1D] px-3.5 py-2.5 text-sm text-[#F5F9EF] placeholder:text-[#AEC3B0]/65 focus:outline-none focus:border-[#E3EED4]"
            />

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E3EED4] px-4 py-2.5 text-xs font-bold text-[#0F2A1D] hover:bg-[#F5F9EF] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>

              <button
                type="button"
                onClick={onToggleVoice}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  isVoiceActive
                    ? 'bg-[#D97757] text-white hover:bg-[#c56546]'
                    : 'bg-[#6B9071] text-[#0F2A1D] hover:bg-[#AEC3B0]'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                {isVoiceActive ? 'Stop Voice' : 'Start Voice'}
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  isMuted
                    ? 'bg-[#D97757]/25 border-[#D97757] text-[#F5F9EF]'
                    : 'bg-[#223D2B]/80 border-[#AEC3B0]/25 text-[#E3EED4] hover:bg-[#375534]'
                }`}
              >
                <MicOff className="w-3.5 h-3.5" />
                {isMuted ? 'Unmute' : 'Mute'}
              </button>

              <button
                type="button"
                onClick={onInterrupt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#AEC3B0]/25 bg-[#223D2B]/80 px-3 py-2.5 text-xs font-semibold text-[#E3EED4] hover:bg-[#375534] transition-colors whitespace-nowrap cursor-pointer"
                title="Immediately stop voice playback and reset to listening"
              >
                <Hand className="w-3.5 h-3.5 text-[#E3EED4]" />
                Interrupt
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Right Coach Drawer */}
      <aside className="herba-coach-panel w-full lg:w-[274px] shrink-0 rounded-[18px] border border-[#E3EED4]/18 p-4 flex flex-col justify-between gap-4">
        <div className="space-y-3.5">
          <div>
            <div className="text-base font-extrabold text-[#F5F9EF]">{coachName}</div>
            <div className="text-xs text-[#AEC3B0] mt-0.5 tabular-nums">{nowText}</div>
          </div>

          {!isIntro ? (
            <>
              {/* Assistant vs Coach Mode Toggle */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#0F2A1D]/60 p-1 border border-[#AEC3B0]/20">
                <button
                  type="button"
                  onClick={() => onSetWorkspaceMode('Assistant Mode')}
                  className={`rounded-lg py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    workspaceMode === 'Assistant Mode'
                      ? 'herba-gradient-btn text-[#0F2A1D]'
                      : 'text-[#AEC3B0] hover:text-[#E3EED4]'
                  }`}
                >
                  Assistant
                </button>
                <button
                  type="button"
                  onClick={() => onSetWorkspaceMode('Coach Mode')}
                  className={`rounded-lg py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    workspaceMode === 'Coach Mode'
                      ? 'herba-gradient-btn text-[#0F2A1D]'
                      : 'text-[#AEC3B0] hover:text-[#E3EED4]'
                  }`}
                >
                  Coach Mode
                </button>
              </div>

              {/* 4 Status Cards matching Screenshot 1 */}
              <div className="space-y-2">
                <div className="rounded-xl bg-[#0F2A1D]/85 border border-[#AEC3B0]/20 px-3.5 py-2.5 text-xs font-semibold text-[#E3EED4]">
                  Herba {herbaState === 'idle' ? 'Ready' : herbaState.replace('_', ' ')}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('body-comp')}
                  className="w-full text-left rounded-xl bg-[#0F2A1D]/85 border border-[#AEC3B0]/20 px-3.5 py-2.5 text-xs text-[#E3EED4] hover:border-[#E3EED4]/50 transition-colors cursor-pointer"
                >
                  Active Customer:{' '}
                  <span className="font-bold text-white">{activeCustomer?.name || 'None'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('followups')}
                  className="w-full text-left rounded-xl bg-[#0F2A1D]/85 border border-[#AEC3B0]/20 px-3.5 py-2.5 text-xs text-[#E3EED4] hover:border-[#E3EED4]/50 transition-colors tabular-nums cursor-pointer"
                >
                  Follow-ups due today:{' '}
                  <span className="font-bold text-white">{dashboardSummary.followUpsDueCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('insights')}
                  className="w-full text-left rounded-xl bg-[#0F2A1D]/85 border border-[#AEC3B0]/20 px-3.5 py-2.5 text-xs text-[#E3EED4] hover:border-[#E3EED4]/50 transition-colors tabular-nums cursor-pointer"
                >
                  Needing attention:{' '}
                  <span className="font-bold text-[#D97757]">{dashboardSummary.needingAttentionCount}</span>
                </button>
              </div>

              {/* Handoff & Follow-up Quick Triggers */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={onStartIntroMode}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#AEC3B0]/30 bg-[#223D2B]/70 px-2.5 py-2 text-[11px] font-semibold text-[#E3EED4] hover:bg-[#375534] transition-colors whitespace-nowrap cursor-pointer"
                  title="Enter privacy-locked Customer Introduction Mode"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Introduce</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendMessage(
                      activeCustomer
                        ? `Give me a concise coaching history and follow-up plan for ${activeCustomer.name}.`
                        : 'List my customers so we can pick one for a follow-up.'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#AEC3B0]/30 bg-[#223D2B]/70 px-2.5 py-2 text-[11px] font-semibold text-[#E3EED4] hover:bg-[#375534] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Follow-up</span>
                </button>
              </div>
            </>
          ) : (
            /* Privacy-Locked Customer Introduction Drawer */
            <div className="space-y-3">
              <div className="rounded-xl bg-[#0F2A1D] border border-[#E3EED4]/45 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#E3EED4]">
                  <ShieldCheck className="w-4 h-4 text-[#E3EED4]" />
                  Customer Intro Privacy Lock
                </div>
                <p className="text-[11px] text-[#AEC3B0] leading-relaxed">
                  All other customer profiles, counts, and coach notes are hidden from both screen and AI context.
                </p>
              </div>

              <div className="rounded-xl bg-[#0F2A1D]/80 border border-[#AEC3B0]/20 p-3 space-y-1.5 text-xs">
                <div className="font-bold text-[#E3EED4] mb-1">Captured Onboarding Draft</div>
                <div className="text-[#AEC3B0]">
                  Consent: <strong className="text-[#F5F9EF]">{handoffDraft?.consent_status}</strong>
                </div>
                <div className="text-[#AEC3B0]">
                  Name: <strong className="text-[#F5F9EF]">{handoffDraft?.name || 'Listening...'}</strong>
                </div>
                <div className="text-[#AEC3B0]">
                  Goal: <strong className="text-[#F5F9EF]">{handoffDraft?.goal || 'Not shared yet'}</strong>
                </div>
                <div className="text-[#AEC3B0]">
                  Weight:{' '}
                  <strong className="text-[#F5F9EF]">
                    {handoffDraft?.starting_weight_kg ? `${handoffDraft.starting_weight_kg} kg` : 'Optional'}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenHandoffReview}
                className="w-full rounded-xl herba-gradient-btn py-2.5 text-xs font-bold text-[#0F2A1D] hover:opacity-95 transition-opacity cursor-pointer"
              >
                Review & Save Profile
              </button>
              <button
                type="button"
                onClick={onCancelIntroMode}
                className="w-full rounded-xl border border-[#AEC3B0]/30 bg-[#0F2A1D]/60 py-2 text-xs font-semibold text-[#AEC3B0] hover:text-white cursor-pointer"
              >
                Exit Intro Mode
              </button>
            </div>
          )}
        </div>

        {/* Bottom Drawer Actions */}
        {!isIntro && (
          <div className="space-y-2 pt-2 border-t border-[#AEC3B0]/15">
            <button
              type="button"
              onClick={onOpenAddCustomer}
              className="w-full rounded-xl bg-[#E3EED4] py-2.5 text-xs font-extrabold text-[#0F2A1D] hover:bg-[#F5F9EF] transition-colors cursor-pointer"
            >
              + Add Customer
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#AEC3B0]/25 bg-[#0F2A1D]/70 py-2.5 text-xs font-semibold text-[#E3EED4] hover:bg-[#223D2B] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Profile & Engine Settings
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
