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
      <div className="max-w-md w-full rounded-[22px] bg-[#F2F6EE] text-[#0F2A1D] border border-[#C9D8C7] p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#C9D8C7]">
          <div className="flex items-center gap-2.5 min-w-0">
            <HerbaBrandMark size={34} />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#375534]">
                <Settings className="w-3 h-3" />
                Settings · Account Activation
              </div>
              <h1 className="text-lg font-extrabold text-[#0F2A1D] leading-tight truncate">
                Activate HerbaRAJ
              </h1>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-300 px-2 py-1 text-[10px] font-bold text-amber-900 shrink-0">
            <Lock className="w-3 h-3" />
            Pending Key
          </span>
        </div>

        <div className="rounded-xl bg-white border border-[#C9D8C7] px-3.5 py-2.5 text-xs space-y-0.5">
          <div className="font-bold text-[#0F2A1D] truncate">{userName || 'Coach Account'}</div>
          <div className="text-[#4A6650] truncate">{userEmail}</div>
        </div>

        <p className="text-xs text-[#4A6650] leading-relaxed">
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
          <div className="rounded-xl bg-[#E3EED4] border border-[#6B9071] px-3.5 py-2.5 text-xs font-semibold text-[#0F2A1D] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#375534] shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0F2A1D] mb-1.5">
              6-Character Activation Key
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#375534] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                maxLength={6}
                autoComplete="off"
                spellCheck={false}
                value={keyCode}
                onChange={(e) => {
                  setKeyCode(normalizeActivationKey(e.target.value));
                  setError(null);
                }}
                placeholder="XXXXXX"
                className="w-full rounded-xl border border-[#6B9071] bg-white pl-10 pr-14 py-3 text-base font-mono font-bold tracking-[0.26em] uppercase text-[#0F2A1D] placeholder:text-[#4A6650]/45 focus:outline-none focus:border-[#0F2A1D]"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono font-bold text-[#4A6650] tabular-nums">
                {keyCode.length}/6
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || keyCode.length !== 6}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#375534] px-4 py-3 text-sm font-bold text-[#F5F9EF] hover:bg-[#0F2A1D] disabled:opacity-55 transition-colors shadow-sm cursor-pointer"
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

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#C9D8C7]">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void onSwitchAccount()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs font-bold text-[#0F2A1D] hover:bg-[#E3EED4]/60 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#375534]" />
            Switch Account
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs font-bold text-[#4A6650] hover:text-[#0F2A1D] hover:bg-[#E3EED4]/60 cursor-pointer"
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
      <div className="max-w-md w-full rounded-[22px] bg-[#F2F6EE] text-[#0F2A1D] border border-red-200 p-6 sm:p-7 shadow-2xl space-y-5 text-center">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-red-100 border border-red-200 flex items-center justify-center text-red-700">
          <ShieldAlert className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl font-extrabold text-[#0F2A1D]">Account Access Suspended</h1>
          <p className="text-xs text-[#4A6650] leading-relaxed">
            Access for <strong className="text-[#0F2A1D]">{userEmail}</strong> has been paused by
            an administrator. Please contact your HerbaRAJ studio admin to restore access.
          </p>
        </div>

        <div className="flex items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => void onSwitchAccount()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#375534] bg-white px-3.5 py-2 text-xs font-bold text-[#0F2A1D] hover:bg-[#E3EED4] cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#375534]" />
            Switch Account
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2A1D] px-3.5 py-2 text-xs font-bold text-[#F5F9EF] hover:bg-[#375534] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};
