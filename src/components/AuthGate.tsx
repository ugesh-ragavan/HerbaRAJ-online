import React, { useState } from 'react';
import {
  ShieldCheck,
  Sparkles,
  Brain,
  Cloud,
  LogIn,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  KeyRound,
  Crown,
} from 'lucide-react';
import { HerbaBrandMark } from './HerbaAvatar';
import { ActivationPinInput } from './ActivationPinInput';
import type { CoachProfile } from '../types';
import {
  isValidKeyFormat,
  normalizeActivationKey,
  type KeyValidationResult,
  type UserRole,
} from '../services/activationService';

export interface CoachRegistrationPayload {
  activationKey: string;
  method: 'email' | 'google';
  email: string;
  password?: string;
  profile: Omit<CoachProfile, 'email' | 'profileCompleted'>;
  styleNotes: string;
  seedSampleData: boolean;
}

interface CoachSignInScreenProps {
  onSignInWithGoogle: () => Promise<void>;
  onSignInWithEmail: (email: string, password: string) => Promise<void>;
  onVerifyActivationKey: (rawKey: string) => Promise<KeyValidationResult>;
  onCompleteRegistration: (payload: CoachRegistrationPayload) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  error: string | null;
  infoNotice?: string | null;
  loading: boolean;
  onBackTo404?: () => void;
}

