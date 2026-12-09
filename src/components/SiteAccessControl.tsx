import React from 'react';
import { Loader2, Shield, LogOut, KeyRound } from 'lucide-react';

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
            ? 'bg-[#091A12]/95 border-emerald-400/30'
            : 'bg-red-950/95 border-red-400/40'
        }`}
        aria-label="Admin site status control"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#05100B]/90 border border-[#AEC3B0]/20 p-0.5 shrink-0">
            <button
              type="button"
              disabled={busy || isLive}
              onClick={() => onSetLive(true)}
              title="Make HerbaRAJ LIVE for all users"
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer disabled:cursor-default ${
                isLive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-[#AEC3B0] hover:text-white hover:bg-white/10'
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
                  : 'text-[#AEC3B0] hover:text-white hover:bg-white/10'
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
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C9D8C7] truncate">
            <Shield className="w-3 h-3 text-[#E3EED4] shrink-0" />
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
        <div className="inline-flex items-center gap-1 rounded-xl bg-[#0B2016]/95 backdrop-blur border border-[#AEC3B0]/30 p-1 shadow-xl">
          <button
            type="button"
            disabled={busy || isLive}
            onClick={() => onSetLive(true)}
            title="Make HerbaRAJ LIVE for all users"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer disabled:cursor-default ${
              isLive
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-[#AEC3B0] hover:text-white hover:bg-white/10'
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
                : 'text-[#AEC3B0] hover:text-white hover:bg-white/10'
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
          ? 'bg-[#0F2A1D]/80 border-emerald-400/30'
          : 'bg-red-950/45 border-red-400/40'
      }`}
      aria-label="Admin site status control"
    >
      <div className="flex items-center justify-between gap-1.5 px-0.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#C9D8C7]">
          <Shield className="w-3 h-3 text-[#E3EED4]" />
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

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#091A12]/80 p-1 border border-[#AEC3B0]/15">
        <button
          type="button"
          disabled={busy || isLive}
          onClick={() => onSetLive(true)}
          title="Make HerbaRAJ LIVE for all users"
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-extrabold transition-colors cursor-pointer disabled:cursor-default ${
            isLive
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-[#AEC3B0] hover:text-white hover:bg-white/10'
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
              : 'text-[#AEC3B0] hover:text-white hover:bg-white/10'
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
  onOpenAdminSignIn: () => void;
  onSignOutAndSwitch: () => void;
}

export const SiteNotFoundScreen: React.FC<SiteNotFoundScreenProps> = ({
  isSignedIn,
  signedInEmail,
  onOpenAdminSignIn,
  onSignOutAndSwitch,
}) => {
  return (
    <div className="min-h-[100dvh] w-screen bg-[#0B1210] text-[#E6ECE8] flex flex-col items-center justify-center p-6 relative select-none">
      <div className="max-w-md w-full text-center space-y-4">
        <div className="text-7xl sm:text-8xl font-black tracking-tighter text-[#E6ECE8]/90 tabular-nums">
          404
        </div>
        <div className="h-px w-16 mx-auto bg-[#E6ECE8]/20" />
        <h1 className="text-xl sm:text-2xl font-bold text-[#F5F9EF]">
          Page Not Found
        </h1>
        <p className="text-sm text-[#9FB0A6] leading-relaxed">
          The page you are looking for is currently unavailable or could not be found.
        </p>
      </div>

      {/* Subtle bottom-left admin access recovery control */}
      <div className="fixed bottom-4 left-4 flex items-center gap-2">
        {isSignedIn ? (
          <button
            type="button"
            onClick={onSignOutAndSwitch}
            title={signedInEmail ? `Signed in as ${signedInEmail} — switch to Admin account` : 'Switch to Admin account'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-[#9FB0A6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Admin Sign In
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAdminSignIn}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-[#9FB0A6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Admin Sign In
          </button>
        )}
      </div>
    </div>
  );
};
