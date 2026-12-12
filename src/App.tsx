import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  Users,
  FileText,
  Clock,
  Sparkles,
  Settings,
  Shield,
  Lock,
  LogOut,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  auth,
  ensureLocalAuthPersistence,
  googleProvider,
  googleSwitchProvider,
} from './firebase';
import type {
  ActiveLecture,
  AvatarEmotion,
  BodyCompositionReading,
  CatalogProduct,
  CoachProfile,
  Customer,
  CustomerPhoto,
  CustomerSubTab,
  EngineSettings,
  FollowUp,
  HandoffDraft,
  HerbaDatabase,
  HerbaMemory,
  HerbaState,
  NavPage,
  PendingConfirmation,
  SavedReport,
  TranscriptEntry,
  VoiceSpotlightPayload,
} from './types';
import { createSeedDatabase, saveDatabase } from './services/storage';
import { mergeReadingsForDate, normalizeReadingDate } from './utils/readingUtils';
import {
  appendChatMessageCloud,
  clearChatMessagesCloud,
  completeFollowUpCloud,
  createCustomerCloud,
  createCustomerPhotoCloud,
  createCustomerPhotoIfMissingCloud,
  createFollowUpCloud,
  createFollowUpIfMissingCloud,
  createReadingCloud,
  createReadingIfMissingCloud,
  createSavedReportCloud,
  createSavedReportIfMissingCloud,
  deleteCustomerCascadeCloud,
  deleteCustomerPhotoCloud,
  deleteFollowUpCloud,
  deleteReadingCloud,
  deleteSavedReportCloud,
  loadCoachCloudWorkspace,
  MAX_CLOUD_CHAT_MESSAGES,
  saveHerbaMemoryCloud,
  seedStarterCustomersCloud,
  updateCoachProfileCloud,
  updateCoachSettingsCloud,
  updateCustomerCloud,
  upsertCustomProductCloud,
  upsertCustomerCloud,
} from './services/firestoreSync';
import { getCoachDashboardSummary } from './services/progressService';
import { createEmptyHandoffDraft, mergeExtractedIntake } from './services/handoffService';
import { getAllProducts, getCatalogCategories } from './services/catalogService';
import {
  HerbaApiError,
  askHerbaBrain,
  buildProactiveBriefing,
  buildSystemPrompt,
  executeHerbaTool,
  extractReadingFromImage,
  parseDirectLectureCommand,
  type ToolExecutionContext,
} from './services/herbaBrain';
import {
  HerbaVoiceEngine,
  getStoredDeviceMicId,
  getStoredDeviceMicMode,
  resolveUseTvMicInput,
} from './services/voiceEngine';
import {
  HerbaBrandMark,
  detectDirectEmotionCommand,
  inferEmotion,
} from './components/HerbaAvatar';
import {
  CoachSignInScreen,
  CoachSignupOnboarding,
  type CoachRegistrationPayload,
} from './components/AuthGate';
import {
  AccountActivationScreen,
  AccountSuspendedScreen,
} from './components/AccountAccessGate';
import { AdminLiveToggleButton, SiteNotFoundScreen } from './components/SiteAccessControl';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  DEFAULT_404_MESSAGE,
  isAdminEmail,
  saveSiteAccessMessageCloud,
  setSiteAccessLiveCloud,
  subscribeSiteAccess,
} from './services/siteAccess';
import { getVoiceDisplayName } from './services/voicePersonas';
import {
  activateUserWithKeyCloud,
  ensureUserAccessRecordCloud,
  fetchUserAccessFromServer,
  subscribeUserAccess,
  validateActivationKeyCloud,
  type UserAccessRecord,
} from './services/activationService';
import {
  CustomerModal,
  FollowUpModal,
  HandoffReviewModal,
  ProductModal,
  ReadingModal,
} from './components/Modals';
import { CustomerPhotoStudioModal } from './components/CustomerPhotoStudioModal';
import {
  VoiceEmailDispatchModal,
  type VoiceEmailDraftPayload,
} from './components/VoiceEmailDispatchModal';
import {
  VoiceWhatsAppDispatchModal,
  type VoiceWhatsAppDraftPayload,
} from './components/VoiceWhatsAppDispatchModal';
import { VoiceSpotlightOverlay } from './components/VoiceSpotlightOverlay';
import { HomePage } from './pages/HomePage';
import { CustomersPage } from './pages/CustomersPage';
import { ReportsPage } from './pages/ReportsPage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { ProductsPage } from './pages/ProductsPage';
import { SettingsPage } from './pages/SettingsPage';

const NAV_ITEMS: Array<{ id: NavPage; label: string; shortLabel: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'customers', label: 'Customers', shortLabel: 'Clients', icon: Users },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: FileText },
  { id: 'followups', label: 'Follow-ups', shortLabel: 'Follow', icon: Clock },
  { id: 'products', label: 'Products', shortLabel: 'Catalog', icon: Sparkles },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const EMPTY_MEMORY: HerbaMemory = {
  coachingStyleNotes: '',
  rememberedFacts: [],
  lastSessionSummary: '',
  lastActiveCustomerId: '',
};

interface CachedLecturePayload {
  key: string;
  title: string;
  category: string;
  estimatedMinutes: number;
  disclaimer: string | null;
  segments: ActiveLecture['segments'];
  cachedAt: number;
}

const LECTURE_CACHE_KEY = 'herbaraj_lecture_cache_v1';
const MAX_CACHED_LECTURES = 12;

function buildLectureCacheKey(topic: string, duration: number, language: string): string {
  const normTopic = topic
    .toLowerCase()
    .replace(/[^a-z0-9\u0B80-\u0BFF]+/g, ' ')
    .trim();
  return `${normTopic}|${duration}|${language || 'auto'}`;
}

function getCachedLecture(topic: string, duration: number, language: string): CachedLecturePayload | null {
  try {
    const raw = window.localStorage.getItem(LECTURE_CACHE_KEY);
    if (!raw) return null;
    const list = JSON.parse(raw) as CachedLecturePayload[];
    if (!Array.isArray(list)) return null;
    const key = buildLectureCacheKey(topic, duration, language);
    return list.find((item) => item.key === key && Array.isArray(item.segments) && item.segments.length > 0) || null;
  } catch {
    return null;
  }
}