export const CoachSignInScreen: React.FC<CoachSignInScreenProps> = ({
  onSignInWithGoogle,
  onSignInWithEmail,
  onVerifyActivationKey,
  onCompleteRegistration,
  onResetPassword,
  error,
  infoNotice,
  loading,
  onBackTo404,
}) => {
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [activationKey, setActivationKey] = useState('');
  const [verifyingKey, setVerifyingKey] = useState(false);
  const [verifiedSignupKey, setVerifiedSignupKey] = useState<{
    code: string;
    role: UserRole;
  } | null>(null);

  // Sign-In credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetSentMsg, setResetSentMsg] = useState<string | null>(null);

  // Step 2: Coach Record & Account Setup form state (no account created until submitted)
  const [coachName, setCoachName] = useState('');
  const [businessName, setBusinessName] = useState('HerbaRAJ Wellness Studio');
  const [phone, setPhone] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('en-IN');
  const [preferredUnits, setPreferredUnits] = useState<'metric' | 'imperial'>('metric');
  const [styleNotes, setStyleNotes] = useState('');
  const [seedSampleData, setSeedSampleData] = useState(true);
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regShowPassword, setRegShowPassword] = useState(false);
  const [regSubmitting, setRegSubmitting] = useState<'email' | 'google' | null>(null);
  const [regError, setRegError] = useState<string | null>(null);

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSentMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalError('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    await onSignInWithEmail(trimmedEmail, password);
  };

  const handleVerifyKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSentMsg(null);

    const normalizedKey = normalizeActivationKey(activationKey);
    if (!isValidKeyFormat(normalizedKey)) {
      setLocalError('Enter your valid 6-character activation key PIN to continue.');
      return;
    }

    setVerifyingKey(true);
    try {
      const result = await onVerifyActivationKey(normalizedKey);
      if (!result.valid || !result.role) {
        setLocalError(result.error || 'Invalid activation key. Please check your 6-character code.');
        return;
      }
      setRegError(null);
      setVerifiedSignupKey({ code: result.code, role: result.role });
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to verify activation key right now.'
      );
    } finally {
      setVerifyingKey(false);
    }
  };

  const handleCreateEmailAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedSignupKey) return;
    setRegError(null);

    if (!coachName.trim()) {
      setRegError('Please enter your coach name.');
      return;
    }
    const trimmedEmail = regEmail.trim();
    if (!trimmedEmail) {
      setRegError('Please enter your email address.');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('Passwords do not match.');
      return;
    }

    setRegSubmitting('email');
    try {
      await onCompleteRegistration({
        activationKey: verifiedSignupKey.code,
        method: 'email',
        email: trimmedEmail,
        password: regPassword,
        profile: {
          name: coachName.trim(),
          businessName: businessName.trim() || 'HerbaRAJ Wellness Studio',
          phone: phone.trim(),
          preferredLanguage,
          preferredUnits,
        },
        styleNotes: styleNotes.trim(),
        seedSampleData,
      });
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Could not create coach account.');
    } finally {
      setRegSubmitting(null);
    }
  };

  const handleCreateGoogleAccount = async () => {
    if (!verifiedSignupKey) return;
    setRegError(null);

    if (!coachName.trim()) {
      setRegError('Please enter your coach name first before creating your account with Google.');
      return;
    }

    setRegSubmitting('google');
    try {
      await onCompleteRegistration({
        activationKey: verifiedSignupKey.code,
        method: 'google',
        email: '',
        profile: {
          name: coachName.trim(),
          businessName: businessName.trim() || 'HerbaRAJ Wellness Studio',
          phone: phone.trim(),
          preferredLanguage,
          preferredUnits,
        },
        styleNotes: styleNotes.trim(),
        seedSampleData,
      });
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Could not create account with Google.');
    } finally {
      setRegSubmitting(null);
    }
  };

  const handleForgotPassword = async () => {
    setLocalError(null);
    setResetSentMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalError('Enter your email address first, then click Forgot Password.');
      return;
    }
    try {
      await onResetPassword(trimmedEmail);
      setResetSentMsg(`Password reset email sent to ${trimmedEmail}. Check your inbox.`);
    } catch {
      // Error surfaced via parent error prop
    }
  };

  const displayError = localError || error;
  const inputClass =
    'w-full rounded-xl border border-soft-border bg-white pl-9 pr-3.5 py-2.5 text-sm text-deep-forest placeholder:text-muted-text/60 focus:outline-none focus:border-rich-moss';

  // Step 2 of Sign-Up: Full Coach Record & Account Setup page (account created ONLY on submit)
  if (verifiedSignupKey) {
    const busy = loading || regSubmitting !== null;
    const step2Error = regError || error;
    return (
      <div className="min-h-[100dvh] w-screen herba-shell-bg flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
        <form
          onSubmit={handleCreateEmailAccount}
          className="max-w-xl w-full rounded-[22px] bg-inner-page text-deep-forest border border-soft-border p-5 sm:p-7 shadow-2xl space-y-4 my-auto"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-soft-border">
            <div className="flex items-center gap-2.5">
              <HerbaBrandMark size={34} />
              <div>
                <h1 className="text-lg font-extrabold text-deep-forest leading-tight">
                  Coach Record &amp; Account Setup
                </h1>
                <p className="text-xs text-muted-text">
                  Enter your studio details below to create your account and open HerbaRAJ Home.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setVerifiedSignupKey(null);
                setRegError(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-muted-text hover:text-deep-forest cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          </div>

          {/* Verified Activation Key Badge */}
          <div className="rounded-xl bg-botanical-cream border border-sage-pine px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="inline-flex items-center gap-2 font-bold text-deep-forest">
              <CheckCircle2 className="w-4 h-4 text-rich-moss shrink-0" />
              <span>
                Activation Key Verified:{' '}
                <span className="font-mono tracking-wider">{verifiedSignupKey.code}</span>
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                verifiedSignupKey.role === 'admin'
                  ? 'bg-deep-forest text-botanical-cream'
                  : 'bg-white text-rich-moss border border-soft-border'
              }`}
            >
              {verifiedSignupKey.role === 'admin' ? (
                <>
                  <Crown className="w-3 h-3" />
                  Admin Access
                </>
              ) : (
                'Coach Access'
              )}
            </span>
          </div>

          {step2Error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 leading-relaxed">
              {step2Error}
            </div>
          )}

          {/* Section 1: Coach Record Details */}
          <div className="space-y-3">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-rich-moss">
              1. Coach Record Details
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-deep-forest mb-1">Coach Name *</label>
                <input
                  required
                  maxLength={120}
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                  placeholder="e.g., Coach Ugesh"
                  className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest focus:outline-none focus:border-rich-moss"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-deep-forest mb-1">
                  Studio / Business Name
                </label>
                <input
                  maxLength={160}
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., HerbaRAJ Wellness Club"
                  className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest focus:outline-none focus:border-rich-moss"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-deep-forest mb-1">Phone Number</label>
                <input
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98400 00000"
                  className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest focus:outline-none focus:border-rich-moss"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-deep-forest mb-1">Units</label>
                <select
                  value={preferredUnits}
                  onChange={(e) => setPreferredUnits(e.target.value as 'metric' | 'imperial')}
                  className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest focus:outline-none focus:border-rich-moss"
                >
                  <option value="metric">Metric (kg, cm)</option>
                  <option value="imperial">Imperial (lb, in)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-deep-forest mb-1">
                Preferred Coaching Language
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest focus:outline-none focus:border-rich-moss"
              >
                <option value="en-IN">English (India)</option>
                <option value="en-US">English (US)</option>
                <option value="ta">Tamil (தமிழ்)</option>
                <option value="tanglish">Tanglish (Tamil + English)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-deep-forest mb-1">
                Herba Memory Note (Optional)
              </label>
              <textarea
                rows={2}
                maxLength={1000}
                value={styleNotes}
                onChange={(e) => setStyleNotes(e.target.value)}
                placeholder="e.g., Greet me warmly, focus on India Herbalife products (Afresh, Shakemate, Formula 1), keep check-in tips actionable."
                className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-xs text-deep-forest focus:outline-none focus:border-rich-moss"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl bg-white border border-soft-border p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={seedSampleData}
                onChange={(e) => setSeedSampleData(e.target.checked)}
                className="mt-0.5 accent-rich-moss"
              />
              <span className="text-xs text-deep-forest leading-relaxed">
                <span className="font-bold">Include 3 starter sample customers</span> (Suganthi, Ravi
                Kumar, Priya Nair) so I can explore progress charts and reports right away.
              </span>
            </label>
          </div>

          {/* Section 2: Login Credentials */}
          <div className="space-y-3 pt-2 border-t border-soft-border">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-rich-moss">
              2. Create Your Login
            </div>

            <div>
              <label className="block text-xs font-bold text-deep-forest mb-1">Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="coach@example.com"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-deep-forest mb-1">Password *</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={regShowPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className={`${inputClass} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setRegShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-text hover:text-deep-forest cursor-pointer"
                    aria-label={regShowPassword ? 'Hide password' : 'Show password'}
                  >
                    {regShowPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-deep-forest mb-1">
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={regShowPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rich-moss px-4 py-3 text-sm font-bold text-light-text hover:bg-deep-forest disabled:opacity-60 transition-colors shadow-sm cursor-pointer"
            >
              {regSubmitting === 'email' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating Account &amp; Workspace...
                </>
              ) : (
                <>
                  Create Account &amp; Enter HerbaRAJ
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-soft-border" />
              <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-muted-text">
                or create account with
              </span>
              <div className="flex-grow border-t border-soft-border" />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCreateGoogleAccount()}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-soft-border bg-white px-4 py-2.5 text-sm font-bold text-deep-forest hover:bg-botanical-cream/60 disabled:opacity-60 transition-colors shadow-xs cursor-pointer"
            >
              {regSubmitting === 'google' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Connecting Google &amp; Creating Workspace...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.17 3.57-8.86z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l4-3.1z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.1c.94-2.84 3.59-4.95 6.71-4.95z"
                    />
                  </svg>
                  Create Account with Google
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-screen herba-shell-bg flex items-center justify-center p-4 sm:p-6 text-light-text">
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 rounded-[24px] overflow-hidden border border-mist-sage/20 bg-deep-forest/90 shadow-2xl">
        {/* Left Brand & Benefits Column */}
        <div className="md:col-span-6 p-7 sm:p-9 flex flex-col justify-between bg-gradient-to-br from-deep-forest via-dark-surface to-rich-moss">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <HerbaBrandMark size={42} />
              <div>
                <div className="text-xl font-extrabold tracking-tight text-light-text">HerbaRAJ</div>
                <div className="text-xs text-mist-sage">Wellness Coaching Workspace &amp; AI Partner</div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight text-light-text">
                Private Cloud Memory for Your Wellness Practice
              </h1>
              <p className="text-sm text-soft-border leading-relaxed">
                Sign in with Email &amp; Password or Google to load your coach profile, your customers&apos;
                body composition records, follow-ups, and Herba&apos;s conversation memory from Firebase.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex items-start gap-3 rounded-xl bg-deep-forest/60 border border-mist-sage/15 p-3">
                <Brain className="w-4 h-4 text-botanical-cream mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-light-text">Continuous Herba Memory</div>
                  <div className="text-[11px] text-mist-sage mt-0.5">
                    Remembers your previous chats, preferred language, voice, and coaching notes automatically.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl bg-deep-forest/60 border border-mist-sage/15 p-3">
                <Cloud className="w-4 h-4 text-botanical-cream mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-light-text">Coach-Scoped Cloud Fetch</div>
                  <div className="text-[11px] text-mist-sage mt-0.5">
                    After login, only your studio details and your own customers, scans, follow-ups, and reports are loaded.
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl bg-deep-forest/60 border border-mist-sage/15 p-3">
                <ShieldCheck className="w-4 h-4 text-botanical-cream mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-light-text">Coach-Isolated Privacy</div>
                  <div className="text-[11px] text-mist-sage mt-0.5">
                    Every record is locked strictly to your coach account with Firestore security rules.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-mist-sage/75 pt-6">
            Powered by Gemini Live Voice &amp; Verified Herbalife Product Catalog + Fitness Manual
          </div>
        </div>

        {/* Right Sign-In / Activation Key Sign-Up Column */}
        <div className="md:col-span-6 bg-inner-page text-deep-forest p-7 sm:p-8 flex flex-col justify-center">
          <div className="space-y-4">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 rounded-xl bg-botanical-cream/70 p-1 border border-soft-border">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('signin');
                  setLocalError(null);
                  setResetSentMsg(null);
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                  authTab === 'signin'
                    ? 'bg-rich-moss text-light-text shadow-sm'
                    : 'text-muted-text hover:text-deep-forest'
                }`}
              >
                Coach Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('signup');
                  setLocalError(null);
                  setResetSentMsg(null);
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                  authTab === 'signup'
                    ? 'bg-rich-moss text-light-text shadow-sm'
                    : 'text-muted-text hover:text-deep-forest'
                }`}
              >
                New Coach Sign Up
              </button>
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-rich-moss mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                {authTab === 'signin'
                  ? 'Email/Password or Google Sign In'
                  : 'Step 1 of 2 · Activation Key Verification'}
              </div>
              <h2 className="text-xl font-extrabold text-deep-forest">
                {authTab === 'signin' ? 'Welcome Back, Coach' : 'Enter Activation Key PIN'}
              </h2>
            </div>

            {infoNotice && (
              <div className="rounded-xl bg-botanical-cream border border-sage-pine px-3.5 py-2 text-xs font-medium text-deep-forest flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-rich-moss shrink-0" />
                <span>{infoNotice}</span>
              </div>
            )}

            {resetSentMsg && (
              <div className="rounded-xl bg-botanical-cream border border-sage-pine px-3.5 py-2 text-xs font-medium text-deep-forest flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-rich-moss shrink-0" />
                <span>{resetSentMsg}</span>
              </div>
            )}

            {displayError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 leading-relaxed">
                {displayError}
              </div>
            )}

            {authTab === 'signup' ? (
              /* Step 1: Enter 6-char Activation Key PIN -> proceeds to Coach Record page */
              <form onSubmit={handleVerifyKeySubmit} className="space-y-4">
                <div className="rounded-xl bg-botanical-cream/70 border border-sage-pine/50 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs font-extrabold text-deep-forest">
                      <KeyRound className="w-3.5 h-3.5 text-rich-moss" />
                      6-Character Activation Key PIN *
                    </label>
                    <span className="text-[10px] font-mono font-bold text-rich-moss tabular-nums">
                      {activationKey.length}/6
                    </span>
                  </div>
                  <ActivationPinInput
                    value={activationKey}
                    onChange={(next) => {
                      setActivationKey(next);
                      setLocalError(null);
                    }}
                    disabled={verifyingKey || loading}
                    autoFocus
                  />
                  <p className="text-[11px] text-muted-text leading-relaxed">
                    Once your key is verified, you&apos;ll enter your coach record details to create your
                    account and open HerbaRAJ Home.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={verifyingKey || loading || activationKey.length !== 6}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rich-moss px-4 py-3 text-sm font-bold text-light-text hover:bg-deep-forest disabled:opacity-55 transition-colors shadow-sm cursor-pointer"
                >
                  {verifyingKey ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Verifying Activation Key...
                    </>
                  ) : (
                    <>
                      Verify Key &amp; Continue
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              /* Coach Sign In — opens Herba Home directly for activated accounts */
              <>
                <form onSubmit={handleSignInSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-deep-forest mb-1">Email Address</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="coach@example.com"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-deep-forest">Password</label>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void handleForgotPassword()}
                        className="text-[11px] font-semibold text-rich-moss hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-text hover:text-deep-forest cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rich-moss px-4 py-2.5 text-sm font-bold text-light-text hover:bg-deep-forest disabled:opacity-60 transition-colors shadow-sm cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" />
                        Sign In with Email
                      </>
                    )}
                  </button>
                </form>

                {/* Divider */}
                <div className="relative flex items-center py-0.5">
                  <div className="flex-grow border-t border-soft-border" />
                  <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-muted-text">
                    or continue with
                  </span>
                  <div className="flex-grow border-t border-soft-border" />
                </div>

                {/* Google Provider Button */}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setLocalError(null);
                    setResetSentMsg(null);
                    void onSignInWithGoogle();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-soft-border bg-white px-4 py-2.5 text-sm font-bold text-deep-forest hover:bg-botanical-cream/60 disabled:opacity-60 transition-colors shadow-xs cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.17 3.57-8.86z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l4-3.1z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.1c.94-2.84 3.59-4.95 6.71-4.95z"
                    />
                  </svg>
                  Sign In with Google
                </button>
              </>
            )}

            <p className="text-[11px] text-muted-text leading-relaxed text-center">
              Your login stays saved in this browser until you click Sign Out or Switch Account in Settings.
            </p>

            {onBackTo404 && (
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={onBackTo404}
                  className="text-[11px] font-semibold text-muted-text hover:text-deep-forest underline cursor-pointer"
                >
                  Back to 404 screen
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CoachSignupOnboardingProps {
  initialProfile: CoachProfile;
  initialStyleNotes: string;
  onComplete: (profile: CoachProfile, styleNotes: string, seedSampleData: boolean) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const CoachSignupOnboarding: React.FC<CoachSignupOnboardingProps> = ({
  initialProfile,
  initialStyleNotes,
  onComplete,
  onSignOut,
}) => {
  const [name, setName] = useState(initialProfile.name || '');
  const [businessName, setBusinessName] = useState(
    initialProfile.businessName || 'HerbaRAJ Wellness Studio'
  );
  const [phone, setPhone] = useState(initialProfile.phone || '');
  const [preferredLanguage, setPreferredLanguage] = useState(
    initialProfile.preferredLanguage && initialProfile.preferredLanguage !== 'en'
      ? initialProfile.preferredLanguage
      : 'en-IN'
  );
  const [preferredUnits, setPreferredUnits] = useState<'metric' | 'imperial'>(
    initialProfile.preferredUnits || 'metric'
  );
  const [styleNotes, setStyleNotes] = useState(initialStyleNotes || '');
  const [seedSampleData, setSeedSampleData] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your coach display name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onComplete(
        {
          ...initialProfile,
          name: name.trim(),
          businessName: businessName.trim() || 'HerbaRAJ Wellness Studio',
          phone: phone.trim(),
          preferredLanguage,
          preferredUnits,
          profileCompleted: true,
        },
        styleNotes.trim(),
        seedSampleData
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save coach profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen w-screen herba-shell-bg flex items-center justify-center p-4 sm:p-6">
      <form
        onSubmit={handleSubmit}
        className="max-w-lg w-full rounded-[22px] bg-inner-page text-deep-forest border border-soft-border p-6 sm:p-7 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-soft-border">
          <div className="flex items-center gap-2.5">
            <HerbaBrandMark size={34} />
            <div>
              <h1 className="text-lg font-extrabold text-deep-forest">Complete Coach Registration</h1>
              <p className="text-xs text-muted-text">{initialProfile.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="text-xs font-semibold text-muted-text hover:text-deep-forest cursor-pointer"
          >
            Switch Account
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-deep-forest mb-1">Coach Name *</label>
            <input
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Coach Ugesh"
              className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-deep-forest mb-1">Studio / Business Name</label>
            <input
              maxLength={160}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g., HerbaRAJ Wellness Club"
              className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-deep-forest mb-1">Phone Number</label>
            <input
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98400 00000"
              className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-deep-forest mb-1">Units</label>
            <select
              value={preferredUnits}
              onChange={(e) => setPreferredUnits(e.target.value as 'metric' | 'imperial')}
              className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest"
            >
              <option value="metric">Metric (kg, cm)</option>
              <option value="imperial">Imperial (lb, in)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-deep-forest mb-1">Preferred Coaching Language</label>
          <select
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value)}
            className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-sm text-deep-forest"
          >
            <option value="en-IN">English (India)</option>
            <option value="en-US">English (US)</option>
            <option value="ta">Tamil (தமிழ்)</option>
            <option value="tanglish">Tanglish (Tamil + English)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-deep-forest mb-1">
            Herba Memory Note (Optional)
          </label>
          <textarea
            rows={2}
            maxLength={1000}
            value={styleNotes}
            onChange={(e) => setStyleNotes(e.target.value)}
            placeholder="e.g., Greet me warmly, focus on India Herbalife products (Afresh, Shakemate, Formula 1), keep check-in tips actionable."
            className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-xs text-deep-forest"
          />
        </div>

        <label className="flex items-start gap-2.5 rounded-xl bg-white border border-soft-border p-3 cursor-pointer">
          <input
            type="checkbox"
            checked={seedSampleData}
            onChange={(e) => setSeedSampleData(e.target.checked)}
            className="mt-0.5 accent-rich-moss"
          />
          <span className="text-xs text-deep-forest leading-relaxed">
            <span className="font-bold">Include 3 starter sample customers</span> (Suganthi, Ravi Kumar, Priya Nair) so I can test progress charts and reports right away.
          </span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rich-moss px-4 py-3 text-sm font-bold text-light-text hover:bg-deep-forest disabled:opacity-60 transition-colors cursor-pointer"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving Workspace to Firebase...
            </>
          ) : (
            <>
              Save &amp; Enter HerbaRAJ
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
};
