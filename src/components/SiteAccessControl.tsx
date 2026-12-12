import React, { useEffect } from 'react';
import { Loader2, Shield, LogOut, KeyRound, X, Eye } from 'lucide-react';
import { DEFAULT_404_MESSAGE } from '../services/siteAccess';

interface AdminLiveToggleButtonProps {
  isLive: boolean;
  busy: boolean;
  error: string | null;
  onSetLive: (nextLive: boolean) => void;
  variant?: 'sidebar' | 'mobile-bar' | 'floating';
}

export const AdminLiveToggleButton: React.FC<AdminLiveToggleButtonProps> = ({
  isLive,
  busy,
  error,
  onSetLive,
  variant = 'sidebar',
}) => {
  if (variant === 'mobile-bar') {
    return (
      <div
        className={`w-full px-2.5 py-1.5 border-t flex items-center justify-between gap-2 transition-colors ${
          isLive
            ? 'bg-deep-forest/95 border-emerald-400/30'
            : 'bg-red-950/95 border-red-400/40'
        }`}
        aria-label="Admin site status control"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="inline-flex items-center gap-1 rounded-lg bg-deep-forest/90 border border-mist-sage/20 p-0.5 shrink-0">
            <button
              type="button"
              disabled={busy || isLive}
              onClick={() => onSetLive(true)}
              title="Make HerbaRAJ LIVE for all users"
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer disabled:cursor-default ${
                isLive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-mist-sage hover:text-white hover:bg-white/10'
              }`}
            >
              {busy && !isLive ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isLive ? 'bg-emerald-200 animate-pulse' : 'bg-emerald-500/50'
                  }`}
                />
              )}
              Live
            </button>
            <button
              type="button"
              disabled={busy || !isLive}
              onClick={() => onSetLive(false)}
              title="Set HerbaRAJ to 404 (Admin only)"
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer disabled:cursor-default ${
                !isLive
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-mist-sage hover:text-white hover:bg-white/10'
              }`}
            >
              {busy && isLive ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    !isLive ? 'bg-red-200' : 'bg-red-400/50'
                  }`}
                />
              )}
              404
            </button>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-soft-border truncate">
            <Shield className="w-3 h-3 text-botanical-cream shrink-0" />
            <span className={isLive ? 'text-emerald-300' : 'text-red-200'}>
              {error ? error : isLive ? 'All Users Live' : '404 · Admin Only'}
            </span>
          </span>
        </div>
      </div>
    );
  }

  if (variant === 'floating') {
    return (
      <div
        className="fixed bottom-[64px] left-2.5 z-50 md:hidden flex flex-col gap-1"
        aria-label="Admin site status control"
      >
        <div className="inline-flex items-center gap-1 rounded-xl bg-deep-forest/95 backdrop-blur border border-mist-sage/30 p-1 shadow-xl">
          <button
            type="button"
            disabled={busy || isLive}
            onClick={() => onSetLive(true)}
            title="Make HerbaRAJ LIVE for all users"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer disabled:cursor-default ${
              isLive
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-mist-sage hover:text-white hover:bg-white/10'
            }`}
          >
            {busy && !isLive ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <span
                className={`w-2 h-2 rounded-full ${
                  isLive ? 'bg-emerald-200 animate-pulse' : 'bg-emerald-500/50'
                }`}
              />
            )}
            Live
          </button>
          <button
            type="button"
            disabled={busy || !isLive}
            onClick={() => onSetLive(false)}
            title="Set HerbaRAJ to 404 (Admin only)"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer disabled:cursor-default ${
              !isLive
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-mist-sage hover:text-white hover:bg-white/10'
            }`}
          >
            {busy && isLive ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <span
                className={`w-2 h-2 rounded-full ${
                  !isLive ? 'bg-red-200' : 'bg-red-400/50'
                }`}
              />
            )}
            404
          </button>
        </div>
        {error && (
          <div className="max-w-[220px] rounded-lg bg-red-950/95 border border-red-400/40 px-2 py-1 text-[10px] text-red-100 shadow-lg">
            {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border px-2.5 py-2.5 space-y-2 transition-colors ${
        isLive
          ? 'bg-deep-forest/80 border-emerald-400/30'
          : 'bg-red-950/45 border-red-400/40'
      }`}
      aria-label="Admin site status control"
    >
      <div className="flex items-center justify-between gap-1.5 px-0.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-soft-border">
          <Shield className="w-3 h-3 text-botanical-cream" />
          Admin
        </span>
        <span
          className={`text-[10px] font-extrabold ${
            isLive ? 'text-emerald-300' : 'text-red-300'
          }`}
        >
          {isLive ? 'All Users Live' : '404 · Admin Only'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-deep-forest/80 p-1 border border-mist-sage/15">
        <button
          type="button"
          disabled={busy || isLive}
          onClick={() => onSetLive(true)}
          title="Make HerbaRAJ LIVE for all users"
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-extrabold transition-colors cursor-pointer disabled:cursor-default ${
            isLive
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-mist-sage hover:text-white hover:bg-white/10'
          }`}
        >
          {busy && !isLive ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <span
              className={`w-2 h-2 rounded-full ${
                isLive ? 'bg-emerald-200 animate-pulse' : 'bg-emerald-500/45'
              }`}
            />
          )}
          Live
        </button>

        <button
          type="button"
          disabled={busy || !isLive}
          onClick={() => onSetLive(false)}
          title="Show 404 to non-admin users (Admin only)"
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-extrabold transition-colors cursor-pointer disabled:cursor-default ${
            !isLive
              ? 'bg-red-600 text-white shadow-sm'
              : 'text-mist-sage hover:text-white hover:bg-white/10'
          }`}
        >
          {busy && isLive ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <span
              className={`w-2 h-2 rounded-full ${
                !isLive ? 'bg-red-200' : 'bg-red-400/45'
              }`}
            />
          )}
          404
        </button>
      </div>

      {error && (
        <div className="text-[10px] text-red-200 leading-snug break-words px-0.5">
          {error}
        </div>
      )}
    </div>
  );
};

interface SiteNotFoundScreenProps {
  isSignedIn: boolean;
  signedInEmail?: string | null;
  message?: string;
  isPreview?: boolean;
  onClosePreview?: () => void;
  onOpenAdminSignIn: () => void;
  onSignOutAndSwitch: () => void;
}

export const SiteNotFoundScreen: React.FC<SiteNotFoundScreenProps> = ({
  isSignedIn,
  signedInEmail,
  message,
  isPreview = false,
  onClosePreview,
  onOpenAdminSignIn,
  onSignOutAndSwitch,
}) => {
  useEffect(() => {
    if (!isPreview || !onClosePreview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClosePreview();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPreview, onClosePreview]);

  const resolvedMessage =
    typeof message === 'string' && message.trim() ? message.trim() : DEFAULT_404_MESSAGE;

  return (
    <div
      className={`${
        isPreview ? 'fixed inset-0 z-[100]' : 'min-h-[100dvh] w-screen relative'
      } bg-[#0B1210] text-[#E6ECE8] flex flex-col items-center justify-center p-6 select-none`}
    >
      {isPreview && onClosePreview && (
        <div className="fixed top-4 right-4 z-[110] flex items-center gap-2 rounded-xl border border-white/15 bg-black/75 backdrop-blur px-3.5 py-2 shadow-xl">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E6ECE8]/85">
            <Eye className="w-3.5 h-3.5 text-emerald-300" />
            404 Screen Preview
          </span>
          <button
            type="button"
            onClick={onClosePreview}
            className="inline-flex items-center gap-1 rounded-lg bg-white text-[#0B1210] px-2.5 py-1 text-xs font-extrabold hover:bg-[#E6ECE8] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close Preview
          </button>
        </div>
      )}

      <div className="max-w-md w-full text-center space-y-4">
        <div className="text-7xl sm:text-8xl font-black tracking-tighter text-[#E6ECE8]/90 tabular-nums">
          404
        </div>
        <div className="h-px w-16 mx-auto bg-[#E6ECE8]/20" />
        <h1 className="text-xl sm:text-2xl font-bold text-light-text">
          Page Not Found
        </h1>
        <p className="text-sm text-mist-sage leading-relaxed">
          {resolvedMessage}
        </p>
      </div>

      {/* Subtle bottom-left admin access recovery control */}
      <div className="fixed bottom-4 left-4 flex items-center gap-2">
        {isPreview ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-mist-sage opacity-75">
            <KeyRound className="w-3.5 h-3.5" />
            Admin Sign In
          </span>
        ) : isSignedIn ? (
          <button
            type="button"
            onClick={onSignOutAndSwitch}
            title={
              signedInEmail
                ? `Signed in as ${signedInEmail} — switch to Admin account`
                : 'Switch to Admin account'
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-mist-sage hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Admin Sign In
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAdminSignIn}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-mist-sage hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Admin Sign In
          </button>
        )}
      </div>
    </div>
  );
};