function saveCachedLecture(entry: CachedLecturePayload): void {
  try {
    const raw = window.localStorage.getItem(LECTURE_CACHE_KEY);
    const existing = raw ? (JSON.parse(raw) as CachedLecturePayload[]) : [];
    const filtered = Array.isArray(existing) ? existing.filter((i) => i.key !== entry.key) : [];
    const next = [entry, ...filtered].slice(0, MAX_CACHED_LECTURES);
    window.localStorage.setItem(LECTURE_CACHE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  // Firebase Coach Auth & Cloud Workspace State
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const authUserRef = useRef<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [forceGoogleAccountPicker, setForceGoogleAccountPicker] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [memory, setMemory] = useState<HerbaMemory>(EMPTY_MEMORY);
  const memoryRef = useRef<HerbaMemory>(EMPTY_MEMORY);

  // Global Admin Live / 404 Site Access Gate
  const [siteAccessReady, setSiteAccessReady] = useState(false);
  const [siteLive, setSiteLive] = useState(true);
  const siteLiveRef = useRef(true);
  siteLiveRef.current = siteLive;
  const [site404Message, setSite404Message] = useState(DEFAULT_404_MESSAGE);
  const site404MessageRef = useRef(DEFAULT_404_MESSAGE);
  site404MessageRef.current = site404Message;
  const [siteToggleBusy, setSiteToggleBusy] = useState(false);
  const [siteToggleError, setSiteToggleError] = useState<string | null>(null);
  const [showAdminSignInFrom404, setShowAdminSignInFrom404] = useState(false);
  const hydratedUidRef = useRef<string | null>(null);

  // Per-User Activation Key, Dynamic Admin Role & Suspension State
  const [userAccess, setUserAccess] = useState<UserAccessRecord | null>(null);
  const [userAccessReady, setUserAccessReady] = useState(false);
  const [activatingAccess, setActivatingAccess] = useState(false);
  const pendingSignupKeyRef = useRef<string | null>(null);

  const isBootstrapAdmin = useMemo(() => isAdminEmail(authUser?.email), [authUser?.email]);
  // Strictly bind userAccess to the currently signed-in authUser.uid so stale access from a previous session can never leak
  const scopedUserAccess = useMemo(
    () => (authUser && userAccess && userAccess.uid === authUser.uid ? userAccess : null),
    [authUser, userAccess]
  );
  const isAdminUser = useMemo(
    () =>
      isBootstrapAdmin ||
      (scopedUserAccess?.status === 'active' && scopedUserAccess?.role === 'admin'),
    [isBootstrapAdmin, scopedUserAccess]
  );
  const isAdminUserRef = useRef(false);
  isAdminUserRef.current = isAdminUser;

  const isAccountSuspended = useMemo(
    () => Boolean(authUser) && !isBootstrapAdmin && scopedUserAccess?.status === 'suspended',
    [authUser, isBootstrapAdmin, scopedUserAccess]
  );
  const isAccountActive = useMemo(
    () => Boolean(authUser) && (isBootstrapAdmin || scopedUserAccess?.status === 'active'),
    [authUser, isBootstrapAdmin, scopedUserAccess]
  );
  const canAccessApp = siteLive || isAdminUser;

  const [db, setDb] = useState<HerbaDatabase | null>(null);
  const dbRef = useRef<HerbaDatabase | null>(null);

  const [activePage, setActivePage] = useState<NavPage>('home');
  const [adminUsersFocusNonce, setAdminUsersFocusNonce] = useState(0);
  const [customerSubTab, setCustomerSubTab] = useState<CustomerSubTab>('directory');
  const [workspaceMode, setWorkspaceMode] = useState<'Assistant Mode' | 'Coach Mode'>('Assistant Mode');
  const [activeCustomerId, setActiveCustomerId] = useState<string>('');
  const activeCustomerIdRef = useRef<string>('');
  activeCustomerIdRef.current = activeCustomerId;

  const navigateTo = useCallback((page: NavPage, subTab?: CustomerSubTab) => {
    setActivePage(page);
    if (page === 'customers' && subTab) {
      setCustomerSubTab(subTab);
    }
  }, []);

  // Assistant state
  const [herbaState, setHerbaState] = useState<HerbaState>('idle');
  const [statusDetail, setStatusDetail] = useState('');
  const [avatarEmotion, setAvatarEmotion] = useState<AvatarEmotion>('neutral');
  const [avatarEmotionNonce, setAvatarEmotionNonce] = useState(0);
  const emotionResetTimerRef = useRef<number | null>(null);
  const explicitEmotionUntilRef = useRef<number>(0);

  const triggerAvatarEmotion = useCallback(
    (rawEmotion: AvatarEmotion, durationMs = 5800, isExplicit = false) => {
      // Strict guardrail: never use laugh during Customer Introduction Mode
      const safeEmotion: AvatarEmotion =
        handoffRef.current?.active && rawEmotion === 'laugh' ? 'smile' : rawEmotion;

      if (emotionResetTimerRef.current) {
        window.clearTimeout(emotionResetTimerRef.current);
        emotionResetTimerRef.current = null;
      }

      setAvatarEmotion(safeEmotion);
      setAvatarEmotionNonce((n) => n + 1);

      if (isExplicit && safeEmotion !== 'neutral') {
        explicitEmotionUntilRef.current = Date.now() + durationMs;
      }

      if (safeEmotion !== 'neutral') {
        emotionResetTimerRef.current = window.setTimeout(() => {
          setAvatarEmotion('neutral');
          emotionResetTimerRef.current = null;
        }, durationMs);
      }
    },
    []
  );

  useEffect(() => {
    return () => {
      if (emotionResetTimerRef.current) {
        window.clearTimeout(emotionResetTimerRef.current);
      }
    };
  }, []);

  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const transcriptRef = useRef<TranscriptEntry[]>([]);
  transcriptRef.current = transcript;
  const cloudMessageIdsRef = useRef<string[]>([]);

  const persistChatMessageWithPrune = useCallback((uid: string, entry: TranscriptEntry) => {
    void appendChatMessageCloud(uid, entry).catch((err) =>
      console.error('[HerbaRAJ appendChatMessageCloud]', err)
    );
    const nextIds = [...cloudMessageIdsRef.current, entry.id];
    if (nextIds.length > MAX_CLOUD_CHAT_MESSAGES) {
      const excessIds = nextIds.slice(0, nextIds.length - MAX_CLOUD_CHAT_MESSAGES);
      cloudMessageIdsRef.current = nextIds.slice(-MAX_CLOUD_CHAT_MESSAGES);
      void clearChatMessagesCloud(uid, excessIds).catch((err) =>
        console.error('[HerbaRAJ auto-prune chat messages]', err)
      );
    } else {
      cloudMessageIdsRef.current = nextIds;
    }
  }, []);
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [isVoiceConnecting, setIsVoiceConnecting] = useState(false);
  const [voiceMode, setVoiceMode] = useState<'off' | 'live' | 'webspeech'>('off');
  const [isMuted, setIsMuted] = useState(false);

  // Lecture Time Mode (token- and TTS-credit-optimized chapter player)
  const [activeLecture, setActiveLecture] = useState<ActiveLecture | null>(null);
  const activeLectureRef = useRef<ActiveLecture | null>(null);
  activeLectureRef.current = activeLecture;
  const lectureRunIdRef = useRef<number>(0);
  const awaitingLectureTopicRef = useRef<boolean>(false);

  // Privacy-locked Customer Introduction Mode
  const [handoffDraft, setHandoffDraft] = useState<HandoffDraft | null>(null);
  const handoffRef = useRef<HandoffDraft | null>(null);
  handoffRef.current = handoffDraft;
  const [showHandoffReviewModal, setShowHandoffReviewModal] = useState(false);

  // Modals
  const [customerModal, setCustomerModal] = useState<{ open: boolean; editing: Customer | null }>({
    open: false,
    editing: null,
  });
  const [readingModal, setReadingModal] = useState<{
    open: boolean;
    customer: Customer | null;
    prefill: Partial<BodyCompositionReading> | null;
  }>({ open: false, customer: null, prefill: null });
  const [productModal, setProductModal] = useState<{ open: boolean; editing: CatalogProduct | null }>({
    open: false,
    editing: null,
  });
  const [followUpModal, setFollowUpModal] = useState<{ open: boolean; customerId?: string }>({
    open: false,
  });
  const [photoStudioCustomer, setPhotoStudioCustomer] = useState<Customer | null>(null);
  const [voiceEmailDraft, setVoiceEmailDraft] = useState<VoiceEmailDraftPayload | null>(null);
  const [voiceWhatsAppDraft, setVoiceWhatsAppDraft] = useState<VoiceWhatsAppDraftPayload | null>(null);
  const [voiceSpotlight, setVoiceSpotlight] = useState<VoiceSpotlightPayload | null>(null);
  const applySettingsRef = useRef<((nextSettings: EngineSettings) => void) | null>(null);
  const [reportVoiceOverride, setReportVoiceOverride] = useState<{
    reportType?: 'summary' | 'certificate';
    coachNote?: string;
    nonce: number;
  } | null>(null);

  // Conversation history & abort controller
  const chatHistoryRef = useRef<Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>>([]);
  const liveUserTurnBufferRef = useRef<string>('');
  const liveTurnEmotionAppliedRef = useRef<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);
  const voiceRef = useRef<HerbaVoiceEngine | null>(null);
  const fallbackAudioLevelRef = useRef<number>(0);

  // Keep dbRef synced immediately & cache locally so sequential tool updates never read stale state
  const updateDb = useCallback((updater: (prev: HerbaDatabase) => HerbaDatabase) => {
    const current = dbRef.current;
    if (current) {
      const next = updater(current);
      dbRef.current = next;
      setDb(next);
      void saveDatabase(next);
      return;
    }
    setDb((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      dbRef.current = next;
      void saveDatabase(next);
      return next;
    });
  }, []);

  const handleUpdateMemory = useCallback((nextMemory: HerbaMemory) => {
    memoryRef.current = nextMemory;
    setMemory(nextMemory);
    const uid = authUserRef.current?.uid;
    if (uid) {
      void saveHerbaMemoryCloud(uid, nextMemory).catch((err) =>
        console.error('[HerbaRAJ cloud memory sync]', err)
      );
    }
  }, []);

  const formatAuthError = (err: unknown): string => {
    let raw = err instanceof Error ? err.message : String(err || 'Authentication failed.');
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
        raw = parsed.error;
      }
    } catch {
      // not JSON
    }
    if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
      return 'Incorrect email or password. Please try again or click Forgot password.';
    }
    if (raw.includes('auth/user-not-found')) {
      return 'No coach account found with that email. Switch to "New Coach Sign Up" to register.';
    }
    if (raw.includes('auth/email-already-in-use')) {
      return 'An account with this email already exists. Switch to "Coach Sign In" to log in.';
    }
    if (raw.includes('auth/weak-password')) {
      return 'Password is too weak. Please use at least 6 characters.';
    }
    if (raw.includes('auth/invalid-email')) {
      return 'Please enter a valid email address.';
    }
    if (raw.includes('auth/too-many-requests')) {
      return 'Too many attempts. Please wait a minute and try again.';
    }
    if (raw.includes('auth/popup-blocked')) {
      return 'Sign-in popup was blocked by the browser. Please allow popups for this site or use Email/Password sign-in.';
    }
    if (raw.includes('auth/popup-closed-by-user') || raw.includes('auth/cancelled-popup-request')) {
      return 'Google sign-in popup was closed before finishing. Click the button again to sign in.';
    }
    if (raw.includes('auth/network-request-failed')) {
      return 'Network error while connecting to Firebase Authentication. Please check your connection and retry.';
    }
    return raw;
  };

  const hydrateCloudWorkspace = useCallback(async (user: User): Promise<void> => {
    setAuthError(null);
    const loaded = await loadCoachCloudWorkspace({
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || '',
    });

    dbRef.current = loaded.db;
    setDb(loaded.db);
    void saveDatabase(loaded.db);

    memoryRef.current = loaded.memory;
    setMemory(loaded.memory);

    const preferredCustId =
      loaded.memory.lastActiveCustomerId &&
      loaded.db.customers.some((c) => c.id === loaded.memory.lastActiveCustomerId)
        ? loaded.memory.lastActiveCustomerId
        : loaded.db.customers[0]?.id || '';
    setActiveCustomerId(preferredCustId);
    activeCustomerIdRef.current = preferredCustId;

    if (loaded.messages.length > 0) {
      cloudMessageIdsRef.current = loaded.messages.map((m) => m.id);
      setTranscript(loaded.messages.slice(-MAX_CLOUD_CHAT_MESSAGES));
      chatHistoryRef.current = loaded.messages
        .filter((m) => m.role === 'user' || m.role === 'herba')
        .slice(-12)
        .map((m) => ({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.text }],
        }));
    } else {
      cloudMessageIdsRef.current = [];
      const greeting = buildProactiveBriefing(loaded.db);
      setTranscript([
        {
          id: 'welcome-1',
          role: 'herba',
          text: greeting,
          timestamp: new Date().toISOString(),
        },
      ]);
      chatHistoryRef.current = [];
    }

    setNeedsOnboarding(loaded.isNewCoach);
  }, []);

  // Subscribe in real time to Admin Live / 404 global access flag
  useEffect(() => {
    const unsub = subscribeSiteAccess(
      (next) => {
        setSiteLive(next.isLive);
        siteLiveRef.current = next.isLive;
        setSite404Message(next.message);
        site404MessageRef.current = next.message;
        setSiteAccessReady(true);
        if (next.isLive) {
          setShowAdminSignInFrom404(false);
        }
      },
      () => {
        setSiteAccessReady(true);
      }
    );
    return () => unsub();
  }, []);

  // Subscribe in real time to signed-in user's /userAccess/{uid} record (activation, role, suspension)
  useEffect(() => {
    if (!authUser) {
      setUserAccess(null);
      setUserAccessReady(true);
      return;
    }

    setUserAccessReady(false);
    const uid = authUser.uid;
    const email = authUser.email || '';
    const displayName = authUser.displayName || '';

    if (!pendingSignupKeyRef.current) {
      void ensureUserAccessRecordCloud({ uid, email, displayName }).catch((err) =>
        console.error('[HerbaRAJ ensureUserAccessRecordCloud]', err)
      );
    }

    const unsub = subscribeUserAccess(
      uid,
      email,
      displayName,
      (record) => {
        setUserAccess(record);
        setUserAccessReady(true);
        if (record?.status === 'active' && record.role === 'admin') {
          setShowAdminSignInFrom404(false);
        }
      },
      () => {
        setUserAccessReady(true);
      }
    );

    return () => unsub();
  }, [authUser]);

  // Immediately terminate active voice/lecture sessions if access is revoked (404 mode, suspended, or pending activation)
  useEffect(() => {
    if (!siteAccessReady) return;
    const accessRevoked = !canAccessApp || (Boolean(authUser) && userAccessReady && (!isAccountActive || isAccountSuspended));
    if (!accessRevoked) return;
    abortRef.current?.abort();
    lectureRunIdRef.current += 1;
    awaitingLectureTopicRef.current = false;
    activeLectureRef.current = null;
    setActiveLecture(null);
    voiceRef.current?.stopAll();
    setIsVoiceActive(false);
    setIsVoiceConnecting(false);
    setVoiceMode('off');
    setIsMuted(false);
  }, [siteAccessReady, canAccessApp, authUser, userAccessReady, isAccountActive, isAccountSuspended]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    let active = true;
    let unsub: (() => void) | null = null;

    void (async () => {
      await auth.authStateReady();
      if (!active) return;

      unsub = onAuthStateChanged(auth, (user) => {
        if (!active) return;
        if (!user) {
          lectureRunIdRef.current += 1;
          awaitingLectureTopicRef.current = false;
          activeLectureRef.current = null;
          setActiveLecture(null);
          voiceRef.current?.stopAll();
          setIsVoiceActive(false);
          setIsVoiceConnecting(false);
          setVoiceMode('off');
          authUserRef.current = null;
          hydratedUidRef.current = null;
          setAuthUser(null);
          setUserAccess(null);
          setUserAccessReady(true);
          dbRef.current = null;
          setDb(null);
          memoryRef.current = EMPTY_MEMORY;
          setMemory(EMPTY_MEMORY);
          setNeedsOnboarding(false);
          setTranscript([]);
          cloudMessageIdsRef.current = [];
          chatHistoryRef.current = [];
          setAuthReady(true);
          return;
        }

        const prevUid = authUserRef.current?.uid || null;
        if (hydratedUidRef.current && hydratedUidRef.current !== user.uid) {
          hydratedUidRef.current = null;
          dbRef.current = null;
          setDb(null);
        }
        if (prevUid !== user.uid) {
          setUserAccess(null);
          setUserAccessReady(false);
        }
        authUserRef.current = user;
        setAuthUser(user);
        setAuthError(null);
        setAuthNotice(null);
        setForceGoogleAccountPicker(false);
        if (isAdminEmail(user.email)) {
          setShowAdminSignInFrom404(false);
        }
        setAuthReady(true);
      });
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, []);

  // Hydrate coach cloud workspace ONLY after auth, site access, and account activation allow entry
  useEffect(() => {
    if (
      !authReady ||
      !siteAccessReady ||
      !userAccessReady ||
      activatingAccess ||
      !authUser ||
      !canAccessApp ||
      !isAccountActive ||
      isAccountSuspended
    ) {
      return;
    }
    if (hydratedUidRef.current === authUser.uid && dbRef.current) return;

    let cancelled = false;
    void (async () => {
      try {
        await hydrateCloudWorkspace(authUser);
        if (!cancelled) {
          hydratedUidRef.current = authUser.uid;
        }
      } catch (err) {
        if (cancelled) return;
        const formatted = formatAuthError(err);
        // If workspace read was denied by Firestore, re-verify activation status from server so unactivated accounts are prompted for their key instead of seeing a raw permission error
        if (formatted.toLowerCase().includes('permission') && !isAdminEmail(authUser.email)) {
          const freshAccess = await fetchUserAccessFromServer(
            authUser.uid,
            authUser.email || '',
            authUser.displayName || ''
          );
          if (!cancelled && freshAccess?.status !== 'active') {
            setUserAccess(freshAccess);
            setAuthError(null);
            return;
          }
        }
        setAuthError(formatted);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    authReady,
    siteAccessReady,
    userAccessReady,
    activatingAccess,
    authUser,
    canAccessApp,
    isAccountActive,
    isAccountSuspended,
    hydrateCloudWorkspace,
  ]);

  const handleSetSiteLive = useCallback(async (nextLive: boolean) => {
    const user = authUserRef.current;
    if (!user || !isAdminUserRef.current) return;
    setSiteToggleBusy(true);
    setSiteToggleError(null);
    try {
      await setSiteAccessLiveCloud(nextLive, user.uid, site404MessageRef.current);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update site status.';
      const friendly = msg.toLowerCase().includes('permission')
        ? 'Admin permission required to toggle Live / 404.'
        : 'Could not update site status. Try again.';
      setSiteToggleError(friendly);
      throw new Error(friendly);
    } finally {
      setSiteToggleBusy(false);
    }
  }, []);

  const handleSaveSite404Message = useCallback(async (nextMessage: string) => {
    const user = authUserRef.current;
    if (!user || !isAdminUserRef.current) return;
    try {
      const saved = await saveSiteAccessMessageCloud(
        nextMessage,
        siteLiveRef.current,
        user.uid
      );
      setSite404Message(saved);
      site404MessageRef.current = saved;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save 404 message.';
      throw new Error(
        msg.toLowerCase().includes('permission')
          ? 'Admin permission required to update the 404 message.'
          : 'Could not save 404 screen message. Try again.'
      );
    }
  }, []);

  const handleApplyActivationKey = useCallback(async (rawKey: string) => {
    const user = authUserRef.current;
    if (!user) {
      throw new Error('Please sign in first to activate your account.');
    }
    await user.getIdToken(true);
    const res = await activateUserWithKeyCloud({
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || '',
      rawKey,
    });
    const confirmed = await fetchUserAccessFromServer(
      user.uid,
      user.email || '',
      user.displayName || ''
    );
    if (confirmed) {
      setUserAccess(confirmed);
      setUserAccessReady(true);
    }
    return res;
  }, []);

  const handleSignInWithGoogle = async () => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await ensureLocalAuthPersistence();
      const provider = forceGoogleAccountPicker ? googleSwitchProvider : googleProvider;
      await signInWithPopup(auth, provider);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignInWithEmail = async (email: string, password: string) => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await ensureLocalAuthPersistence();
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCompleteRegistration = async (payload: CoachRegistrationPayload) => {
    setAuthBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      // Re-verify activation key right before creating any Firebase Auth account
      const keyCheck = await validateActivationKeyCloud(payload.activationKey);
      if (!keyCheck.valid) {
        throw new Error(
          keyCheck.error || 'A valid 6-character activation key is required to create an account.'
        );
      }

      pendingSignupKeyRef.current = keyCheck.code;
      setActivatingAccess(true);
      await ensureLocalAuthPersistence();

      let createdUser: User;
      if (payload.method === 'email') {
        const cred = await createUserWithEmailAndPassword(
          auth,
          payload.email,
          payload.password || ''
        );
        if (payload.profile.name.trim()) {
          await updateProfile(cred.user, { displayName: payload.profile.name.trim() });
        }
        createdUser = cred.user;
      } else {
        const cred = await signInWithPopup(auth, googleSwitchProvider);
        createdUser = cred.user;
      }

      const resolvedEmail = createdUser.email || payload.email;
      const resolvedName =
        payload.profile.name.trim() ||
        createdUser.displayName ||
        resolvedEmail.split('@')[0] ||
        'Coach';

      await createdUser.getIdToken(true);
      await activateUserWithKeyCloud({
        uid: createdUser.uid,
        email: resolvedEmail,
        displayName: resolvedName,
        rawKey: keyCheck.code,
      });

      const confirmed = await fetchUserAccessFromServer(
        createdUser.uid,
        resolvedEmail,
        resolvedName
      );
      if (confirmed) {
        setUserAccess(confirmed);
        setUserAccessReady(true);
      }

      const canEnterNow =
        siteLiveRef.current || confirmed?.role === 'admin' || isAdminEmail(resolvedEmail);

      if (canEnterNow) {
        // Initialize workspace and immediately persist the Coach Record entered on Step 2
        const loaded = await loadCoachCloudWorkspace({
          uid: createdUser.uid,
          email: resolvedEmail,
          displayName: resolvedName,
        });

        const fullProfile: CoachProfile = {
          ...loaded.db.coach,
          ...payload.profile,
          name: resolvedName,
          email: resolvedEmail,
          profileCompleted: true,
        };

        const speechLanguage: EngineSettings['speechLanguage'] =
          fullProfile.preferredLanguage === 'ta' || fullProfile.preferredLanguage === 'ta-IN'
            ? 'ta-IN'
            : fullProfile.preferredLanguage === 'tanglish'
            ? 'tanglish'
            : fullProfile.preferredLanguage === 'en-US'
            ? 'en-US'
            : 'en-IN';

        const nextSettings: EngineSettings = {
          ...loaded.db.settings,
          speechLanguage,
        };

        await updateCoachProfileCloud(createdUser.uid, fullProfile);
        await updateCoachSettingsCloud(createdUser.uid, nextSettings);

        const nextMemory: HerbaMemory = {
          ...loaded.memory,
          coachingStyleNotes: payload.styleNotes,
        };
        await saveHerbaMemoryCloud(createdUser.uid, nextMemory);
        memoryRef.current = nextMemory;
        setMemory(nextMemory);

        let seededCustomers = loaded.db.customers;
        let seededReadings = loaded.db.readings;
        let seededFollowUps = loaded.db.followUps;

        if (payload.seedSampleData && loaded.db.customers.length === 0) {
          const seed = await seedStarterCustomersCloud(createdUser.uid);
          seededCustomers = seed.customers;
          seededReadings = seed.readings;
          seededFollowUps = seed.followUps;
        }

        const updatedDb: HerbaDatabase = {
          ...loaded.db,
          coach: fullProfile,
          settings: nextSettings,
          customers: seededCustomers,
          readings: seededReadings,
          followUps: seededFollowUps,
        };

        dbRef.current = updatedDb;
        setDb(updatedDb);
        void saveDatabase(updatedDb);
        hydratedUidRef.current = createdUser.uid;
        setActiveCustomerId(updatedDb.customers[0]?.id || '');
        activeCustomerIdRef.current = updatedDb.customers[0]?.id || '';

        const greeting = buildProactiveBriefing(updatedDb);
        cloudMessageIdsRef.current = [];
        chatHistoryRef.current = [];
        setTranscript([
          {
            id: `welcome-${Date.now()}`,
            role: 'herba',
            text: greeting,
            timestamp: new Date().toISOString(),
          },
        ]);
        setNeedsOnboarding(false);
        setActivePage('home');
      }
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      pendingSignupKeyRef.current = null;
      setActivatingAccess(false);
      setAuthBusy(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      setAuthError(formatAuthError(err));
      throw err;
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    lectureRunIdRef.current += 1;
    awaitingLectureTopicRef.current = false;
    activeLectureRef.current = null;
    setActiveLecture(null);
    voiceRef.current?.stopAll();
    setIsVoiceActive(false);
    setIsVoiceConnecting(false);
    setVoiceMode('off');
    setActivePage('home');
    setAuthError(null);
    setAuthNotice(null);
    await signOut(auth);
  };

  const handleSwitchAccount = async () => {
    lectureRunIdRef.current += 1;
    awaitingLectureTopicRef.current = false;
    activeLectureRef.current = null;
    setActiveLecture(null);
    voiceRef.current?.stopAll();
    setIsVoiceActive(false);
    setIsVoiceConnecting(false);
    setVoiceMode('off');
    setActivePage('home');
    setAuthError(null);
    setForceGoogleAccountPicker(true);
    setAuthNotice('Signed out. Choose another Email/Password or Google coach account below.');
    await signOut(auth);
  };

  const handleCompleteOnboarding = async (
    profile: CoachProfile,
    styleNotes: string,
    seedSampleData: boolean
  ) => {
    const uid = authUserRef.current?.uid;
    const currentDb = dbRef.current;
    if (!uid || !currentDb) return;

    const speechLanguage: EngineSettings['speechLanguage'] =
      profile.preferredLanguage === 'ta' || profile.preferredLanguage === 'ta-IN'
        ? 'ta-IN'
        : profile.preferredLanguage === 'tanglish'
        ? 'tanglish'
        : profile.preferredLanguage === 'en-US'
        ? 'en-US'
        : 'en-IN';

    const nextSettings: EngineSettings = {
      ...currentDb.settings,
      speechLanguage,
    };

    await updateCoachProfileCloud(uid, { ...profile, profileCompleted: true });
    await updateCoachSettingsCloud(uid, nextSettings);

    const nextMemory: HerbaMemory = {
      ...memoryRef.current,
      coachingStyleNotes: styleNotes,
    };
    await saveHerbaMemoryCloud(uid, nextMemory);
    memoryRef.current = nextMemory;
    setMemory(nextMemory);

    let seededCustomers = currentDb.customers;
    let seededReadings = currentDb.readings;
    let seededFollowUps = currentDb.followUps;

    if (seedSampleData && currentDb.customers.length === 0) {
      const seed = await seedStarterCustomersCloud(uid);
      seededCustomers = seed.customers;
      seededReadings = seed.readings;
      seededFollowUps = seed.followUps;
    }

    const updatedDb: HerbaDatabase = {
      ...currentDb,
      coach: { ...profile, profileCompleted: true },
      settings: nextSettings,
      customers: seededCustomers,
      readings: seededReadings,
      followUps: seededFollowUps,
    };

    dbRef.current = updatedDb;
    setDb(updatedDb);
    void saveDatabase(updatedDb);
    setActiveCustomerId(updatedDb.customers[0]?.id || '');

    const greeting = buildProactiveBriefing(updatedDb);
    setTranscript([
      {
        id: `welcome-${Date.now()}`,
        role: 'herba',
        text: greeting,
        timestamp: new Date().toISOString(),
      },
    ]);
    setNeedsOnboarding(false);
  };

  // CRUD helpers used by both UI and AI tool calls (optimistic state + Firestore cloud sync)
  const addCustomer = useCallback(
    (data: Omit<Customer, 'id' | 'created_at' | 'updated_at'>): Customer => {
      const now = new Date().toISOString();
      const created: Customer = {
        ...data,
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: now,
        updated_at: now,
      };
      updateDb((prev) => ({ ...prev, customers: [created, ...prev.customers] }));
      setActiveCustomerId(created.id);
      const uid = authUserRef.current?.uid;
      if (uid) {
        void createCustomerCloud(uid, created).catch((err) =>
          console.error('[HerbaRAJ createCustomerCloud]', err)
        );
      }
      return created;
    },
    [updateDb]
  );

  const editCustomer = useCallback(
    (id: string, patch: Partial<Customer>): Customer | null => {
      let updated: Customer | null = null;
      const now = new Date().toISOString();
      const existing = dbRef.current?.customers.find((c) => c.id === id);
      if (existing) {
        updated = { ...existing, ...patch, updated_at: now };
      }
      updateDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => {
          if (c.id !== id) return c;
          const next = { ...c, ...patch, updated_at: now };
          updated = next;
          return next;
        }),
      }));
      const uid = authUserRef.current?.uid;
      if (uid && updated) {
        void updateCustomerCloud(uid, updated).catch((err) =>
          console.error('[HerbaRAJ updateCustomerCloud]', err)
        );
      }
      return updated;
    },
    [updateDb]
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      const snap = dbRef.current;
      const readingIds = snap ? snap.readings.filter((r) => r.customer_id === id).map((r) => r.id) : [];
      const followUpIds = snap ? snap.followUps.filter((f) => f.customer_id === id).map((f) => f.id) : [];
      const reportIds = snap ? snap.savedReports.filter((r) => r.customer_id === id).map((r) => r.id) : [];
      const photoIds = snap ? (snap.customerPhotos || []).filter((p) => p.customer_id === id).map((p) => p.id) : [];

      updateDb((prev) => {
        const remaining = prev.customers.filter((c) => c.id !== id);
        if (activeCustomerIdRef.current === id) {
          setActiveCustomerId(remaining[0]?.id || '');
        }
        return {
          ...prev,
          customers: remaining,
          readings: prev.readings.filter((r) => r.customer_id !== id),
          followUps: prev.followUps.filter((f) => f.customer_id !== id),
          savedReports: prev.savedReports.filter((r) => r.customer_id !== id),
          customerPhotos: (prev.customerPhotos || []).filter((p) => p.customer_id !== id),
        };
      });

      const uid = authUserRef.current?.uid;
      if (uid) {
        void deleteCustomerCascadeCloud(uid, id, readingIds, followUpIds, reportIds, photoIds).catch((err) =>
          console.error('[HerbaRAJ deleteCustomerCascadeCloud]', err)
        );
      }
    },
    [updateDb]
  );

  const addCustomerPhoto = useCallback(
    (data: Omit<CustomerPhoto, 'id' | 'created_at'>, replaceExistingType = false) => {
      const now = new Date().toISOString();
      const created: CustomerPhoto = {
        ...data,
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: now,
      };
      const existingToDelete = replaceExistingType
        ? (dbRef.current?.customerPhotos || [])
            .filter((p) => p.customer_id === data.customer_id && p.photo_type === data.photo_type)
            .map((p) => p.id)
        : [];

      updateDb((prev) => ({
        ...prev,
        customerPhotos: [
          created,
          ...(prev.customerPhotos || []).filter((p) => !existingToDelete.includes(p.id)),
        ],
      }));

      const uid = authUserRef.current?.uid;
      if (uid) {
        void createCustomerPhotoCloud(uid, created).catch((err) =>
          console.error('[HerbaRAJ createCustomerPhotoCloud]', err)
        );
        existingToDelete.forEach((oldId) => {
          void deleteCustomerPhotoCloud(uid, oldId).catch((err) =>
            console.error('[HerbaRAJ replace old photo]', err)
          );
        });
      }
    },
    [updateDb]
  );

  const deleteCustomerPhoto = useCallback(
    (photoId: string) => {
      updateDb((prev) => ({
        ...prev,
        customerPhotos: (prev.customerPhotos || []).filter((p) => p.id !== photoId),
      }));
      const uid = authUserRef.current?.uid;
      if (uid) {
        void deleteCustomerPhotoCloud(uid, photoId).catch((err) =>
          console.error('[HerbaRAJ deleteCustomerPhotoCloud]', err)
        );
      }
    },
    [updateDb]
  );

  const completeFollowUpById = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      updateDb((prev) => ({
        ...prev,
        followUps: prev.followUps.map((f) =>
          f.id === id ? { ...f, status: 'completed', completed_at: now } : f
        ),
      }));
      const uid = authUserRef.current?.uid;
      if (uid) {
        void completeFollowUpCloud(uid, id, now).catch((err) =>
          console.error('[HerbaRAJ completeFollowUpCloud]', err)
        );
      }
    },
    [updateDb]
  );

  const saveReportRecord = useCallback(
    (rep: Omit<SavedReport, 'id'>) => {
      const created: SavedReport = { ...rep, id: `rep-${Date.now()}` };
      updateDb((prev) => ({
        ...prev,
        savedReports: [created, ...prev.savedReports],
      }));
      const uid = authUserRef.current?.uid;
      if (uid) {
        void createSavedReportCloud(uid, created).catch((err) =>
          console.error('[HerbaRAJ createSavedReportCloud]', err)
        );
      }
    },
    [updateDb]
  );

  const addReading = useCallback(
    (data: Omit<BodyCompositionReading, 'id' | 'created_at'>): BodyCompositionReading => {
      const now = new Date().toISOString();
      const targetDate = normalizeReadingDate(data.measured_at);
      const currentReadings = dbRef.current?.readings || [];

      const sameDateReadings = currentReadings.filter(
        (r) =>
          r.customer_id === data.customer_id &&
          normalizeReadingDate(r.measured_at) === targetDate
      );
      const oldSameDateIds = sameDateReadings.map((r) => r.id);

      const newId = `read-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const created = mergeReadingsForDate(
        sameDateReadings,
        { ...data, measured_at: targetDate },
        newId,
        now
      );

      // Compute the latest weight for this customer across all readings after overwrite
      const remainingCustReadings = currentReadings.filter(
        (r) =>
          r.customer_id === data.customer_id &&
          normalizeReadingDate(r.measured_at) !== targetDate
      );
      const allCustReadingsAfter = [created, ...remainingCustReadings].sort(
        (a, b) =>
          b.measured_at.localeCompare(a.measured_at) || b.created_at.localeCompare(a.created_at)
      );
      const latestWeightReading = allCustReadingsAfter.find(
        (r) => typeof r.body_weight_kg === 'number' && Number.isFinite(r.body_weight_kg)
      );

      let updatedCust: Customer | null = null;
      const existingCust = dbRef.current?.customers.find((c) => c.id === data.customer_id);
      if (existingCust) {
        updatedCust = {
          ...existingCust,
          current_weight_kg:
            latestWeightReading?.body_weight_kg != null
              ? latestWeightReading.body_weight_kg
              : existingCust.current_weight_kg,
          updated_at: now,
        };
      }

      updateDb((prev) => {
        const nextReadings = [
          created,
          ...prev.readings.filter(
            (r) =>
              !(
                r.customer_id === data.customer_id &&
                normalizeReadingDate(r.measured_at) === targetDate
              )
          ),
        ].sort(
          (a, b) =>
            b.measured_at.localeCompare(a.measured_at) || b.created_at.localeCompare(a.created_at)
        );
        return {
          ...prev,
          readings: nextReadings,
          customers: prev.customers.map((c) =>
            c.id === data.customer_id
              ? {
                  ...c,
                  current_weight_kg:
                    latestWeightReading?.body_weight_kg != null
                      ? latestWeightReading.body_weight_kg
                      : c.current_weight_kg,
                  updated_at: now,
                }
              : c
          ),
        };
      });

      const uid = authUserRef.current?.uid;
      if (uid) {
        void (async () => {
          try {
            await createReadingCloud(uid, created);
            if (oldSameDateIds.length > 0) {
              await Promise.all(
                oldSameDateIds.map((oldId) =>
                  deleteReadingCloud(uid, oldId).catch((err) =>
                    console.error('[HerbaRAJ delete replaced reading]', err)
                  )
                )
              );
            }
          } catch (err) {
            console.error('[HerbaRAJ createReadingCloud]', err);
          }
        })();
        if (updatedCust) {
          void updateCustomerCloud(uid, updatedCust).catch((err) =>
            console.error('[HerbaRAJ updateCustomerCloud after reading]', err)
          );
        }
      }
      return created;
    },
    [updateDb]
  );

  const addFollowUp = useCallback(
    (data: Omit<FollowUp, 'id'>): FollowUp => {
      const now = new Date().toISOString();
      const created: FollowUp = {
        ...data,
        id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      let updatedCust: Customer | null = null;
      const existingCust = dbRef.current?.customers.find((c) => c.id === data.customer_id);
      if (existingCust) {
        updatedCust = { ...existingCust, next_follow_up_at: data.due_at, updated_at: now };
      }
      updateDb((prev) => ({
        ...prev,
        followUps: [created, ...prev.followUps],
        customers: prev.customers.map((c) =>
          c.id === data.customer_id
            ? { ...c, next_follow_up_at: data.due_at, updated_at: now }
            : c
        ),
      }));
      const uid = authUserRef.current?.uid;
      if (uid) {
        void createFollowUpCloud(uid, created).catch((err) =>
          console.error('[HerbaRAJ createFollowUpCloud]', err)
        );
        if (updatedCust) {
          void updateCustomerCloud(uid, updatedCust).catch((err) =>
            console.error('[HerbaRAJ updateCustomerCloud after followup]', err)
          );
        }
      }
      return created;
    },
    [updateDb]
  );

  const startIntroMode = useCallback((initialName = '') => {
    const draft = createEmptyHandoffDraft(initialName);
    setHandoffDraft(draft);
    setActivePage('home');
    chatHistoryRef.current = [];
    setTranscript([
      {
        id: `intro-${Date.now()}`,
        role: 'herba',
        text:
          initialName
            ? `Hello ${initialName}, welcome! Before I note down any wellness goals or details for your profile, is it okay with you if we record them for your coaching sessions?`
            : 'Hello and welcome! Before we get started, is it okay with you if I note down your name and wellness goals for your coaching sessions?',
        timestamp: new Date().toISOString(),
      },
    ]);
  }, []);

  const endIntroMode = useCallback((openModal: boolean) => {
    if (openModal && handoffRef.current) {
      setShowHandoffReviewModal(true);
    } else {
      setHandoffDraft(null);
      chatHistoryRef.current = [];
    }
  }, []);

  // Lecture Time Playback Orchestrator (on-demand 1-chapter TTS, zero wasted credits if stopped early)
  const playLectureFromIndex = useCallback(async (lecture: ActiveLecture, startIdx: number) => {
    const runId = ++lectureRunIdRef.current;

    for (let i = startIdx; i < lecture.segments.length; i++) {
      if (lectureRunIdRef.current !== runId) return;

      const seg = lecture.segments[i];
      const updatedState: ActiveLecture = {
        ...(activeLectureRef.current && activeLectureRef.current.id === lecture.id
          ? activeLectureRef.current
          : lecture),
        currentIndex: i,
        status: 'playing',
      };
      activeLectureRef.current = updatedState;
      setActiveLecture(updatedState);
      setAvatarEmotion(i === 0 ? 'excited' : 'caring');

      // Render chapter script in-memory only (do not bloat Firestore chat collection)
      const segEntryId = `${lecture.id}-seg-${i}`;
      const segText = `Part ${seg.index}/${lecture.segments.length} — ${seg.heading}\n${seg.spoken_script}${
        seg.takeaway ? `\nKey takeaway: ${seg.takeaway}` : ''
      }`;
      setTranscript((prev) => {
        if (prev.some((m) => m.id === segEntryId)) return prev;
        return [
          ...prev,
          {
            id: segEntryId,
            role: 'herba' as const,
            text: segText,
            timestamp: new Date().toISOString(),
          },
        ].slice(-MAX_CLOUD_CHAT_MESSAGES);
      });

      const currentSettings = dbRef.current?.settings;
      const completed = await voiceRef.current?.speakLectureSegment(seg.spoken_script, {
        voiceName: currentSettings?.voiceName || 'Zephyr',
        language: currentSettings?.speechLanguage || 'auto',
      });

      if (lectureRunIdRef.current !== runId || !completed) {
        return;
      }

      if (i + 1 < lecture.segments.length) {
        await new Promise((resolve) => window.setTimeout(resolve, 550));
        if (lectureRunIdRef.current !== runId) return;
      }
    }

    if (lectureRunIdRef.current !== runId) return;
    const finishedLecture: ActiveLecture = {
      ...(activeLectureRef.current && activeLectureRef.current.id === lecture.id
        ? activeLectureRef.current
        : lecture),
      currentIndex: Math.max(0, lecture.segments.length - 1),
      status: 'completed',
    };
    activeLectureRef.current = finishedLecture;
    setActiveLecture(finishedLecture);
    setHerbaState('completed');
    setStatusDetail('');
    setAvatarEmotion('happy');
    setTranscript((prev) =>
      [
        ...prev,
        {
          id: `${lecture.id}-done`,
          role: 'system' as const,
          text: `Lecture Time complete — "${lecture.title}". Ask any follow-up question or say "Lecture time" for a new topic.`,
          timestamp: new Date().toISOString(),
        },
      ].slice(-MAX_CLOUD_CHAT_MESSAGES)
    );
  }, []);

  const startLecture = useCallback(
    async (
      rawTopic: string,
      durationMinutes = 4
    ): Promise<{ ok: boolean; message: string; title?: string; segmentsCount?: number }> => {
      const cleanTopic = rawTopic.trim();
      if (!cleanTopic) {
        return {
          ok: false,
          message:
            'Please share a health, wellness, human body, organ, physique, first-aid, or lifestyle topic for Lecture Time.',
        };
      }

      const clampedDuration = Math.max(3, Math.min(5, Math.round(durationMinutes || 4)));
      lectureRunIdRef.current += 1;
      awaitingLectureTopicRef.current = false;
      abortRef.current?.abort();

      // Auto-pause Gemini Live WebSocket during Lecture Time so 0 real-time Live audio tokens are consumed
      const wasVoiceRunning = Boolean(voiceRef.current?.isVoiceRunning());
      if (wasVoiceRunning) {
        voiceRef.current?.stopAll();
        setIsVoiceActive(false);
        setIsVoiceConnecting(false);
        setVoiceMode('off');
        setIsMuted(false);
      } else {
        voiceRef.current?.stopPlaybackOnly();
      }
      voiceRef.current?.unlockAudio();
      setActivePage('home');

      const lectureId = `lec-${Date.now()}`;
      const loadingLecture: ActiveLecture = {
        id: lectureId,
        topic: cleanTopic,
        title: cleanTopic,
        category: 'Preparing chapters...',
        estimatedMinutes: clampedDuration,
        segments: [],
        currentIndex: 0,
        status: 'loading',
      };
      activeLectureRef.current = loadingLecture;
      setActiveLecture(loadingLecture);
      setHerbaState('thinking');
      setStatusDetail('Preparing lecture');

      if (wasVoiceRunning) {
        setTranscript((prev) =>
          [
            ...prev,
            {
              id: `lec-pause-live-${Date.now()}`,
              role: 'system' as const,
              text: 'Live mic paused during Lecture Time to save voice tokens. Tap Start Voice anytime after the lecture.',
              timestamp: new Date().toISOString(),
            },
          ].slice(-MAX_CLOUD_CHAT_MESSAGES)
        );
      }

      try {
        const currentDb = dbRef.current;
        const lectureLang = currentDb?.settings.speechLanguage || 'auto';

        // Check local lecture cache first so repeating recent topics costs 0 Gemini API calls
        const cached = getCachedLecture(cleanTopic, clampedDuration, lectureLang);
        if (cached) {
          const cachedLecture: ActiveLecture = {
            id: lectureId,
            topic: cleanTopic,
            title: cached.title,
            category: cached.category,
            estimatedMinutes: cached.estimatedMinutes,
            disclaimer: cached.disclaimer,
            segments: cached.segments,
            currentIndex: 0,
            status: 'playing',
            tokensUsed: 0,
          };
          activeLectureRef.current = cachedLecture;
          setActiveLecture(cachedLecture);
          setTranscript((prev) =>
            [
              ...prev,
              {
                id: `${lectureId}-outline`,
                role: 'herba' as const,
                text: `Lecture Time (Cached): ${cachedLecture.title} (${cachedLecture.category} · ~${cachedLecture.estimatedMinutes} min · ${cachedLecture.segments.length} parts)${
                  cachedLecture.disclaimer ? `\nNote: ${cachedLecture.disclaimer}` : ''
                }\nChapters: ${cachedLecture.segments.map((s) => `${s.index}. ${s.heading}`).join(' · ')}`,
                timestamp: new Date().toISOString(),
                toolsUsed: ['start_lecture_time'],
              },
            ].slice(-MAX_CLOUD_CHAT_MESSAGES)
          );
          void playLectureFromIndex(cachedLecture, 0);
          return {
            ok: true,
            message: `Started Lecture Time on ${cachedLecture.title} from local cache.`,
            title: cachedLecture.title,
            segmentsCount: cachedLecture.segments.length,
          };
        }

        const res = await fetch('/api/herba/lecture', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: cleanTopic,
            durationMinutes: clampedDuration,
            language: lectureLang,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          allowed?: boolean;
          rejection_reason?: string | null;
          title?: string;
          category?: string;
          estimated_minutes?: number;
          disclaimer?: string | null;
          segments?: ActiveLecture['segments'];
          modelUsed?: string;
          usage?: { promptTokens: number; outputTokens: number; totalTokens: number };
          error?: string;
        };

        // Guard if user canceled/replaced while loading
        if (activeLectureRef.current?.id !== lectureId) {
          return { ok: false, message: 'Lecture preparation was canceled.' };
        }

        if (data.usage) {
          updateDb((prev) => ({
            ...prev,
            telemetry: {
              ...prev.telemetry,
              totalRequests: prev.telemetry.totalRequests + 1,
              succeededRequests: prev.telemetry.succeededRequests + (res.ok ? 1 : 0),
              errorCount: prev.telemetry.errorCount + (res.ok ? 0 : 1),
              promptTokens: prev.telemetry.promptTokens + (data.usage?.promptTokens || 0),
              outputTokens: prev.telemetry.outputTokens + (data.usage?.outputTokens || 0),
              totalTokens: prev.telemetry.totalTokens + (data.usage?.totalTokens || 0),
              lastModel: data.modelUsed || prev.telemetry.lastModel,
              lastStatus: data.allowed ? 'Lecture prepared' : 'Lecture filtered',
            },
          }));
        }

        if (!res.ok || !data.allowed || !Array.isArray(data.segments) || data.segments.length === 0) {
          activeLectureRef.current = null;
          setActiveLecture(null);
          setHerbaState('idle');
          setStatusDetail('');
          const reason =
            data.rejection_reason ||
            data.error ||
            'Lecture Time only covers health, wellness, human body, physique, organs, first aid, nutrition, and lifestyle topics.';
          setTranscript((prev) =>
            [
              ...prev,
              {
                id: `lec-rej-${Date.now()}`,
                role: 'herba' as const,
                text: reason,
                timestamp: new Date().toISOString(),
              },
            ].slice(-MAX_CLOUD_CHAT_MESSAGES)
          );
          if (currentDb?.settings.speakResponses) {
            void voiceRef.current?.speakText(
              reason,
              currentDb.settings.voiceName,
              currentDb.settings.speechLanguage || 'auto'
            );
          }
          return { ok: false, message: reason };
        }

        const readyLecture: ActiveLecture = {
          id: lectureId,
          topic: cleanTopic,
          title: data.title || cleanTopic,
          category: data.category || 'Health & Wellness',
          estimatedMinutes: data.estimated_minutes || clampedDuration,
          disclaimer: data.disclaimer || null,
          segments: data.segments,
          currentIndex: 0,
          status: 'playing',
          tokensUsed: data.usage?.totalTokens || 0,
        };
        activeLectureRef.current = readyLecture;
        setActiveLecture(readyLecture);

        // Cache locally (max 12 lectures) so replaying the same topic costs 0 API calls
        saveCachedLecture({
          key: buildLectureCacheKey(cleanTopic, clampedDuration, lectureLang),
          title: readyLecture.title,
          category: readyLecture.category,
          estimatedMinutes: readyLecture.estimatedMinutes,
          disclaimer: readyLecture.disclaimer || null,
          segments: readyLecture.segments,
          cachedAt: Date.now(),
        });

        // Store 1 compact lecture outline entry to Firestore (chapter scripts stay in-memory only)
        const outlineEntry: TranscriptEntry = {
          id: `${lectureId}-outline`,
          role: 'herba',
          text: `Lecture Time: ${readyLecture.title} (${readyLecture.category} · ~${readyLecture.estimatedMinutes} min · ${readyLecture.segments.length} parts)${
            readyLecture.disclaimer ? `\nNote: ${readyLecture.disclaimer}` : ''
          }\nChapters: ${readyLecture.segments.map((s) => `${s.index}. ${s.heading}`).join(' · ')}`,
          timestamp: new Date().toISOString(),
          toolsUsed: ['start_lecture_time'],
        };
        setTranscript((prev) => [...prev, outlineEntry].slice(-MAX_CLOUD_CHAT_MESSAGES));
        const uid = authUserRef.current?.uid;
        if (uid && !handoffRef.current?.active) {
          persistChatMessageWithPrune(uid, outlineEntry);
        }

        void playLectureFromIndex(readyLecture, 0);
        return {
          ok: true,
          message: `Started Lecture Time on ${readyLecture.title}.`,
          title: readyLecture.title,
          segmentsCount: readyLecture.segments.length,
        };
      } catch (err) {
        if (activeLectureRef.current?.id === lectureId) {
          activeLectureRef.current = null;
          setActiveLecture(null);
        }
        setHerbaState('error');
        setStatusDetail('Lecture error');
        const msg = err instanceof Error ? err.message : 'Unable to prepare Lecture Time right now.';
        setTranscript((prev) =>
          [
            ...prev,
            {
              id: `lec-err-${Date.now()}`,
              role: 'herba' as const,
              text: `I couldn't start Lecture Time just now: ${msg}. Please try again in a moment.`,
              timestamp: new Date().toISOString(),
            },
          ].slice(-MAX_CLOUD_CHAT_MESSAGES)
        );
        return { ok: false, message: msg };
      }
    },
    [playLectureFromIndex, persistChatMessageWithPrune, updateDb]
  );

  const handleToggleLecturePause = useCallback(() => {
    const cur = activeLectureRef.current;
    if (!cur || cur.status === 'loading') return;
    if (cur.status === 'playing') {
      lectureRunIdRef.current += 1;
      voiceRef.current?.stopPlaybackOnly();
      const paused: ActiveLecture = { ...cur, status: 'paused' };
      activeLectureRef.current = paused;
      setActiveLecture(paused);
      setHerbaState('idle');
      setStatusDetail('Lecture paused');
      return;
    }
    const nextIdx = cur.status === 'completed' ? 0 : cur.currentIndex;
    void playLectureFromIndex(cur, nextIdx);
  }, [playLectureFromIndex]);

  const handleJumpLectureSegment = useCallback(
    (targetIdx: number) => {
      const cur = activeLectureRef.current;
      if (!cur || cur.segments.length === 0) return;
      const clamped = Math.max(0, Math.min(cur.segments.length - 1, targetIdx));
      lectureRunIdRef.current += 1;
      voiceRef.current?.stopPlaybackOnly();
      void playLectureFromIndex(cur, clamped);
    },
    [playLectureFromIndex]
  );

  const handleStopLecture = useCallback(() => {
    lectureRunIdRef.current += 1;
    awaitingLectureTopicRef.current = false;
    voiceRef.current?.stopPlaybackOnly();
    const hadLecture = Boolean(activeLectureRef.current);
    activeLectureRef.current = null;
    setActiveLecture(null);
    setHerbaState(voiceRef.current?.isVoiceRunning() ? (isMuted ? 'muted' : 'listening') : 'idle');
    setStatusDetail('');
    if (hadLecture) {
      setTranscript((prev) =>
        [
          ...prev,
          {
            id: `lec-stop-${Date.now()}`,
            role: 'system' as const,
            text: 'Lecture Time ended.',
            timestamp: new Date().toISOString(),
          },
        ].slice(-MAX_CLOUD_CHAT_MESSAGES)
      );
    }
  }, [isMuted]);

  const toolCtx = useMemo<ToolExecutionContext>(
    () => ({
      getDb: () => dbRef.current || createSeedDatabase(),
      getActiveCustomerId: () => activeCustomerIdRef.current || '',
      addCustomer,
      updateCustomer: editCustomer,
      requestDeleteCustomer: (customer) => {
        setHerbaState('waiting_confirmation');
        setPendingConfirmation({
          id: `conf-${Date.now()}`,
          actionType: 'delete_customer',
          customerId: customer.id,
          customerName: customer.name,
          message: `Confirm permanent deletion of ${customer.name} and their recorded readings?`,
        });
      },
      addReading,
      addFollowUp,
      completeFollowUp: completeFollowUpById,
      saveReport: saveReportRecord,
      selectCustomer: (id) => setActiveCustomerId(id),
      navigateTo,
      openReportView: (customerId, reportType, coachNote) => {
        setActiveCustomerId(customerId);
        setReportVoiceOverride({ reportType, coachNote, nonce: Date.now() });
        setActivePage('reports');
      },
      openPhotoStudio: (customer) => {
        setActiveCustomerId(customer.id);
        setPhotoStudioCustomer(customer);
      },
      openEmailDispatch: (draft) => {
        setVoiceEmailDraft(draft);
      },
      openWhatsAppDispatch: (draft) => {
        setVoiceWhatsAppDraft(draft);
      },
      showVoiceSpotlight: (payload) => {
        setVoiceSpotlight(payload);
      },
      updateAppSettings: (patch) => {
        if (patch.workspaceMode) {
          setWorkspaceMode(patch.workspaceMode);
        }
        const curSettings = dbRef.current?.settings;
        if (
          curSettings &&
          (patch.voiceName !== undefined ||
            patch.speechLanguage !== undefined ||
            patch.speakResponses !== undefined ||
            patch.avatarStyle !== undefined)
        ) {
          applySettingsRef.current?.({
            ...curSettings,
            ...(patch.voiceName !== undefined ? { voiceName: patch.voiceName } : {}),
            ...(patch.speechLanguage !== undefined ? { speechLanguage: patch.speechLanguage } : {}),
            ...(patch.speakResponses !== undefined ? { speakResponses: patch.speakResponses } : {}),
            ...(patch.avatarStyle !== undefined ? { avatarStyle: patch.avatarStyle } : {}),
          });
        }
      },
      startIntroMode,
      endIntroMode,
      isCustomerIntroMode: () => Boolean(handoffRef.current?.active),
      saveMemoryNote: async (note, category = 'fact') => {
        const cur = memoryRef.current;
        const next: HerbaMemory =
          category === 'style'
            ? {
                ...cur,
                coachingStyleNotes: cur.coachingStyleNotes
                  ? `${cur.coachingStyleNotes} | ${note}`.slice(0, 2000)
                  : note.slice(0, 2000),
              }
            : {
                ...cur,
                rememberedFacts: [...(cur.rememberedFacts || []), note.slice(0, 300)].slice(-25),
              };
        handleUpdateMemory(next);
      },
      startLecture,
      triggerEmotion: (emotion, durationMs) =>
        triggerAvatarEmotion(emotion, durationMs ?? 5800, true),
    }),
    [
      addCustomer,
      editCustomer,
      addReading,
      addFollowUp,
      completeFollowUpById,
      saveReportRecord,
      navigateTo,
      startIntroMode,
      endIntroMode,
      handleUpdateMemory,
      startLecture,
      triggerAvatarEmotion,
    ]
  );

  // Send text / image message to HerbaBrain
  const handleSendMessage = useCallback(
    async (text: string, image?: { base64: string; mimeType: string; preview: string }) => {
      const currentDb = dbRef.current;
      if (!currentDb) return;

      // Unlock Web Audio synchronously within user click/Enter gesture and stop any prior spoken reply
      voiceRef.current?.unlockAudio();
      voiceRef.current?.stopPlaybackOnly();

      // Pause any active lecture if the user sends a new message
      if (activeLectureRef.current?.status === 'playing') {
        lectureRunIdRef.current += 1;
        const paused: ActiveLecture = { ...activeLectureRef.current, status: 'paused' };
        activeLectureRef.current = paused;
        setActiveLecture(paused);
      }

      // Cancel any prior in-flight turn
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      const userEntry: TranscriptEntry = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        timestamp: new Date().toISOString(),
        imagePreview: image?.preview,
      };
      setTranscript((prev) => [...prev, userEntry].slice(-MAX_CLOUD_CHAT_MESSAGES));

      const uid = authUserRef.current?.uid;
      if (uid && !handoffRef.current?.active) {
        persistChatMessageWithPrune(uid, userEntry);
      }

      // Zero-extra-token fast-path for "lecture time" voice/text commands
      if (!image) {
        const directLecture = parseDirectLectureCommand(text);
        if (directLecture.isTrigger) {
          if (!directLecture.topic) {
            awaitingLectureTopicRef.current = true;
            const askPrompt =
              'Lecture Time is ready! Tell me any health, wellness, human body, organ, physique, first-aid, or lifestyle topic — like heart health, how the liver works, first aid for burns, or sleep recovery — and I will deliver a structured 3 to 5 minute lecture.';
            setTranscript((prev) =>
              [
                ...prev,
                {
                  id: `lec-ask-${Date.now()}`,
                  role: 'herba' as const,
                  text: askPrompt,
                  timestamp: new Date().toISOString(),
                },
              ].slice(-MAX_CLOUD_CHAT_MESSAGES)
            );
            setAvatarEmotion('excited');
            if (currentDb.settings.speakResponses) {
              void voiceRef.current?.speakText(
                askPrompt,
                currentDb.settings.voiceName,
                currentDb.settings.speechLanguage || 'auto'
              );
            }
            return;
          }
          void startLecture(directLecture.topic, directLecture.durationMinutes || 4);
          return;
        }

        if (awaitingLectureTopicRef.current) {
          awaitingLectureTopicRef.current = false;
          if (/^(?:cancel|stop|never\s*mind|no|exit|skip)\b/i.test(text.trim())) {
            setTranscript((prev) =>
              [
                ...prev,
                {
                  id: `lec-cancel-${Date.now()}`,
                  role: 'herba' as const,
                  text: 'No problem — Lecture Time canceled. Let me know whenever you want a wellness lecture.',
                  timestamp: new Date().toISOString(),
                },
              ].slice(-MAX_CLOUD_CHAT_MESSAGES)
            );
            return;
          }
          void startLecture(text.trim(), 4);
          return;
        }
      }

      // Extract customer onboarding facts automatically if in Customer Intro Mode
      if (handoffRef.current?.active) {
        const merged = mergeExtractedIntake(handoffRef.current, text);
        setHandoffDraft(merged);
        handoffRef.current = merged;
      }

      // If an image is attached, also run structured Gemini Vision extraction so the coach can review & save immediately
      if (image && !handoffRef.current?.active) {
        const targetCust =
          currentDb.customers.find((c) => c.id === activeCustomerId) || currentDb.customers[0];
        if (targetCust) {
          setHerbaState('working');
          setStatusDetail('Scanning screenshot');
          try {
            const extracted = await extractReadingFromImage(image.base64, image.mimeType);
            updateDb((prev) => ({
              ...prev,
              telemetry: {
                ...prev.telemetry,
                totalRequests: prev.telemetry.totalRequests + 1,
                succeededRequests: prev.telemetry.succeededRequests + 1,
                promptTokens: prev.telemetry.promptTokens + extracted.usage.promptTokens,
                outputTokens: prev.telemetry.outputTokens + extracted.usage.outputTokens,
                totalTokens: prev.telemetry.totalTokens + extracted.usage.totalTokens,
                lastModel: extracted.modelUsed,
                lastStatus: 'Vision extracted',
              },
            }));
            setReadingModal({
              open: true,
              customer: targetCust,
              prefill: { ...extracted.reading, source_type: 'screenshot' },
            });
            const foundKeys = Object.entries(extracted.reading)
              .filter(([, v]) => v !== null && v !== undefined && v !== '')
              .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`);
            const replyText =
              foundKeys.length > 0
                ? `I extracted ${foundKeys.length} body-composition metric(s) for ${targetCust.name} (${foundKeys.slice(0, 4).join(', ')}). I've opened the review dialog so you can confirm and save them.`
                : `I scanned the image for ${targetCust.name}, but couldn't clearly read numeric scale values. You can enter them manually in the open dialog.`;
            setTranscript((prev) => [
              ...prev,
              {
                id: `h-${Date.now()}`,
                role: 'herba',
                text: replyText,
                timestamp: new Date().toISOString(),
                toolsUsed: ['vision_extract_body_reading'],
              },
            ]);
            setHerbaState('completed');
            setStatusDetail('');
            if (currentDb.settings.speakResponses) {
              void voiceRef.current?.speakText(
                replyText,
                currentDb.settings.voiceName,
                currentDb.settings.speechLanguage || 'auto'
              );
            }
            return;
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Vision extraction failed';
            setHerbaState('error');
            setStatusDetail('Vision error');
            setTranscript((prev) => [
              ...prev,
              { id: `e-${Date.now()}`, role: 'herba', text: `Vision extraction error: ${msg}`, timestamp: new Date().toISOString() },
            ]);
            return;
          }
        }
      }

      const immediateEmo = detectDirectEmotionCommand(text, !handoffRef.current?.active);
      if (immediateEmo) {
        triggerAvatarEmotion(immediateEmo, 6200, true);
      }

      setHerbaState('thinking');
      setStatusDetail('');

      const activeCust = currentDb.customers.find((c) => c.id === activeCustomerId) || null;
      const systemInstruction = buildSystemPrompt({
        db: currentDb,
        workspaceMode,
        activeCustomerName: activeCust?.name || '',
        handoffDraft: handoffRef.current,
        memory: memoryRef.current,
        recentTranscript: chatHistoryRef.current.length === 0 ? transcriptRef.current : undefined,
      });

      try {
        const result = await askHerbaBrain({
          userText: text,
          imageBase64: image?.base64,
          imageMimeType: image?.mimeType,
          history: chatHistoryRef.current,
          systemInstruction,
          isCustomerIntroMode: Boolean(handoffRef.current?.active),
          settings: currentDb.settings,
          toolCtx,
          signal: ctrl.signal,
          onToolStart: (toolName) => {
            setHerbaState('working');
            setStatusDetail(toolName.replace(/_/g, ' '));
          },
        });

        chatHistoryRef.current = [
          ...chatHistoryRef.current.slice(-10),
          { role: 'user', parts: [{ text }] },
          { role: 'model', parts: [{ text: result.reply }] },
        ];

        updateDb((prev) => ({
          ...prev,
          telemetry: {
            ...prev.telemetry,
            totalRequests: prev.telemetry.totalRequests + 1,
            succeededRequests: prev.telemetry.succeededRequests + 1,
            promptTokens: prev.telemetry.promptTokens + result.usage.promptTokens,
            outputTokens: prev.telemetry.outputTokens + result.usage.outputTokens,
            totalTokens: prev.telemetry.totalTokens + result.usage.totalTokens,
            lastModel: result.modelUsed,
            lastStatus: 'OK',
          },
        }));

        if (result.emotion && result.emotion !== 'neutral') {
          triggerAvatarEmotion(result.emotion, 6000, true);
        } else if (Date.now() > explicitEmotionUntilRef.current) {
          const inferred = inferEmotion(result.reply, {
            userText: text,
            allowLaugh: !handoffRef.current?.active,
          });
          if (inferred !== 'neutral') {
            triggerAvatarEmotion(inferred, 5800, false);
          }
        }
        const herbaEntry: TranscriptEntry = {
          id: `h-${Date.now()}`,
          role: 'herba',
          text: result.reply,
          timestamp: new Date().toISOString(),
          toolsUsed: result.toolsUsed,
        };
        setTranscript((prev) => [...prev, herbaEntry].slice(-MAX_CLOUD_CHAT_MESSAGES));

        if (uid && !handoffRef.current?.active) {
          persistChatMessageWithPrune(uid, herbaEntry);
          const sessionSnippet = `Coach asked: "${text.slice(0, 120)}" → Herba replied: "${result.reply.slice(0, 180)}"`;
          handleUpdateMemory({
            ...memoryRef.current,
            lastSessionSummary: sessionSnippet,
            lastActiveCustomerId: activeCustomerIdRef.current || '',
          });
        }

        setStatusDetail('');
        const launchedLecture =
          result.toolsUsed.includes('start_lecture_time') &&
          Boolean(
            activeLectureRef.current &&
              (activeLectureRef.current.status === 'playing' ||
                activeLectureRef.current.status === 'loading')
          );

        if (!launchedLecture && currentDb.settings.speakResponses) {
          void voiceRef.current?.speakText(
            result.reply,
            currentDb.settings.voiceName,
            currentDb.settings.speechLanguage || 'auto'
          );
        } else if (!launchedLecture && !pendingConfirmation) {
          setHerbaState(voiceRef.current?.isVoiceRunning() ? (isMuted ? 'muted' : 'listening') : 'idle');
        }
      } catch (err) {
        if (ctrl.signal.aborted) return;
        const apiErr = err instanceof HerbaApiError ? err : null;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = Boolean(apiErr?.retryable) || /503|429|high demand|temporarily|rate limit/i.test(msg);
        const isAuth = Boolean(apiErr?.authError) || /api_key|secrets|authentication/i.test(msg);

        updateDb((prev) => ({
          ...prev,
          telemetry: {
            ...prev.telemetry,
            totalRequests: prev.telemetry.totalRequests + 1,
            errorCount: prev.telemetry.errorCount + 1,
            lastStatus: msg.slice(0, 80),
          },
        }));
        setHerbaState('error');
        setStatusDetail(isTransient ? 'High demand' : 'Check engine');

        const friendlyReply = isTransient
          ? `${msg} Please try sending your message again in a few seconds.`
          : isAuth
          ? `${msg} You can check Settings → Test Connection.`
          : `I ran into a temporary issue: ${msg}. You can try again or check Settings → Test Connection.`;

        setTranscript((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'herba',
            text: friendlyReply,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    },
    [
      activeCustomerId,
      workspaceMode,
      toolCtx,
      updateDb,
      isMuted,
      pendingConfirmation,
      handleUpdateMemory,
      persistChatMessageWithPrune,
      startLecture,
      triggerAvatarEmotion,
    ]
  );

  // Keep refs to latest callbacks for VoiceEngine so the Live engine never restarts mid-session
  const sendMsgRef = useRef(handleSendMessage);
  sendMsgRef.current = handleSendMessage;
  const toolCtxRef = useRef(toolCtx);
  toolCtxRef.current = toolCtx;

  // Initialize HerbaVoiceEngine once
  useEffect(() => {
    const engine = new HerbaVoiceEngine({
      onStateChange: (st, detail = '') => {
        setHerbaState(st);
        setStatusDetail(detail);
        const activeMode = voiceRef.current?.getActiveMode() || 'off';
        setVoiceMode(activeMode);
        if (st === 'idle' && activeMode === 'off') {
          setIsVoiceActive(false);
          setIsVoiceConnecting(false);
          setIsMuted(false);
        } else if (activeMode !== 'off') {
          setIsVoiceActive(true);
          setIsVoiceConnecting(false);
        }
      },
      onUserTranscript: (text) => {
        if (!text.trim()) return;
        liveUserTurnBufferRef.current = `${liveUserTurnBufferRef.current} ${text}`.trim();
        setTranscript((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.role === 'user' && Date.now() - Date.parse(last.timestamp) < 4000) {
            return [...prev.slice(0, -1), { ...last, text: `${last.text} ${text}`.trim() }];
          }
          return [
            ...prev,
            { id: `vu-${Date.now()}`, role: 'user', text, timestamp: new Date().toISOString() },
          ];
        });
        if (handoffRef.current?.active) {
          const merged = mergeExtractedIntake(handoffRef.current, text);
          setHandoffDraft(merged);
          handoffRef.current = merged;
        }
        const directEmo = detectDirectEmotionCommand(
          liveUserTurnBufferRef.current,
          !handoffRef.current?.active
        );
        if (directEmo && !liveTurnEmotionAppliedRef.current) {
          liveTurnEmotionAppliedRef.current = true;
          triggerAvatarEmotion(directEmo, 6200, true);
        }
      },
      onAssistantTranscript: (text, isFinal) => {
        if (!text.trim()) return;
        const finalId = isFinal ? `vh-${Date.now()}` : 'live-streaming-herba';
        if (!isFinal && !liveTurnEmotionAppliedRef.current && text.length >= 12) {
          const streamedEmo = inferEmotion(text, {
            userText: liveUserTurnBufferRef.current,
            allowLaugh: !handoffRef.current?.active,
          });
          if (streamedEmo !== 'neutral') {
            liveTurnEmotionAppliedRef.current = true;
            triggerAvatarEmotion(streamedEmo, 6000, false);
          }
        }
        if (isFinal) {
          const userSpoken = liveUserTurnBufferRef.current.trim();
          liveUserTurnBufferRef.current = '';
          const alreadyApplied = liveTurnEmotionAppliedRef.current;
          liveTurnEmotionAppliedRef.current = false;
          if (!alreadyApplied && Date.now() > explicitEmotionUntilRef.current) {
            const inferred = inferEmotion(text, {
              userText: userSpoken,
              allowLaugh: !handoffRef.current?.active,
            });
            if (inferred !== 'neutral') {
              triggerAvatarEmotion(inferred, 5800, false);
            }
          }
          if (!handoffRef.current?.active) {
            if (userSpoken) {
              chatHistoryRef.current = [
                ...chatHistoryRef.current.slice(-10),
                { role: 'user', parts: [{ text: userSpoken }] },
                { role: 'model', parts: [{ text }] },
              ];
            }
            const uid = authUserRef.current?.uid;
            if (uid) {
              if (userSpoken) {
                persistChatMessageWithPrune(uid, {
                  id: `vu-${Date.now() - 1}`,
                  role: 'user',
                  text: userSpoken,
                  timestamp: new Date().toISOString(),
                });
              }
              persistChatMessageWithPrune(uid, {
                id: finalId,
                role: 'herba',
                text,
                timestamp: new Date().toISOString(),
              });
              const sessionSnippet = userSpoken
                ? `Voice chat — Coach: "${userSpoken.slice(0, 120)}" → Herba: "${text.slice(0, 180)}"`
                : `Voice session — Herba: "${text.slice(0, 220)}"`;
              handleUpdateMemory({
                ...memoryRef.current,
                lastSessionSummary: sessionSnippet,
                lastActiveCustomerId: activeCustomerIdRef.current || '',
              });
            }
          }
        }
        setTranscript((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.id === 'live-streaming-herba') {
            return [
              ...prev.slice(0, -1),
              {
                ...last,
                id: finalId,
                text,
              },
            ].slice(-MAX_CLOUD_CHAT_MESSAGES);
          }
          return [
            ...prev,
            {
              id: finalId,
              role: 'herba' as const,
              text,
              timestamp: new Date().toISOString(),
            },
          ].slice(-MAX_CLOUD_CHAT_MESSAGES);
        });
      },
      onLiveToolCall: async (calls) => {
        const responses: Array<{ id?: string; name: string; response: Record<string, unknown> }> = [];
        for (const c of calls) {
          const isSilentEmotion = c.name === 'express_avatar_emotion';
          if (!isSilentEmotion) {
            setHerbaState('working');
            setStatusDetail(c.name.replace(/_/g, ' '));
          }
          const res = await executeHerbaTool(c.name, c.args || {}, toolCtxRef.current);
          responses.push({ id: c.id, name: c.name, response: res });
        }
        setStatusDetail('');
        return responses;
      },
      onFallbackUserUtterance: (text) => {
        void sendMsgRef.current(text);
      },
      onError: (message) => {
        setTranscript((prev) =>
          [
            ...prev,
            { id: `ve-${Date.now()}`, role: 'system' as const, text: message, timestamp: new Date().toISOString() },
          ].slice(-MAX_CLOUD_CHAT_MESSAGES)
        );
      },
      onSessionNotice: (message) => {
        setTranscript((prev) =>
          [
            ...prev,
            { id: `vn-${Date.now()}`, role: 'system' as const, text: message, timestamp: new Date().toISOString() },
          ].slice(-MAX_CLOUD_CHAT_MESSAGES)
        );
      },
    });
    voiceRef.current = engine;
    if (dbRef.current) {
      engine.setSpeakerMuted(!dbRef.current.settings.speakResponses);
    }
    const handleUnlock = () => {
      engine.unlockAudio();
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      engine.stopAll();
    };
  }, []);

  // Keep voice engine speaker mute synced with coach settings
  useEffect(() => {
    if (db && voiceRef.current) {
      voiceRef.current.setSpeakerMuted(!db.settings.speakResponses);
    }
  }, [db?.settings.speakResponses]);

  const startVoiceSession = async (announceRestart = false) => {
    const engine = voiceRef.current;
    const currentDb = dbRef.current;
    if (!engine || !currentDb) return;

    setIsVoiceConnecting(true);
    engine.setSpeakerMuted(!currentDb.settings.speakResponses);

    const activeCust = currentDb.customers.find((c) => c.id === activeCustomerId) || null;
    const systemInstruction = buildSystemPrompt({
      db: currentDb,
      workspaceMode,
      activeCustomerName: activeCust?.name || '',
      handoffDraft: handoffRef.current,
      memory: memoryRef.current,
      recentTranscript: transcriptRef.current,
      isLiveVoice: true,
    });

    const micMode = getStoredDeviceMicMode();
    const micDeviceId = getStoredDeviceMicId();
    const usingTvMic = resolveUseTvMicInput(micMode);

    const mode = await engine.startVoice({
      preferLive: true,
      systemInstruction,
      voiceName: currentDb.settings.voiceName,
      speechLanguage: currentDb.settings.speechLanguage || 'auto',
      isCustomerIntroMode: Boolean(handoffRef.current?.active),
      micMode,
      micDeviceId: micDeviceId || undefined,
    });

    setIsVoiceConnecting(false);
    if (mode === 'failed') {
      setIsVoiceActive(false);
      setVoiceMode('off');
      setIsMuted(false);
      setHerbaState('idle');
      setStatusDetail('');
      return;
    }
    setIsVoiceActive(true);
    setVoiceMode(mode);
    setIsMuted(false);
    setTranscript((prev) =>
      [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          role: 'system' as const,
          text: announceRestart
            ? mode === 'live'
              ? usingTvMic
                ? 'Live voice refreshed (TV Standard MIC input).'
                : 'Live voice refreshed and ready.'
              : 'Voice listening refreshed and ready.'
            : mode === 'live'
            ? usingTvMic
              ? 'Live voice active (TV Standard MIC input). Speak naturally after Herba finishes.'
              : 'Live voice session active. Speak naturally — Herba is listening.'
            : 'Voice listening active — speak naturally and Herba will respond.',
          timestamp: new Date().toISOString(),
        },
      ].slice(-MAX_CLOUD_CHAT_MESSAGES)
    );
  };

  const handleToggleVoice = async () => {
    const engine = voiceRef.current;
    if (!engine) return;

    if (isVoiceActive || isVoiceConnecting) {
      engine.stopAll();
      setIsVoiceActive(false);
      setIsVoiceConnecting(false);
      setVoiceMode('off');
      setIsMuted(false);
      setHerbaState('idle');
      setStatusDetail('');
      return;
    }

    // Pause any playing lecture when starting interactive voice
    if (activeLectureRef.current?.status === 'playing') {
      lectureRunIdRef.current += 1;
      engine.stopPlaybackOnly();
      const paused: ActiveLecture = { ...activeLectureRef.current, status: 'paused' };
      activeLectureRef.current = paused;
      setActiveLecture(paused);
    }

    await startVoiceSession(false);
  };

  const handleReconnectVoice = async () => {
    await startVoiceSession(true);
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    voiceRef.current?.setMicMuted(next);
  };

  const handleInterrupt = () => {
    abortRef.current?.abort();
    if (activeLectureRef.current?.status === 'playing') {
      lectureRunIdRef.current += 1;
      const paused: ActiveLecture = { ...activeLectureRef.current, status: 'paused' };
      activeLectureRef.current = paused;
      setActiveLecture(paused);
    } else if (activeLectureRef.current?.status === 'loading') {
      lectureRunIdRef.current += 1;
      activeLectureRef.current = null;
      setActiveLecture(null);
    }
    voiceRef.current?.interrupt();
    setStatusDetail('');
  };

  const handleApplySettings = useCallback(
    (nextSettings: EngineSettings) => {
      const prevSettings = dbRef.current?.settings;
      const resolvedSpeechLang: EngineSettings['speechLanguage'] =
        nextSettings.speechLanguage && nextSettings.speechLanguage !== 'auto'
          ? nextSettings.speechLanguage
          : 'en-IN';
      const normalized: EngineSettings = {
        ...nextSettings,
        engineMode: 'gemini_live',
        speechLanguage: resolvedSpeechLang,
      };

      // Update ref synchronously so immediate TTS/Live calls never see stale voice settings
      if (dbRef.current) {
        dbRef.current = { ...dbRef.current, settings: normalized };
      }
      updateDb((prev) => ({ ...prev, settings: normalized }));
      const uid = authUserRef.current?.uid;
      if (uid) {
        void updateCoachSettingsCloud(uid, normalized).catch((err) =>
          console.error('[HerbaRAJ updateCoachSettingsCloud]', err)
        );
      }

      const prevLang =
        prevSettings?.speechLanguage && prevSettings.speechLanguage !== 'auto'
          ? prevSettings.speechLanguage
          : 'en-IN';
      const langChanged = prevLang !== resolvedSpeechLang;
      if (langChanged) {
        // Clear prior-language turn history so the model immediately switches to the newly configured language
        chatHistoryRef.current = [];
      }

      const voiceOrLangChanged =
        !prevSettings ||
        prevSettings.voiceName !== normalized.voiceName ||
        langChanged;

      const engine = voiceRef.current;
      if (!engine) return;

      // Sync speaker mute and stop any in-flight playback using the previous voice
      engine.setSpeakerMuted(!normalized.speakResponses);
      if (voiceOrLangChanged || !normalized.speakResponses) {
        engine.stopPlaybackOnly();
      }

      // If a Live/WebSpeech voice session is already running, hot-restart it with the new voice & language right away
      if (voiceOrLangChanged && engine.isVoiceRunning() && dbRef.current) {
        const freshDb = dbRef.current;
        const activeCust = freshDb.customers.find((c) => c.id === activeCustomerId) || null;
        const systemInstruction = buildSystemPrompt({
          db: freshDb,
          workspaceMode,
          activeCustomerName: activeCust?.name || '',
          handoffDraft: handoffRef.current,
          memory: memoryRef.current,
          recentTranscript: transcriptRef.current,
          isLiveVoice: true,
        });
        void engine
          .startVoice({
            preferLive: true,
            systemInstruction,
            voiceName: normalized.voiceName,
            speechLanguage: normalized.speechLanguage || 'auto',
            isCustomerIntroMode: Boolean(handoffRef.current?.active),
            micMode: getStoredDeviceMicMode(),
            micDeviceId: getStoredDeviceMicId() || undefined,
          })
          .then((mode) => {
            if (mode === 'failed') {
              setIsVoiceActive(false);
              setIsVoiceConnecting(false);
              setVoiceMode('off');
              setIsMuted(false);
              return;
            }
            setIsVoiceActive(true);
            setIsVoiceConnecting(false);
            setVoiceMode(mode);
            setIsMuted(false);
            setTranscript((prev) =>
              [
                ...prev,
                {
                  id: `sys-voice-${Date.now()}`,
                  role: 'system' as const,
                  text: `Voice switched to ${getVoiceDisplayName(normalized.voiceName)} (${normalized.speechLanguage || 'auto'}).`,
                  timestamp: new Date().toISOString(),
                },
              ].slice(-MAX_CLOUD_CHAT_MESSAGES)
            );
          });
      }
    },
    [activeCustomerId, workspaceMode, updateDb]
  );
  applySettingsRef.current = handleApplySettings;

  const dashboardSummary = useMemo(
    () => (db ? getCoachDashboardSummary(db.customers, db.readings) : null),
    [db]
  );

  if (!authReady || !siteAccessReady || (authUser && (!userAccessReady || activatingAccess))) {
    return (
      <div className="h-[100dvh] w-screen herba-shell-bg flex items-center justify-center text-botanical-cream">
        <div className="flex items-center gap-3">
          <HerbaBrandMark size={38} />
          <div>
            <div className="text-lg font-extrabold">HerbaRAJ</div>
            <div className="text-xs text-mist-sage">
              {activatingAccess
                ? 'Activating your HerbaRAJ account...'
                : 'Connecting to Firebase wellness workspace...'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Global 404 Gate: when Admin switches to 404, block all non-admin users & visitors
  if (!canAccessApp) {
    if (!authUser && showAdminSignInFrom404) {
      return (
        <CoachSignInScreen
          onSignInWithGoogle={handleSignInWithGoogle}
          onSignInWithEmail={handleSignInWithEmail}
          onVerifyActivationKey={validateActivationKeyCloud}
          onCompleteRegistration={handleCompleteRegistration}
          onResetPassword={handleResetPassword}
          error={authError}
          infoNotice={
            authNotice ||
            'HerbaRAJ is currently in 404 (Admin Only) mode. Sign in with an admin account to access.'
          }
          loading={authBusy}
          onBackTo404={() => setShowAdminSignInFrom404(false)}
        />
      );
    }

    return (
      <SiteNotFoundScreen
        isSignedIn={Boolean(authUser)}
        signedInEmail={authUser?.email}
        message={site404Message}
        onOpenAdminSignIn={() => setShowAdminSignInFrom404(true)}
        onSignOutAndSwitch={() => {
          void handleSignOut().then(() => {
            setShowAdminSignInFrom404(true);
          });
        }}
      />
    );
  }

  if (!authUser) {
    return (
      <CoachSignInScreen
        onSignInWithGoogle={handleSignInWithGoogle}
        onSignInWithEmail={handleSignInWithEmail}
        onVerifyActivationKey={validateActivationKeyCloud}
        onCompleteRegistration={handleCompleteRegistration}
        onResetPassword={handleResetPassword}
        error={authError}
        infoNotice={authNotice}
        loading={authBusy}
      />
    );
  }

  // Real-Time Suspension Lockout Gate
  if (isAccountSuspended) {
    return (
      <AccountSuspendedScreen
        userEmail={authUser.email || 'Your account'}
        onSwitchAccount={handleSwitchAccount}
        onSignOut={handleSignOut}
      />
    );
  }

  // Existing / Unactivated Account Gate — locked Settings Activation screen until valid 6-char key is entered
  if (!isAccountActive) {
    return (
      <AccountActivationScreen
        userEmail={authUser.email || ''}
        userName={authUser.displayName || userAccess?.displayName || ''}
        onActivate={handleApplyActivationKey}
        onSwitchAccount={handleSwitchAccount}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!db || !dashboardSummary) {
    return (
      <div className="h-[100dvh] w-screen herba-shell-bg flex items-center justify-center p-6 text-botanical-cream">
        <div className="max-w-md w-full rounded-2xl bg-deep-forest/90 border border-mist-sage/22 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <HerbaBrandMark size={38} />
            <div>
              <div className="text-lg font-extrabold">HerbaRAJ</div>
              <div className="text-xs text-mist-sage">
                {authError
                  ? 'Could not sync your Firebase workspace'
                  : 'Syncing your coach profile, customers & Herba memory...'}
              </div>
            </div>
          </div>

          {authError && (
            <>
              <div className="rounded-xl bg-red-950/50 border border-red-400/30 p-3 text-xs text-red-100 break-words leading-relaxed">
                {authError}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (authUser) {
                      void hydrateCloudWorkspace(authUser)
                        .then(() => {
                          hydratedUidRef.current = authUser.uid;
                        })
                        .catch((err) => setAuthError(formatAuthError(err)));
                    }
                  }}
                  className="rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-sage-pine cursor-pointer"
                >
                  Retry Sync
                </button>
                <button
                  type="button"
                  onClick={() => void handleSwitchAccount()}
                  className="rounded-xl border border-mist-sage/30 px-4 py-2 text-xs font-semibold text-botanical-cream hover:bg-mist-sage/10 cursor-pointer"
                >
                  Switch Account
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="rounded-xl border border-mist-sage/20 px-4 py-2 text-xs font-semibold text-mist-sage hover:text-light-text cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </>
          )}
        </div>
        {isAdminUser && (
          <div className="fixed bottom-4 left-4 z-50 w-[200px]">
            <AdminLiveToggleButton
              isLive={siteLive}
              busy={siteToggleBusy}
              error={siteToggleError}
              onSetLive={(next) => void handleSetSiteLive(next).catch(() => {})}
              variant="sidebar"
            />
          </div>
        )}
      </div>
    );
  }

  if (needsOnboarding) {
    return (
      <>
        <CoachSignupOnboarding
          initialProfile={db.coach}
          initialStyleNotes={memory.coachingStyleNotes}
          onComplete={handleCompleteOnboarding}
          onSignOut={handleSignOut}
        />
        {isAdminUser && (
          <div className="fixed bottom-4 left-4 z-50 w-[200px]">
            <AdminLiveToggleButton
              isLive={siteLive}
              busy={siteToggleBusy}
              error={siteToggleError}
              onSetLive={(next) => void handleSetSiteLive(next).catch(() => {})}
              variant="sidebar"
            />
          </div>
        )}
      </>
    );
  }

  const activeCustomer = db.customers.find((c) => c.id === activeCustomerId) || db.customers[0] || null;
  const isIntroLocked = Boolean(handoffDraft?.active);
  const allProducts = getAllProducts(db.customProducts);
  const categories = getCatalogCategories(allProducts);

  return (
    <div className="h-[100dvh] w-screen herba-shell-bg p-2 sm:p-3.5 flex flex-col md:flex-row gap-2 sm:gap-3 overflow-hidden">
      {/* Left Navigation Rail (Desktop) */}
      <aside className="hidden md:flex herba-nav-rail w-[224px] shrink-0 rounded-[18px] border border-mist-sage/18 p-3.5 flex-col justify-between">
        <div className="space-y-4">
          {/* Brand Header matching Screenshots 1-4 */}
          <div className="flex items-center justify-between px-1.5 pt-0.5">
            <div className="flex items-center gap-2.5">
              <HerbaBrandMark size={34} />
              <div>
                <div className="text-[15px] font-extrabold tracking-tight text-light-text leading-none">
                  HerbaRAJ
                </div>
                <div className="text-[11px] text-mist-sage mt-0.5">Wellness AI</div>
              </div>
            </div>
            {!isIntroLocked && (
              <span
                className="h-6 min-w-6 px-1.5 rounded-full bg-dark-surface border border-mist-sage/25 text-[11px] font-bold text-botanical-cream inline-flex items-center justify-center tabular-nums"
                title={`${db.customers.length} customers recorded`}
              >
                {db.customers.length}
              </span>
            )}
          </div>

          {/* 8 Nav Items */}
          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              const locked = isIntroLocked && item.id !== 'home' && item.id !== 'products';
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={locked}
                  onClick={() => setActivePage(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'herba-active-nav text-botanical-cream font-bold border-l-4 border-botanical-cream'
                      : locked
                      ? 'text-mist-sage/35 cursor-not-allowed'
                      : 'text-mist-sage font-semibold hover:bg-mist-sage/12 hover:text-botanical-cream'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {locked && <Lock className="w-3.5 h-3.5 shrink-0 opacity-60" />}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Coach Mode / Customer Intro Mode Badge + PWA Install + Admin Live/404 Control */}
        <div className="space-y-2.5">
          <div className="flex justify-center">
            <PWAInstallButton variant="dark" />
          </div>
          <div className="rounded-xl bg-deep-forest/70 border border-mist-sage/22 px-3.5 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-light-text truncate">{db.coach.name}</div>
              {db.coach.businessName && (
                <div className="text-[10px] text-botanical-cream/80 truncate">{db.coach.businessName}</div>
              )}
              <div className="text-[11px] text-mist-sage mt-0.5 truncate">
                {isIntroLocked ? 'Customer Intro Mode' : workspaceMode}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              title="Sign out"
              className="p-1.5 rounded-lg text-mist-sage hover:text-light-text hover:bg-mist-sage/15 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
          {isAdminUser && !isIntroLocked && (
            <button
              type="button"
              onClick={() => {
                setActivePage('settings');
                setAdminUsersFocusNonce((n) => n + 1);
              }}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-mist-sage/30 bg-dark-surface/80 px-3 py-2 text-xs font-bold text-botanical-cream hover:bg-rich-moss transition-colors cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-botanical-cream" />
              <span>Manage Users</span>
            </button>
          )}
          {isAdminUser && (
            <AdminLiveToggleButton
              isLive={siteLive}
              busy={siteToggleBusy}
              error={siteToggleError}
              onSetLive={(next) => void handleSetSiteLive(next).catch(() => {})}
              variant="sidebar"
            />
          )}
        </div>
      </aside>

      {/* Main Content Stage */}
      <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden pb-[58px] md:pb-0">
        {activePage === 'home' && (
          <HomePage
            coachName={db.coach.name}
            workspaceMode={workspaceMode}
            onSetWorkspaceMode={setWorkspaceMode}
            herbaState={herbaState}
            statusDetail={statusDetail}
            avatarStyle={db.settings.avatarStyle}
            voiceName={db.settings.voiceName}
            speechLanguage={db.settings.speechLanguage || 'auto'}
            avatarEmotion={avatarEmotion}
            avatarEmotionNonce={avatarEmotionNonce}
            audioLevelRef={voiceRef.current?.audioLevelRef || fallbackAudioLevelRef}
            transcript={transcript}
            pendingConfirmation={pendingConfirmation}
            onConfirmAction={() => {
              if (pendingConfirmation?.actionType === 'delete_customer') {
                deleteCustomer(pendingConfirmation.customerId);
                setTranscript((prev) => [
                  ...prev,
                  {
                    id: `del-${Date.now()}`,
                    role: 'herba',
                    text: `Confirmed — ${pendingConfirmation.customerName} has been removed from your customer workspace.`,
                    timestamp: new Date().toISOString(),
                  },
                ]);
              }
              setPendingConfirmation(null);
              setHerbaState('completed');
            }}
            onCancelAction={() => {
              setPendingConfirmation(null);
              setHerbaState('idle');
              setTranscript((prev) => [
                ...prev,
                {
                  id: `can-${Date.now()}`,
                  role: 'herba',
                  text: 'Deletion canceled. All customer records remain intact.',
                  timestamp: new Date().toISOString(),
                },
              ]);
            }}
            isVoiceActive={isVoiceActive}
            isVoiceConnecting={isVoiceConnecting}
            voiceMode={voiceMode}
            isMuted={isMuted}
            speakResponses={db.settings.speakResponses}
            onSendMessage={handleSendMessage}
            onToggleVoice={handleToggleVoice}
            onReconnectVoice={handleReconnectVoice}
            onToggleMute={handleToggleMute}
            onToggleSpeakResponses={() =>
              handleApplySettings({
                ...db.settings,
                speakResponses: !db.settings.speakResponses,
              })
            }
            onInterrupt={handleInterrupt}
            activeLecture={activeLecture}
            onToggleLecturePause={handleToggleLecturePause}
            onJumpLectureSegment={handleJumpLectureSegment}
            onStopLecture={handleStopLecture}
            activeCustomer={activeCustomer}
            dashboardSummary={dashboardSummary}
            handoffDraft={handoffDraft}
            onStartIntroMode={() => startIntroMode()}
            onOpenHandoffReview={() => setShowHandoffReviewModal(true)}
            onCancelIntroMode={() => {
              setHandoffDraft(null);
              chatHistoryRef.current = [];
              setTranscript([
                {
                  id: `back-${Date.now()}`,
                  role: 'herba',
                  text: buildProactiveBriefing(db),
                  timestamp: new Date().toISOString(),
                },
              ]);
            }}
            onOpenAddCustomer={() => setCustomerModal({ open: true, editing: null })}
            onNavigate={navigateTo}
            onSignOut={() => void handleSignOut()}
            isAdminUser={isAdminUser}
            siteLive={siteLive}
            siteToggleBusy={siteToggleBusy}
            siteToggleError={siteToggleError}
            onSetSiteLive={(next) => void handleSetSiteLive(next).catch(() => {})}
          />
        )}

        {activePage === 'customers' && !isIntroLocked && (
          <CustomersPage
            customers={db.customers}
            readings={db.readings}
            customerPhotos={db.customerPhotos || []}
            dashboardSummary={dashboardSummary}
            activeCustomerId={activeCustomer?.id || ''}
            activeSubTab={customerSubTab}
            onChangeSubTab={setCustomerSubTab}
            onSelectActiveCustomer={setActiveCustomerId}
            onAddCustomer={() => setCustomerModal({ open: true, editing: null })}
            onEditCustomer={(c) => setCustomerModal({ open: true, editing: c })}
            onDeleteCustomer={(c) => deleteCustomer(c.id)}
            onOpenPhotoStudio={(c) => setPhotoStudioCustomer(c)}
            onOpenReport={(id) => {
              setActiveCustomerId(id);
              setActivePage('reports');
            }}
            onScheduleFollowUp={(id) => setFollowUpModal({ open: true, customerId: id })}
            onOpenAddReading={(customer, prefill) =>
              setReadingModal({ open: true, customer, prefill: prefill || null })
            }
            onExtractScreenshot={async (customer, imageBase64, mimeType) => {
              const extracted = await extractReadingFromImage(imageBase64, mimeType);
              updateDb((prev) => ({
                ...prev,
                telemetry: {
                  ...prev.telemetry,
                  totalRequests: prev.telemetry.totalRequests + 1,
                  succeededRequests: prev.telemetry.succeededRequests + 1,
                  promptTokens: prev.telemetry.promptTokens + extracted.usage.promptTokens,
                  outputTokens: prev.telemetry.outputTokens + extracted.usage.outputTokens,
                  totalTokens: prev.telemetry.totalTokens + extracted.usage.totalTokens,
                  lastModel: extracted.modelUsed,
                  lastStatus: 'Vision extracted',
                },
              }));
              setReadingModal({
                open: true,
                customer,
                prefill: { ...extracted.reading, source_type: 'screenshot' },
              });
            }}
            onNavigate={navigateTo}
            onAskBriefing={() => {
              setActivePage('home');
              void handleSendMessage("Give me today's coaching summary and follow-up plan.");
            }}
            onCreateBestCertificate={(custId) => {
              setActiveCustomerId(custId);
              setReportVoiceOverride({ reportType: 'certificate', nonce: Date.now() });
              setActivePage('reports');
            }}
          />
        )}

        {activePage === 'reports' && !isIntroLocked && (
          <ReportsPage
            coach={db.coach}
            customers={db.customers}
            readings={db.readings}
            customerPhotos={db.customerPhotos || []}
            savedReports={db.savedReports}
            selectedCustomerId={activeCustomer?.id || ''}
            onSelectCustomer={setActiveCustomerId}
            onSaveReport={saveReportRecord}
            onDeleteReport={(id) => {
              updateDb((prev) => ({
                ...prev,
                savedReports: prev.savedReports.filter((r) => r.id !== id),
              }));
              const uid = authUserRef.current?.uid;
              if (uid) {
                void deleteSavedReportCloud(uid, id).catch((err) =>
                  console.error('[HerbaRAJ deleteSavedReportCloud]', err)
                );
              }
            }}
            voiceOverride={reportVoiceOverride}
          />
        )}

        {activePage === 'followups' && !isIntroLocked && (
          <FollowUpsPage
            customers={db.customers}
            followUps={db.followUps}
            onSchedule={() => setFollowUpModal({ open: true, customerId: activeCustomer?.id })}
            onComplete={completeFollowUpById}
            onDelete={(id) => {
              updateDb((prev) => ({
                ...prev,
                followUps: prev.followUps.filter((f) => f.id !== id),
              }));
              const uid = authUserRef.current?.uid;
              if (uid) {
                void deleteFollowUpCloud(uid, id).catch((err) =>
                  console.error('[HerbaRAJ deleteFollowUpCloud]', err)
                );
              }
            }}
            onOpenCustomerMetrics={(id) => {
              setActiveCustomerId(id);
              navigateTo('customers', 'metrics');
            }}
          />
        )}

        {activePage === 'products' && (
          <ProductsPage
            customProducts={db.customProducts}
            onAddProduct={() => setProductModal({ open: true, editing: null })}
            onEditProduct={(product) => setProductModal({ open: true, editing: product })}
            onAskHerbaAboutProduct={(product, viewStyle) => {
              setActivePage('home');
              void handleSendMessage(
                `Explain "${product.name}" in ${viewStyle} style using our verified catalog entry and include its citation.`
              );
            }}
            onAskHerbaAboutTopic={(topic, viewStyle) => {
              setActivePage('home');
              void handleSendMessage(
                `Explain "${topic.title}" in ${viewStyle} style using our verified Herbalife Fitness Manual & Knowledge Base and include its citation.`
              );
            }}
          />
        )}

        {activePage === 'settings' && !isIntroLocked && (
          <SettingsPage
            coach={db.coach}
            settings={db.settings}
            telemetry={db.telemetry}
            fullDb={db}
            memory={memory}
            coachEmail={authUser.email || db.coach.email}
            userAccess={scopedUserAccess}
            isAdminUser={isAdminUser}
            currentUserUid={authUser.uid}
            focusAdminUsersNonce={adminUsersFocusNonce}
            siteLive={siteLive}
            site404Message={site404Message}
            siteToggleBusy={siteToggleBusy}
            onSetSiteLive={handleSetSiteLive}
            onSaveSite404Message={handleSaveSite404Message}
            onApplyActivationKey={handleApplyActivationKey}
            onUpdateCoach={(coach: CoachProfile) => {
              const nextCoach = { ...coach, profileCompleted: true };
              updateDb((prev) => ({ ...prev, coach: nextCoach }));
              const uid = authUserRef.current?.uid;
              if (uid) {
                void updateCoachProfileCloud(uid, nextCoach).catch((err) =>
                  console.error('[HerbaRAJ updateCoachProfileCloud]', err)
                );
              }
            }}
            onUpdateSettings={handleApplySettings}
            onUpdateMemory={handleUpdateMemory}
            onDeviceMicConfigChange={() => {
              if (voiceRef.current?.isVoiceRunning()) {
                void startVoiceSession(true);
              }
            }}
            onClearChatHistory={() => {
              const idsToDelete = Array.from(
                new Set([...cloudMessageIdsRef.current, ...transcriptRef.current.map((m) => m.id)])
              );
              cloudMessageIdsRef.current = [];
              const uid = authUserRef.current?.uid;
              if (uid && idsToDelete.length > 0) {
                void clearChatMessagesCloud(uid, idsToDelete).catch((err) =>
                  console.error('[HerbaRAJ clearChatMessagesCloud]', err)
                );
              }
              chatHistoryRef.current = [];
              handleUpdateMemory({ ...memoryRef.current, lastSessionSummary: '' });
              setTranscript([
                {
                  id: `fresh-${Date.now()}`,
                  role: 'herba',
                  text: buildProactiveBriefing(db),
                  timestamp: new Date().toISOString(),
                },
              ]);
            }}
            onSwitchAccount={() => void handleSwitchAccount()}
            onSignOut={() => void handleSignOut()}
            onPreviewVoice={async (voiceName, language) => {
              voiceRef.current?.unlockAudio();
              const voiceLabel = getVoiceDisplayName(voiceName);
              const sample =
                language === 'ta-IN'
                  ? `வணக்கம் ${db.coach.name}! நான் ஹெர்பா, ${voiceLabel} குரலில் பேசுகிறேன். இன்று உங்கள் வாடிக்கையாளர்களின் ஆரோக்கிய முன்னேற்றத்தைப் பார்க்கலாமா?`
                  : language === 'tanglish'
                  ? `Vanakkam ${db.coach.name}! Naan Herba, ${voiceLabel} voice-la pesuren. Inniku unga customers-oda wellness progress paarkalaama?`
                  : `Hello ${db.coach.name}, this is Herba speaking with the ${voiceLabel} voice. Ready to support your wellness coaching today.`;
              await voiceRef.current?.speakText(sample, voiceName, language);
            }}
            onRestoreBackup={(restored) => {
              const normalizedCoach: CoachProfile = {
                ...restored.coach,
                profileCompleted: true,
              };
              const restoredWithProfile: HerbaDatabase = {
                ...restored,
                customerPhotos: Array.isArray(restored.customerPhotos) ? restored.customerPhotos : [],
                coach: normalizedCoach,
              };
              dbRef.current = restoredWithProfile;
              setDb(restoredWithProfile);
              void saveDatabase(restoredWithProfile);
              setActiveCustomerId(restoredWithProfile.customers[0]?.id || '');

              const uid = authUserRef.current?.uid;
              if (uid) {
                void (async () => {
                  try {
                    await updateCoachProfileCloud(uid, normalizedCoach);
                    await updateCoachSettingsCloud(uid, restoredWithProfile.settings);
                    // Customers FIRST so Firestore customerExists() rule succeeds on dependent docs
                    await Promise.all(
                      restoredWithProfile.customers.map((c) => upsertCustomerCloud(uid, c))
                    );
                    await Promise.all([
                      ...restoredWithProfile.readings.map((r) =>
                        createReadingIfMissingCloud(uid, r)
                      ),
                      ...restoredWithProfile.followUps.map((f) =>
                        createFollowUpIfMissingCloud(uid, f)
                      ),
                      ...restoredWithProfile.customProducts.map((p) =>
                        upsertCustomProductCloud(uid, p, false)
                      ),
                      ...restoredWithProfile.savedReports.map((rep) =>
                        createSavedReportIfMissingCloud(uid, rep)
                      ),
                      ...(restoredWithProfile.customerPhotos || []).map((photo) =>
                        createCustomerPhotoIfMissingCloud(uid, photo)
                      ),
                    ]);
                  } catch (err) {
                    console.error('[HerbaRAJ cloud backup restore]', err);
                  }
                })();
              }
            }}
            onResetToSampleData={() => {
              const uid = authUserRef.current?.uid;
              const fresh = createSeedDatabase();
              const merged: HerbaDatabase = {
                ...fresh,
                coach: { ...db.coach, profileCompleted: true },
                settings: db.settings,
              };
              dbRef.current = merged;
              setDb(merged);
              void saveDatabase(merged);
              setActiveCustomerId(merged.customers[0]?.id || '');
              if (uid) {
                void seedStarterCustomersCloud(uid).catch((err) =>
                  console.error('[HerbaRAJ seedStarterCustomersCloud]', err)
                );
              }
            }}
          />
        )}
      </main>

      {/* Responsive Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[56px] bg-deep-forest/95 backdrop-blur border-t border-mist-sage/20 px-1.5 py-1 flex items-center justify-around overflow-x-auto no-scrollbar"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          const locked = isIntroLocked && item.id !== 'home' && item.id !== 'products';
          return (
            <button
              key={item.id}
              type="button"
              disabled={locked}
              onClick={() => setActivePage(item.id)}
              className={`flex flex-col items-center justify-center px-2 py-1 rounded-lg min-w-[44px] h-[44px] text-[10px] font-semibold transition-colors shrink-0 ${
                active
                  ? 'text-botanical-cream bg-rich-moss'
                  : locked
                  ? 'text-mist-sage/30'
                  : 'text-mist-sage'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {customerModal.open && (
        <CustomerModal
          initial={customerModal.editing}
          onClose={() => setCustomerModal({ open: false, editing: null })}
          onSave={(data, existingId) => {
            if (existingId) {
              editCustomer(existingId, data);
            } else {
              addCustomer(data);
            }
          }}
        />
      )}

      {readingModal.open && readingModal.customer && (
        <ReadingModal
          customer={readingModal.customer}
          prefill={readingModal.prefill}
          existingReadings={db.readings.filter((r) => r.customer_id === readingModal.customer!.id)}
          onClose={() => setReadingModal({ open: false, customer: null, prefill: null })}
          onSave={(reading) => addReading(reading)}
        />
      )}

      {showHandoffReviewModal && handoffDraft && (
        <HandoffReviewModal
          draft={handoffDraft}
          onClose={() => {
            setShowHandoffReviewModal(false);
            setHandoffDraft(null);
            chatHistoryRef.current = [];
          }}
          onConfirmSave={(data) => {
            const created = addCustomer(data);
            setHandoffDraft(null);
            chatHistoryRef.current = [];
            setTranscript((prev) => [
              ...prev,
              {
                id: `saved-intro-${Date.now()}`,
                role: 'herba',
                text: `Profile saved for ${created.name}! Returned to Coach Mode with full workspace access.`,
                timestamp: new Date().toISOString(),
              },
            ]);
            setAvatarEmotion('happy');
          }}
        />
      )}

      {productModal.open && (
        <ProductModal
          initial={productModal.editing}
          categories={categories}
          onClose={() => setProductModal({ open: false, editing: null })}
          onSave={(prod) => {
            const exists = Boolean(dbRef.current?.customProducts.some((p) => p.id === prod.id));
            updateDb((prev) => ({
              ...prev,
              customProducts: exists
                ? prev.customProducts.map((p) => (p.id === prod.id ? prod : p))
                : [prod, ...prev.customProducts],
            }));
            const uid = authUserRef.current?.uid;
            if (uid) {
              void upsertCustomProductCloud(uid, prod, exists).catch((err) =>
                console.error('[HerbaRAJ upsertCustomProductCloud]', err)
              );
            }
          }}
        />
      )}

      {followUpModal.open && (
        <FollowUpModal
          customers={db.customers}
          defaultCustomerId={followUpModal.customerId}
          onClose={() => setFollowUpModal({ open: false })}
          onSave={(customerId, dueAt, summary) => {
            addFollowUp({ customer_id: customerId, due_at: dueAt, summary, status: 'pending' });
          }}
        />
      )}

      {photoStudioCustomer && (
        <CustomerPhotoStudioModal
          customer={photoStudioCustomer}
          photos={db.customerPhotos || []}
          onClose={() => setPhotoStudioCustomer(null)}
          onAddPhoto={addCustomerPhoto}
          onDeletePhoto={deleteCustomerPhoto}
        />
      )}

      {voiceEmailDraft && (
        <VoiceEmailDispatchModal
          coach={db.coach}
          draft={voiceEmailDraft}
          onClose={() => setVoiceEmailDraft(null)}
          onSaveCustomerEmail={(customerId, email) => {
            editCustomer(customerId, { email });
          }}
        />
      )}

      {voiceWhatsAppDraft && (
        <VoiceWhatsAppDispatchModal
          coach={db.coach}
          draft={voiceWhatsAppDraft}
          onClose={() => setVoiceWhatsAppDraft(null)}
          onSaveCustomerPhone={(customerId, phone) => {
            editCustomer(customerId, { phone });
          }}
        />
      )}

      {voiceSpotlight && !isIntroLocked && (
        <VoiceSpotlightOverlay
          spotlight={voiceSpotlight}
          durationMs={5000}
          onDismiss={() => setVoiceSpotlight(null)}
          onEditCustomerMetrics={(customerId) => {
            const target = db.customers.find((c) => c.id === customerId);
            if (!target) return;
            setActiveCustomerId(target.id);
            const latest = db.readings
              .filter((r) => r.customer_id === target.id)
              .sort((a, b) => b.measured_at.localeCompare(a.measured_at))[0];
            setReadingModal({
              open: true,
              customer: target,
              prefill: latest || null,
            });
          }}
          onEditCustomerProfile={(customerId) => {
            const target = db.customers.find((c) => c.id === customerId);
            if (!target) return;
            setActiveCustomerId(target.id);
            setCustomerModal({ open: true, editing: target });
          }}
          onOpenFullMetrics={(customerId) => {
            setActiveCustomerId(customerId);
            navigateTo('customers', 'metrics');
          }}
          onOpenEmailForCustomer={(customerId, emailType) => {
            const target = db.customers.find((c) => c.id === customerId);
            if (!target) return;
            void executeHerbaTool(
              'send_customer_email',
              { customer_name: target.name, email_type: emailType },
              toolCtx
            );
          }}
          onCompleteFollowUp={(followUpId) => {
            completeFollowUpById(followUpId);
          }}
          onOpenFollowUpsPage={() => {
            navigateTo('followups');
          }}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
