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
  PanelRight,
  X,
  AlertTriangle,
  Volume2,
  VolumeX,
  RotateCw,
  Loader2,
  Square,
  PhoneOff,
  GraduationCap,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  LogOut,
  MessageSquare,
} from 'lucide-react';
import type {
  ActiveLecture,
  AvatarEmotion,
  AvatarStyle,
  Customer,
  CustomerSubTab,
  HandoffDraft,
  HerbaState,
  NavPage,
  PendingConfirmation,
  TranscriptEntry,
} from '../types';
import type { CoachDashboardSummary } from '../services/progressService';
import { HerbaAvatar } from '../components/HerbaAvatar';
import { AdminLiveToggleButton } from '../components/SiteAccessControl';
import { getVoiceDisplayName } from '../services/voicePersonas';

interface HomePageProps {
  coachName: string;
  workspaceMode: 'Assistant Mode' | 'Coach Mode';
  onSetWorkspaceMode: (m: 'Assistant Mode' | 'Coach Mode') => void;
  herbaState: HerbaState;
  statusDetail: string;
  avatarStyle: AvatarStyle;
  voiceName: string;
  speechLanguage: string;
  avatarEmotion: AvatarEmotion;
  avatarEmotionNonce?: number;
  audioLevelRef: React.MutableRefObject<number>;
  transcript: TranscriptEntry[];
  pendingConfirmation: PendingConfirmation | null;
  onConfirmAction: () => void;
  onCancelAction: () => void;
  isVoiceActive: boolean;
  isVoiceConnecting: boolean;
  voiceMode: 'off' | 'live' | 'webspeech';
  isMuted: boolean;
  speakResponses: boolean;
  onSendMessage: (text: string, image?: { base64: string; mimeType: string; preview: string }) => void;
  onToggleVoice: () => void;
  onReconnectVoice: () => void;
  onToggleMute: () => void;
  onToggleSpeakResponses: () => void;
  onInterrupt: () => void;
  activeLecture: ActiveLecture | null;
  onToggleLecturePause: () => void;
  onJumpLectureSegment: (index: number) => void;
  onStopLecture: () => void;
  activeCustomer: Customer | null;
  dashboardSummary: CoachDashboardSummary;
  handoffDraft: HandoffDraft | null;
  onStartIntroMode: () => void;
  onOpenHandoffReview: () => void;
  onCancelIntroMode: () => void;
  onOpenAddCustomer: () => void;
  onNavigate: (page: NavPage, subTab?: CustomerSubTab) => void;
  onSignOut: () => void;
  isAdminUser?: boolean;
  siteLive?: boolean;
  siteToggleBusy?: boolean;
  siteToggleError?: string | null;
  onSetSiteLive?: (nextLive: boolean) => void;
}

