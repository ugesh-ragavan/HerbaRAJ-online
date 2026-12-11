import React, { useState } from 'react';
import {
  KeyRound,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  LogOut,
  ArrowLeftRight,
  Lock,
  Settings,
} from 'lucide-react';
import { HerbaBrandMark } from './HerbaAvatar';
import { ActivationPinInput } from './ActivationPinInput';
import { isValidKeyFormat, normalizeActivationKey } from '../services/activationService';

interface AccountActivationScreenProps {
  userEmail: string;
  userName: string;
  onActivate: (keyCode: string) => Promise<{ role: 'admin' | 'coach'; code: string }>;
  onSwitchAccount: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const AccountActivationScreen: React.FC<AccountActivationScreenProps> = ({
  userEmail,
  userName,
  onActivate,
  onSwitchAccount,
  onSignOut,
}) => {
  const [keyCode, setKeyCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const normalized = normalizeActivationKey(keyCode);
    if (!isValidKeyFormat(normalized)) {
      setError('Please enter a valid 6-character activation key (letters and numbers).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onActivate(normalized);
      setSuccessMsg(
        `Account activated with ${res.role === 'admin' ? 'Admin' : 'Coach'} access (${res.code}). Opening workspace...`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not activate account. Check your 6-character key and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-screen herba-shell-bg flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full rounded-[22px] bg-inner-page text-deep-forest border border-soft-border p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-soft-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <HerbaBrandMark size={34} />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-rich-moss">
                <Settings className="w-3 h-3" />
                Settings · Account Activation
              </div>
              <h1 className="text-lg font-extrabold text-deep-forest leading-tight truncate">
                Activate HerbaRAJ
              </h1>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-2 py-1 text-[10px] font-bold text-amber-900 shrink-0">
            <Lock className="w-3 h-3" />
            Pending Key
          </span>
        </div>

        <div className="rounded-xl bg-white border border-soft-border px-3.5 py-2.5 text-xs space-y-0.5">
          <div className="font-bold text-deep-forest truncate">{userName || 'Coach Account'}</div>
          <div className="text-muted-text truncate">{userEmail}</div>
        </div>

        <p className="text-xs text-muted-text leading-relaxed">
          Enter your 6-character activation key below to unlock HerbaRAJ. If you already have an
          existing coach account, all your saved customers, readings, and reports will load
          immediately after activation.
        </p>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 leading-relaxed">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl bg-botanical-cream border border-sage-pine px-3.5 py-2.5 text-xs font-semibold text-deep-forest flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-rich-moss shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-deep-forest">
                <KeyRound className="w-3.5 h-3.5 text-rich-moss" />
                6-Character Activation Key PIN
              </label>
              <span className="text-[11px] font-mono font-bold text-muted-text tabular-nums">
                {keyCode.length}/6
              </span>
            </div>
            <ActivationPinInput
              value={keyCode}
              onChange={(next) => {
                setKeyCode(next);
                setError(null);
              }}
              disabled={submitting}
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={submitting || keyCode.length !== 6}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rich-moss px-4 py-3 text-sm font-bold text-light-text hover:bg-deep-forest disabled:opacity-55 transition-colors shadow-sm cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifying Key...
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4" />
                Activate Account
              </>
            )}
          </button>
        </form>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-soft-border">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void onSwitchAccount()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream/60 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-rich-moss" />
            Switch Account
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-bold text-muted-text hover:text-deep-forest hover:bg-botanical-cream/60 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};

interface AccountSuspendedScreenProps {
  userEmail: string;
  onSwitchAccount: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const AccountSuspendedScreen: React.FC<AccountSuspendedScreenProps> = ({
  userEmail,
  onSwitchAccount,
  onSignOut,
}) => {
  return (
    <div className="min-h-[100dvh] w-screen herba-shell-bg flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full rounded-[22px] bg-inner-page text-deep-forest border border-red-200 p-6 sm:p-7 shadow-2xl space-y-5 text-center">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-red-100 border border-red-200 flex items-center justify-center text-red-700">
          <ShieldAlert className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl font-extrabold text-deep-forest">Account Access Disabled</h1>
          <p className="text-xs text-muted-text leading-relaxed">
            Access for <strong className="text-deep-forest">{userEmail}</strong> has been disabled by
            an administrator. Please contact your HerbaRAJ studio admin to re-enable your account.
          </p>
        </div>

        <div className="flex items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => void onSwitchAccount()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rich-moss bg-white px-3.5 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-rich-moss" />
            Switch Account
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-deep-forest px-3.5 py-2 text-xs font-bold text-light-text hover:bg-rich-moss cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};