const QUICK_CHIPS = [
  { label: 'Lecture time', prompt: 'Lecture time' },
  { label: 'Show metrics', prompt: 'Show metrics for my active customer.' },
  { label: 'Follow-up reminders', prompt: 'Remind me of my pending follow-ups.' },
  { label: 'WhatsApp report', prompt: 'Send my active customer their latest progress report on WhatsApp.' },
  { label: 'Load email in Gmail', prompt: 'Load a progress report email in Gmail for my active customer.' },
  { label: 'Add customer', prompt: 'I want to add a new customer. Ask me for their details.' },
  { label: 'Review today', prompt: "Give me today's coaching briefing, follow-ups due, and who needs attention." },
  { label: 'Explain product', prompt: 'Explain Formula 1 Nutritional Shake Mix for a customer with catalog citation.' },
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
  avatarEmotion,
  avatarEmotionNonce = 0,
  audioLevelRef,
  transcript,
  pendingConfirmation,
  onConfirmAction,
  onCancelAction,
  isVoiceActive,
  isVoiceConnecting,
  voiceMode,
  isMuted,
  speakResponses,
  onSendMessage,
  onToggleVoice,
  onReconnectVoice,
  onToggleMute,
  onToggleSpeakResponses,
  onInterrupt,
  activeLecture,
  onToggleLecturePause,
  onJumpLectureSegment,
  onStopLecture,
  activeCustomer,
  dashboardSummary,
  handoffDraft,
  onStartIntroMode,
  onOpenHandoffReview,
  onCancelIntroMode,
  onOpenAddCustomer,
  onNavigate,
  onSignOut,
  isAdminUser = false,
  siteLive = true,
  siteToggleBusy = false,
  siteToggleError = null,
  onSetSiteLive,
}) => {
  const [input, setInput] = useState('');
  const [attachedImg, setAttachedImg] = useState<{ base64: string; mimeType: string; preview: string } | null>(null);
  const [nowText, setNowText] = useState('');
  const [mobileCoachOpen, setMobileCoachOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [lastSeenCount, setLastSeenCount] = useState(() => transcript.length);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const meterBarsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const quickChipsRef = useRef<HTMLDivElement | null>(null);
  const [chipsScrollState, setChipsScrollState] = useState({ canLeft: false, canRight: false });

  useEffect(() => {
    const el = quickChipsRef.current;
    if (!el) return;

    const updateScrollState = () => {
      const canLeft = el.scrollLeft > 2;
      const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      setChipsScrollState((prev) =>
        prev.canLeft === canLeft && prev.canRight === canRight ? prev : { canLeft, canRight }
      );
    };

    const handleWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0) return;
      e.preventDefault();
      el.scrollLeft += delta;
      updateScrollState();
    };

    updateScrollState();
    el.addEventListener('scroll', updateScrollState, { passive: true });
    el.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('resize', updateScrollState);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateScrollState);
      ro.observe(el);
    }

    return () => {
      el.removeEventListener('scroll', updateScrollState);
      el.removeEventListener('wheel', handleWheel);
      window.removeEventListener('resize', updateScrollState);
      ro?.disconnect();
    };
  }, [handoffDraft?.active]);

  const scrollQuickChips = (direction: -1 | 1) => {
    const el = quickChipsRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 220, behavior: 'smooth' });
  };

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
    if (chatOpen) {
      setLastSeenCount(transcript.length);
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (transcript.length < lastSeenCount) {
      setLastSeenCount(transcript.length);
    }
  }, [transcript, pendingConfirmation, chatOpen, lastSeenCount]);

  useEffect(() => {
    if (!chatOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChatOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [chatOpen]);

  const unreadCount = chatOpen ? 0 : Math.max(0, transcript.length - lastSeenCount);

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

  useEffect(() => {
    if (!isVoiceActive) return;
    let rafId = 0;
    const weights = [0.55, 0.9, 1.0, 0.82, 0.5];
    const tick = () => {
      const lvl = isMuted ? 0 : Math.max(0, Math.min(1, audioLevelRef.current || 0));
      meterBarsRef.current.forEach((bar, idx) => {
        if (!bar) return;
        const h = Math.round(4 + lvl * 14 * weights[idx]);
        bar.style.height = `${h}px`;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isVoiceActive, isMuted, audioLevelRef]);

  const isIntro = Boolean(handoffDraft?.active);
  const attentionTotal = dashboardSummary.followUpsDueCount + dashboardSummary.needingAttentionCount;
  const isHerbaBusy =
    herbaState === 'speaking' ||
    herbaState === 'thinking' ||
    herbaState === 'working';
  const canSendInput = Boolean(input.trim() || attachedImg);
  const voiceStatusLabel = isVoiceConnecting
    ? 'Connecting voice...'
    : isMuted
    ? 'Mic muted'
    : herbaState === 'speaking'
    ? 'Herba speaking'
    : herbaState === 'working' || herbaState === 'thinking'
    ? statusDetail || 'Working...'
    : voiceMode === 'live'
    ? 'Live voice · Listening'
    : 'Voice mode · Listening';

  const renderCoachPanelBody = (closeOnAction: boolean) => {
    const closeIfMobile = () => {
      if (closeOnAction) setMobileCoachOpen(false);
    };

    return (
      <>
        <div className="space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-base font-extrabold text-light-text">{coachName}</div>
              <div className="text-xs text-mist-sage mt-0.5 tabular-nums">{nowText}</div>
            </div>
            {closeOnAction && (
              <button
                type="button"
                onClick={() => setMobileCoachOpen(false)}
                aria-label="Close coach panel"
                className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-deep-forest/70 border border-mist-sage/25 text-botanical-cream cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {!isIntro ? (
            <>
              {/* Assistant vs Coach Mode Toggle */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-deep-forest/60 p-1 border border-mist-sage/20">
                <button
                  type="button"
                  onClick={() => onSetWorkspaceMode('Assistant Mode')}
                  className={`rounded-lg py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    workspaceMode === 'Assistant Mode'
                      ? 'herba-gradient-btn text-deep-forest'
                      : 'text-mist-sage hover:text-botanical-cream'
                  }`}
                >
                  Assistant
                </button>
                <button
                  type="button"
                  onClick={() => onSetWorkspaceMode('Coach Mode')}
                  className={`rounded-lg py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    workspaceMode === 'Coach Mode'
                      ? 'herba-gradient-btn text-deep-forest'
                      : 'text-mist-sage hover:text-botanical-cream'
                  }`}
                >
                  Coach Mode
                </button>
              </div>

              {/* 4 Status Cards */}
              <div className="space-y-2">
                <div className="rounded-xl bg-deep-forest/85 border border-mist-sage/20 px-3.5 py-2.5 text-xs font-semibold text-botanical-cream">
                  Herba {herbaState === 'idle' ? 'Ready' : herbaState.replace('_', ' ')}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closeIfMobile();
                    onNavigate('customers', 'metrics');
                  }}
                  className="w-full text-left rounded-xl bg-deep-forest/85 border border-mist-sage/20 px-3.5 py-2.5 text-xs text-botanical-cream hover:border-botanical-cream/50 transition-colors cursor-pointer"
                >
                  Active Customer:{' '}
                  <span className="font-bold text-white">{activeCustomer?.name || 'None'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeIfMobile();
                    onNavigate('followups');
                  }}
                  className="w-full text-left rounded-xl bg-deep-forest/85 border border-mist-sage/20 px-3.5 py-2.5 text-xs text-botanical-cream hover:border-botanical-cream/50 transition-colors tabular-nums cursor-pointer"
                >
                  Follow-ups due today:{' '}
                  <span className="font-bold text-white">{dashboardSummary.followUpsDueCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeIfMobile();
                    onNavigate('customers', 'insights');
                  }}
                  className="w-full text-left rounded-xl bg-deep-forest/85 border border-mist-sage/20 px-3.5 py-2.5 text-xs text-botanical-cream hover:border-botanical-cream/50 transition-colors tabular-nums cursor-pointer"
                >
                  Needing attention:{' '}
                  <span className="font-bold text-attn-coral">{dashboardSummary.needingAttentionCount}</span>
                </button>
              </div>

              {/* Handoff & Follow-up Quick Triggers */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    closeIfMobile();
                    onStartIntroMode();
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-mist-sage/30 bg-dark-surface/70 px-2.5 py-2 text-[11px] font-semibold text-botanical-cream hover:bg-rich-moss transition-colors whitespace-nowrap cursor-pointer"
                  title="Enter privacy-locked Customer Introduction Mode"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Introduce</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeIfMobile();
                    onSendMessage(
                      activeCustomer
                        ? `Give me a concise coaching history and follow-up plan for ${activeCustomer.name}.`
                        : 'List my customers so we can pick one for a follow-up.'
                    );
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-mist-sage/30 bg-dark-surface/70 px-2.5 py-2 text-[11px] font-semibold text-botanical-cream hover:bg-rich-moss transition-colors whitespace-nowrap cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Follow-up</span>
                </button>
              </div>
            </>
          ) : (
            /* Privacy-Locked Customer Introduction Drawer */
            <div className="space-y-3">
              <div className="rounded-xl bg-deep-forest border border-botanical-cream/45 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-botanical-cream">
                  <ShieldCheck className="w-4 h-4 text-botanical-cream" />
                  Customer Intro Privacy Lock
                </div>
                <p className="text-[11px] text-mist-sage leading-relaxed">
                  All other customer profiles, counts, and coach notes are hidden from both screen and AI context.
                </p>
              </div>

              <div className="rounded-xl bg-deep-forest/80 border border-mist-sage/20 p-3 space-y-1.5 text-xs">
                <div className="font-bold text-botanical-cream mb-1">Captured Onboarding Draft</div>
                <div className="text-mist-sage">
                  Consent: <strong className="text-light-text">{handoffDraft?.consent_status}</strong>
                </div>
                <div className="text-mist-sage">
                  Name: <strong className="text-light-text">{handoffDraft?.name || 'Listening...'}</strong>
                </div>
                <div className="text-mist-sage">
                  Goal: <strong className="text-light-text">{handoffDraft?.goal || 'Not shared yet'}</strong>
                </div>
                <div className="text-mist-sage">
                  Weight:{' '}
                  <strong className="text-light-text">
                    {handoffDraft?.starting_weight_kg ? `${handoffDraft.starting_weight_kg} kg` : 'Optional'}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  closeIfMobile();
                  onOpenHandoffReview();
                }}
                className="w-full rounded-xl herba-gradient-btn py-2.5 text-xs font-bold text-deep-forest hover:opacity-95 transition-opacity cursor-pointer"
              >
                Review & Save Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  closeIfMobile();
                  onCancelIntroMode();
                }}
                className="w-full rounded-xl border border-mist-sage/30 bg-deep-forest/60 py-2 text-xs font-semibold text-mist-sage hover:text-white cursor-pointer"
              >
                Exit Intro Mode
              </button>
            </div>
          )}
        </div>

        {/* Bottom Drawer Actions */}
        {!isIntro && (
          <div className="space-y-2 pt-3 border-t border-mist-sage/15 mt-3">
            <button
              type="button"
              onClick={() => {
                closeIfMobile();
                onOpenAddCustomer();
              }}
              className="w-full rounded-xl bg-botanical-cream py-2.5 text-xs font-extrabold text-deep-forest hover:bg-light-text transition-colors cursor-pointer"
            >
              + Add Customer
            </button>
            <button
              type="button"
              onClick={() => {
                closeIfMobile();
                onNavigate('settings');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-mist-sage/25 bg-deep-forest/70 py-2.5 text-xs font-semibold text-botanical-cream hover:bg-dark-surface transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Profile & Engine Settings
            </button>

            {/* Mobile-only Sign Out & Admin Live/404 controls inside Coach drawer */}
            {closeOnAction && (
              <div className="md:hidden space-y-2 pt-1">
                {isAdminUser && onSetSiteLive && (
                  <AdminLiveToggleButton
                    isLive={siteLive}
                    busy={siteToggleBusy}
                    error={siteToggleError}
                    onSetLive={onSetSiteLive}
                    variant="sidebar"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    closeIfMobile();
                    onSignOut();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-300/30 bg-red-950/35 py-2.5 text-xs font-bold text-red-100 hover:bg-red-950/60 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        )}
      </>
    );
  };

  return (
    <div className="flex flex-col lg:flex-row gap-2 lg:gap-3.5 h-full min-h-0 overflow-hidden">
      {/* Center Column: Expanded Focused Hero Mascot Stage + Compact Command Bar */}
      <div className="flex-1 flex flex-col gap-2 lg:gap-3 min-w-0 min-h-0 h-full overflow-hidden">
        {/* Hero Stage — fills primary viewport height with centered, larger avatar & floating chat trigger */}
        <section className="herba-hero-shell relative rounded-[20px] border border-mist-sage/30 px-3.5 pt-2.5 pb-3 sm:px-6 sm:pt-5 sm:pb-5 flex flex-col items-center justify-between flex-1 min-h-0 overflow-hidden">
          <div className="w-full flex items-center sm:items-start justify-between gap-2 sm:gap-4 shrink-0 z-10">
            <div className="min-w-0 flex-1">
              <h1 className="text-[17px] sm:text-[28px] font-extrabold tracking-tight text-light-text leading-tight truncate">
                {isIntro ? `Meeting with ${coachName}` : `${getGreeting()}, ${coachName}.`}
              </h1>
              <p
                className={`text-xs sm:text-sm text-mist-sage mt-0.5 truncate ${
                  isIntro ? 'block' : 'hidden sm:block'
                }`}
              >
                {isIntro
                  ? 'Privacy Shield Active — only this onboarding conversation is visible.'
                  : 'Ready to move your customers forward?'}
              </p>
            </div>
            <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-deep-forest/65 border border-mist-sage/25 px-3 py-1.5 text-xs font-semibold text-mist-sage hover:text-light-text hover:border-mist-sage/50 transition-colors cursor-pointer whitespace-nowrap"
                title="Change Herba voice, avatar style & speech language in Settings"
              >
                <span>Voice: {getVoiceDisplayName(voiceName)}</span>
                <span className="text-botanical-cream">
                  ·{' '}
                  {speechLanguage === 'ta-IN'
                    ? 'தமிழ்'
                    : speechLanguage === 'tanglish'
                    ? 'Tanglish'
                    : speechLanguage === 'en-US'
                    ? 'English (US)'
                    : 'English'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMobileCoachOpen(true)}
                aria-label="Open coach summary and quick actions"
                className="lg:hidden inline-flex items-center gap-1.5 rounded-xl bg-deep-forest/75 border border-mist-sage/30 px-2.5 py-1.5 text-[11px] font-semibold text-botanical-cream hover:border-botanical-cream/60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <PanelRight className="w-3.5 h-3.5 text-mist-sage" />
                <span>Coach</span>
                {!isIntro && attentionTotal > 0 && (
                  <span className="text-attn-coral font-bold tabular-nums">· {attentionTotal}</span>
                )}
              </button>
            </div>
          </div>

          <div className="flex-1 w-full min-h-0 flex items-center justify-center overflow-hidden py-1 sm:py-2">
            <HerbaAvatar
              state={herbaState}
              statusDetail={statusDetail}
              style={avatarStyle}
              emotion={avatarEmotion}
              emotionNonce={avatarEmotionNonce}
              micMuted={isMuted}
              voiceMuted={!speakResponses}
              audioLevelRef={audioLevelRef}
              size={480}
              responsive
            />
          </div>

          {/* Floating Chat Transcript Popover — anchored above the round chat button */}
          {chatOpen && (
            <div
              role="dialog"
              aria-label="Conversation transcript"
              className="absolute inset-x-3 bottom-[70px] sm:inset-x-auto sm:right-5 sm:bottom-[82px] sm:w-[420px] md:w-[460px] max-h-[calc(100%-86px)] sm:max-h-[min(430px,calc(100%-104px))] z-20 flex flex-col rounded-2xl bg-deep-forest/95 border border-mist-sage/35 shadow-2xl backdrop-blur-md overflow-hidden"
            >
              <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-mist-sage/20 bg-deep-forest/90">
                <div className="flex items-center gap-2 min-w-0">
                  <MessageSquare className="w-4 h-4 text-botanical-cream shrink-0" />
                  <span className="text-xs font-bold text-light-text truncate">Conversation</span>
                  <span className="text-[11px] text-mist-sage tabular-nums whitespace-nowrap">
                    · {transcript.length} {transcript.length === 1 ? 'message' : 'messages'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  aria-label="Hide conversation"
                  className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-mist-sage hover:text-light-text hover:bg-dark-surface/80 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-2.5">
                {transcript.length === 0 ? (
                  <p className="text-xs text-mist-sage py-4 text-center">
                    Start a conversation with Herba by voice or message below.
                  </p>
                ) : (
                  transcript.map((entry) => (
                    <div key={entry.id} className="text-[13px] sm:text-sm leading-relaxed">
                      {entry.role === 'herba' ? (
                        <div className="text-light-text">
                          <span className="font-bold text-botanical-cream">Herba: </span>
                          <span className="whitespace-pre-wrap">{entry.text}</span>
                          {entry.toolsUsed && entry.toolsUsed.length > 0 && (
                            <div className="mt-1 text-[11px] text-mist-sage">
                              Actions executed: {entry.toolsUsed.join(' · ')}
                            </div>
                          )}
                        </div>
                      ) : entry.role === 'user' ? (
                        <div className="text-mist-sage">
                          <span className="font-bold text-light-text">{isIntro ? 'Customer' : coachName}: </span>
                          <span>{entry.text}</span>
                          {entry.imagePreview && (
                            <img
                              src={entry.imagePreview}
                              alt="Attached scale screenshot"
                              className="mt-1.5 h-14 sm:h-16 w-auto rounded-lg border border-mist-sage/30 object-cover"
                            />
                          )}
                        </div>
                      ) : (
                        <div className="text-xs text-mist-sage italic">{entry.text}</div>
                      )}
                    </div>
                  ))
                )}
                <div ref={transcriptEndRef} />
              </div>
            </div>
          )}

          {/* Floating Round Chat Toggle Button — bottom-right corner of avatar stage */}
          <button
            type="button"
            onClick={() => setChatOpen((prev) => !prev)}
            aria-label={chatOpen ? 'Hide chat conversation' : 'Show chat conversation'}
            aria-expanded={chatOpen}
            title={chatOpen ? 'Hide chat transcript' : 'Open chat transcript'}
            className={`absolute bottom-3.5 right-3.5 sm:bottom-5 sm:right-5 z-20 h-12 w-12 sm:h-14 sm:w-14 rounded-full inline-flex items-center justify-center border shadow-xl transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-botanical-cream ${
              chatOpen
                ? 'bg-botanical-cream border-botanical-cream text-deep-forest hover:bg-light-text'
                : 'bg-deep-forest/90 border-mist-sage/45 text-botanical-cream hover:bg-dark-surface hover:border-botanical-cream/80 hover:scale-[1.04] active:scale-95 backdrop-blur-sm'
            }`}
          >
            {chatOpen ? (
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            ) : (
              <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6" />
            )}
            {unreadCount > 0 && (
              <span
                aria-label={`${unreadCount} unread ${unreadCount === 1 ? 'message' : 'messages'}`}
                className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-attn-coral text-white text-[11px] font-extrabold tabular-nums inline-flex items-center justify-center border border-deep-forest shadow-md"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </section>

        {/* Compact Bottom Command Bar — quick actions, contextual strips & input */}
        <section className="herba-command-bar shrink-0 rounded-[18px] border border-mist-sage/25 p-2.5 sm:p-3.5 flex flex-col gap-2 sm:gap-2.5">
          {pendingConfirmation && (
            <div className="shrink-0 rounded-xl border border-attn-coral bg-attn-coral/15 p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-light-text">
                <AlertTriangle className="w-4 h-4 text-attn-coral shrink-0" />
                <span>{pendingConfirmation.message}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancelAction}
                  className="px-3 py-1.5 rounded-lg bg-deep-forest border border-mist-sage/30 text-xs font-semibold text-mist-sage hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onConfirmAction}
                  className="px-3 py-1.5 rounded-lg bg-attn-coral text-xs font-bold text-white hover:bg-attn-coral/90 cursor-pointer"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}

          {/* Quick-Action Buttons (Scroll Wheel, Touch Swipe & < > Arrows) or Mobile Intro Mode Strip */}
          {!isIntro ? (
            <div className="shrink-0 flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => scrollQuickChips(-1)}
                disabled={!chipsScrollState.canLeft}
                aria-label="Scroll quick actions left"
                title="Scroll left"
                className="shrink-0 inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-mist-sage/25 bg-deep-forest/80 text-botanical-cream hover:bg-rich-moss hover:border-botanical-cream/50 disabled:opacity-30 disabled:cursor-default transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div
                ref={quickChipsRef}
                className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar touch-pan-x py-0.5"
              >
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => onSendMessage(chip.prompt)}
                    className="rounded-lg border border-mist-sage/25 bg-dark-surface/70 px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[11px] sm:text-xs font-medium text-botanical-cream hover:bg-rich-moss hover:border-botanical-cream/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => scrollQuickChips(1)}
                disabled={!chipsScrollState.canRight}
                aria-label="Scroll quick actions right"
                title="Scroll right"
                className="shrink-0 inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-mist-sage/25 bg-deep-forest/80 text-botanical-cream hover:bg-rich-moss hover:border-botanical-cream/50 disabled:opacity-30 disabled:cursor-default transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="lg:hidden shrink-0 flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenHandoffReview}
                className="flex-1 rounded-xl herba-gradient-btn py-1.5 px-3 text-xs font-bold text-deep-forest whitespace-nowrap cursor-pointer"
              >
                Review & Save Profile
              </button>
              <button
                type="button"
                onClick={onCancelIntroMode}
                className="rounded-xl border border-mist-sage/30 bg-deep-forest/70 py-1.5 px-3 text-xs font-semibold text-mist-sage whitespace-nowrap cursor-pointer"
              >
                Exit Intro
              </button>
            </div>
          )}

          {/* Attached Image Preview */}
          {attachedImg && (
            <div className="shrink-0 flex items-center gap-2 rounded-xl bg-deep-forest border border-sage-pine px-2.5 py-1">
              <img
                src={attachedImg.preview}
                alt="Scale screenshot preview"
                className="h-8 w-8 rounded-lg object-cover border border-mist-sage/30"
              />
              <span className="text-[11px] sm:text-xs text-botanical-cream flex-1 truncate">
                Scale screenshot attached — Vision extracts metrics on send
              </span>
              <button
                type="button"
                onClick={() => setAttachedImg(null)}
                className="p-1 text-mist-sage hover:text-white cursor-pointer"
                aria-label="Remove attached image"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Contextual Live Voice Control Strip — shown only when voice is active or connecting */}
          {(isVoiceActive || isVoiceConnecting) && (
            <div className="shrink-0 flex items-center justify-between gap-2 rounded-xl bg-deep-forest border border-sage-pine/45 px-3 py-1.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {isVoiceConnecting ? (
                  <Loader2 className="w-3.5 h-3.5 text-botanical-cream animate-spin shrink-0" />
                ) : (
                  <div
                    className="flex items-end gap-[2px] h-[18px] shrink-0"
                    aria-hidden="true"
                  >
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <span
                        key={idx}
                        ref={(el) => {
                          meterBarsRef.current[idx] = el;
                        }}
                        className={`w-[3px] rounded-full transition-[height] duration-75 ${
                          isMuted
                            ? 'bg-attn-coral/60'
                            : herbaState === 'speaking'
                            ? 'bg-botanical-cream'
                            : 'bg-sage-pine'
                        }`}
                        style={{ height: '4px' }}
                      />
                    ))}
                  </div>
                )}
                <span className="text-xs font-semibold text-botanical-cream truncate">
                  {voiceStatusLabel}
                </span>
              </div>

              {isVoiceActive && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                    title={isMuted ? 'Unmute microphone' : 'Mute microphone (Herba can still speak)'}
                    className={`h-8 px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      isMuted
                        ? 'bg-attn-coral/25 border-attn-coral text-light-text'
                        : 'bg-dark-surface/80 border-mist-sage/25 text-botanical-cream hover:bg-rich-moss'
                    }`}
                  >
                    {isMuted ? (
                      <MicOff className="w-3.5 h-3.5" />
                    ) : (
                      <Mic className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">{isMuted ? 'Unmute' : 'Mute Mic'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onInterrupt}
                    aria-label="Interrupt Herba"
                    title="Stop Herba speaking immediately and listen"
                    className={`h-8 px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      isHerbaBusy
                        ? 'bg-attn-coral/25 border-attn-coral text-light-text hover:bg-attn-coral/40'
                        : 'bg-dark-surface/70 border-mist-sage/20 text-mist-sage hover:text-botanical-cream hover:bg-rich-moss'
                    }`}
                  >
                    <Hand className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Interrupt</span>
                  </button>

                  <button
                    type="button"
                    onClick={onReconnectVoice}
                    aria-label="Reset voice connection"
                    title="Refresh voice session if audio stalls"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-mist-sage/20 bg-dark-surface/70 text-mist-sage hover:text-light-text hover:bg-rich-moss transition-colors cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Contextual Lecture Time Player Bar — shown only when a lecture is loading or active */}
          {activeLecture && (
            <div className="shrink-0 rounded-xl bg-deep-forest border border-botanical-cream/35 px-3 py-2 space-y-1.5">
              {activeLecture.status === 'loading' ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Loader2 className="w-3.5 h-3.5 text-botanical-cream animate-spin shrink-0" />
                    <span className="text-xs font-semibold text-botanical-cream truncate">
                      Preparing Lecture Time: {activeLecture.topic}...
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onStopLecture}
                    aria-label="Cancel lecture preparation"
                    className="h-7 px-2 inline-flex items-center justify-center rounded-lg border border-mist-sage/25 bg-dark-surface/80 text-[11px] font-semibold text-mist-sage hover:text-white cursor-pointer shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <GraduationCap className="w-4 h-4 text-botanical-cream shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-light-text truncate">
                          <span className="truncate">{activeLecture.title}</span>
                          <span className="text-[11px] font-semibold text-mist-sage shrink-0 tabular-nums">
                            · {activeLecture.currentIndex + 1}/{activeLecture.segments.length}
                          </span>
                        </div>
                        <div className="text-[11px] text-mist-sage truncate">
                          {activeLecture.status === 'completed'
                            ? 'Lecture complete'
                            : activeLecture.status === 'paused'
                            ? `Paused · ${activeLecture.segments[activeLecture.currentIndex]?.heading || ''}`
                            : activeLecture.segments[activeLecture.currentIndex]?.heading || activeLecture.category}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onJumpLectureSegment(activeLecture.currentIndex - 1)}
                        disabled={activeLecture.currentIndex <= 0}
                        aria-label="Previous lecture chapter"
                        title="Previous part"
                        className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-mist-sage/20 bg-dark-surface/70 text-botanical-cream hover:bg-rich-moss disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        <SkipBack className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={onToggleLecturePause}
                        aria-label={
                          activeLecture.status === 'playing'
                            ? 'Pause lecture'
                            : activeLecture.status === 'completed'
                            ? 'Replay lecture'
                            : 'Resume lecture'
                        }
                        title={
                          activeLecture.status === 'playing'
                            ? 'Pause lecture'
                            : activeLecture.status === 'completed'
                            ? 'Replay lecture from Part 1'
                            : 'Resume lecture'
                        }
                        className="h-8 px-2.5 inline-flex items-center justify-center gap-1 rounded-lg bg-botanical-cream text-deep-forest text-xs font-bold hover:bg-light-text cursor-pointer transition-colors"
                      >
                        {activeLecture.status === 'playing' ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                        <span className="hidden sm:inline">
                          {activeLecture.status === 'playing'
                            ? 'Pause'
                            : activeLecture.status === 'completed'
                            ? 'Replay'
                            : 'Resume'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onJumpLectureSegment(activeLecture.currentIndex + 1)}
                        disabled={activeLecture.currentIndex >= activeLecture.segments.length - 1}
                        aria-label="Next lecture chapter"
                        title="Next part"
                        className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-mist-sage/20 bg-dark-surface/70 text-botanical-cream hover:bg-rich-moss disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={onStopLecture}
                        aria-label="End Lecture Time"
                        title="End Lecture Time"
                        className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-attn-coral/40 bg-attn-coral/15 text-attn-coral hover:bg-attn-coral/30 hover:text-white cursor-pointer transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Interactive Chapter Progress Segments */}
                  <div className="flex items-center gap-1" role="group" aria-label="Lecture chapters">
                    {activeLecture.segments.map((seg, idx) => {
                      const isDone =
                        activeLecture.status === 'completed' || idx < activeLecture.currentIndex;
                      const isCurrent =
                        activeLecture.status !== 'completed' && idx === activeLecture.currentIndex;
                      return (
                        <button
                          key={seg.index}
                          type="button"
                          onClick={() => onJumpLectureSegment(idx)}
                          title={`Part ${seg.index}: ${seg.heading}`}
                          className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-botanical-cream'
                              : isDone
                              ? 'bg-sage-pine'
                              : 'bg-mist-sage/20 hover:bg-mist-sage/40'
                          }`}
                        />
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Command Input Bar — Clean, Context-Aware Single Row */}
          <form onSubmit={handleSubmit} className="shrink-0 flex items-center gap-1.5 sm:gap-2">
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
              className="h-10 w-10 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-mist-sage/25 bg-deep-forest/80 text-xs font-semibold text-botanical-cream hover:bg-dark-surface transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Attach body-composition scale screenshot for Vision extraction"
              aria-label="Attach image"
            >
              <Paperclip className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-mist-sage" />
              <span className="hidden md:inline">Attach Image</span>
            </button>

            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isIntro
                  ? "Type customer's response..."
                  : isVoiceActive
                  ? 'Speak naturally or type to Herba...'
                  : 'Ask Herba by text or voice...'
              }
              className="flex-1 min-w-0 h-10 rounded-xl border border-mist-sage/25 bg-deep-forest px-3 sm:px-3.5 text-sm text-light-text placeholder:text-mist-sage/65 focus:outline-none focus:border-botanical-cream"
            />

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onToggleSpeakResponses}
                aria-label={speakResponses ? 'Mute Herba speaker replies' : 'Enable Herba speaker replies'}
                title={speakResponses ? 'Herba voice replies: On (click to silence)' : 'Herba voice replies: Off (click to enable)'}
                className={`h-10 w-10 inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  speakResponses
                    ? 'border-mist-sage/25 bg-dark-surface/80 text-botanical-cream hover:bg-rich-moss'
                    : 'border-attn-coral/50 bg-attn-coral/15 text-attn-coral hover:bg-attn-coral/25'
                }`}
              >
                {speakResponses ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>

              {isHerbaBusy && !canSendInput ? (
                <button
                  type="button"
                  onClick={onInterrupt}
                  aria-label="Stop Herba response"
                  title="Stop current response or playback"
                  className="h-10 w-10 sm:w-auto sm:px-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-attn-coral text-xs font-bold text-white hover:bg-attn-coral/90 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span className="hidden sm:inline">Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!canSendInput}
                  aria-label="Send message"
                  className={`h-10 w-10 sm:w-auto sm:px-4 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                    canSendInput
                      ? 'bg-botanical-cream text-deep-forest hover:bg-light-text cursor-pointer'
                      : 'bg-botanical-cream/45 text-deep-forest/65 cursor-not-allowed'
                  }`}
                >
                  <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleVoice}
                aria-label={
                  isVoiceConnecting
                    ? 'Cancel voice connection'
                    : isVoiceActive
                    ? 'End voice session'
                    : 'Start voice session'
                }
                className={`h-10 w-10 sm:w-auto sm:px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  isVoiceActive
                    ? 'bg-attn-coral text-white hover:bg-attn-coral/90'
                    : isVoiceConnecting
                    ? 'bg-rich-moss text-botanical-cream border border-mist-sage/35 hover:bg-dark-surface'
                    : 'bg-sage-pine text-deep-forest hover:bg-mist-sage'
                }`}
              >
                {isVoiceConnecting ? (
                  <Loader2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 animate-spin" />
                ) : isVoiceActive ? (
                  <PhoneOff className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                ) : (
                  <Mic className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {isVoiceConnecting ? 'Connecting...' : isVoiceActive ? 'End Voice' : 'Start Voice'}
                </span>
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Desktop Right Coach Drawer */}
      <aside className="hidden lg:flex herba-coach-panel w-[274px] shrink-0 rounded-[18px] border border-botanical-cream/18 p-4 flex-col justify-between gap-4">
        {renderCoachPanelBody(false)}
      </aside>

      {/* Mobile Coach Bottom Sheet Drawer */}
      {mobileCoachOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-deep-forest/70 backdrop-blur-xs"
          onClick={() => setMobileCoachOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Coach summary and quick actions"
        >
          <div
            className="herba-coach-panel rounded-t-3xl border-t border-botanical-cream/25 px-4 pt-2.5 pb-6 max-h-[82dvh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-mist-sage/40 mx-auto mb-3" />
            {renderCoachPanelBody(true)}
          </div>
        </div>
      )}
    </div>
  );
};
