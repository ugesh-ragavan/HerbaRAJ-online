import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Mail,
  Pencil,
  Pin,
  PinOff,
  UserCheck,
  X,
} from 'lucide-react';
import type { VoiceSpotlightPayload } from '../types';

interface VoiceSpotlightOverlayProps {
  spotlight: VoiceSpotlightPayload;
  durationMs?: number;
  onDismiss: () => void;
  onEditCustomerMetrics: (customerId: string) => void;
  onEditCustomerProfile: (customerId: string) => void;
  onOpenFullMetrics: (customerId: string) => void;
  onOpenEmailForCustomer: (customerId: string, emailType: 'report' | 'followup') => void;
  onCompleteFollowUp: (followUpId: string) => void;
  onOpenFollowUpsPage: () => void;
}

export const VoiceSpotlightOverlay: React.FC<VoiceSpotlightOverlayProps> = ({
  spotlight,
  durationMs = 5000,
  onDismiss,
  onEditCustomerMetrics,
  onEditCustomerProfile,
  onOpenFullMetrics,
  onOpenEmailForCustomer,
  onCompleteFollowUp,
  onOpenFollowUpsPage,
}) => {
  const [isPinned, setIsPinned] = useState(Boolean(spotlight.pinned));
  const [isPaused, setIsPaused] = useState(false);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [remainingRatio, setRemainingRatio] = useState(1);

  const remainingMsRef = useRef(durationMs);
  const lastTickRef = useRef<number | null>(null);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  // Reset countdown whenever a new spotlight payload arrives
  useEffect(() => {
    setIsPinned(Boolean(spotlight.pinned));
    setCompletedIds([]);
    remainingMsRef.current = durationMs;
    setRemainingRatio(1);
    lastTickRef.current = null;
  }, [spotlight.id, spotlight.pinned, durationMs]);

  // Smooth 5-second auto-dismiss timer (pauses on hover, focus, or when pinned)
  useEffect(() => {
    if (isPinned || isPaused) {
      lastTickRef.current = null;
      return;
    }

    let rafId = 0;
    const step = (now: number) => {
      if (lastTickRef.current !== null) {
        const dt = Math.min(now - lastTickRef.current, 120);
        remainingMsRef.current = Math.max(0, remainingMsRef.current - dt);
        setRemainingRatio(remainingMsRef.current / durationMs);
        if (remainingMsRef.current <= 0) {
          onDismissRef.current();
          return;
        }
      }
      lastTickRef.current = now;
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPinned, isPaused, durationMs, spotlight.id]);

  const remainingSeconds = Math.max(1, Math.ceil((remainingRatio * durationMs) / 1000));

  return (
    <aside
      role="status"
      aria-live="polite"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      className="fixed top-3 right-3 left-3 sm:left-auto sm:top-4 sm:right-4 z-40 sm:w-[392px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#0F2A1D]/96 backdrop-blur-md border border-[#AEC3B0]/35 shadow-2xl overflow-hidden text-[#F5F9EF] transition-opacity duration-200"
    >
      {/* Header Row */}
      <div className="px-4 pt-3.5 pb-2.5 flex items-start justify-between gap-2.5 border-b border-[#AEC3B0]/15">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 w-8 h-8 rounded-xl bg-[#223D2B] border border-[#AEC3B0]/20 flex items-center justify-center shrink-0 text-[#E3EED4]">
            {spotlight.kind === 'metrics' ? (
              <Activity className="w-4 h-4" />
            ) : spotlight.kind === 'customer_updated' ? (
              <UserCheck className="w-4 h-4" />
            ) : spotlight.kind === 'followups' ? (
              <CalendarClock className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight text-[#F5F9EF] truncate">
              {spotlight.kind === 'metrics' || spotlight.kind === 'customer_updated'
                ? spotlight.customerName
                : spotlight.title}
            </div>
            <div className="text-[11px] text-[#AEC3B0] truncate mt-0.5">
              {spotlight.kind === 'metrics' ? (
                <>
                  <span>{spotlight.statusLabel}</span>
                  {spotlight.measuredAt && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">{spotlight.measuredAt}</span>
                    </>
                  )}
                </>
              ) : spotlight.kind === 'customer_updated' ? (
                <>
                  <span>{spotlight.actionLabel}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{spotlight.subtitle}</span>
                </>
              ) : (
                <span>{spotlight.subtitle}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isPinned && (
            <span
              className="text-[11px] font-mono tabular-nums text-[#AEC3B0]/85 pr-1"
              title="Auto-closes in 5 seconds (hover to pause or click Pin to keep open)"
            >
              {isPaused ? 'Paused' : `${remainingSeconds}s`}
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsPinned((prev) => !prev)}
            aria-label={isPinned ? 'Unpin floating window' : 'Pin floating window'}
            title={isPinned ? 'Unpin (resume 5s auto-close)' : 'Pin open'}
            className={`h-8 w-8 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              isPinned
                ? 'bg-[#375534] border-[#E3EED4]/55 text-[#F5F9EF]'
                : 'bg-[#163626] border-[#AEC3B0]/20 text-[#AEC3B0] hover:text-[#F5F9EF]'
            }`}
          >
            {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close floating window"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#AEC3B0]/20 bg-[#163626] text-[#AEC3B0] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body Content by Variant */}
      <div className="px-4 py-3 space-y-3">
        {spotlight.kind === 'metrics' && (
          <>
            {spotlight.idealProgressPercent != null && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#AEC3B0] truncate">
                    {spotlight.idealProgressDetail || 'Initial → Ideal Weight Progress'}
                  </span>
                  <span className="font-bold text-[#E3EED4] tabular-nums shrink-0 ml-2">
                    {spotlight.idealProgressPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#223D2B] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#E3EED4]"
                    style={{ width: `${Math.max(4, Math.min(100, spotlight.idealProgressPercent))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-x-3 gap-y-2.5 pt-0.5">
              {spotlight.metrics.map((cell) => (
                <div
                  key={cell.label}
                  className={`rounded-lg px-2 py-1.5 transition-colors ${
                    cell.updated ? 'bg-[#375534]/75 border border-[#E3EED4]/35' : 'bg-[#153324]/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] text-[#AEC3B0]">
                    <span className="truncate">{cell.label}</span>
                    {cell.updated && (
                      <span className="text-[9px] font-bold text-[#E3EED4] shrink-0">Saved</span>
                    )}
                  </div>
                  <div className="text-[13px] font-extrabold text-[#F5F9EF] tabular-nums mt-0.5 truncate">
                    {cell.value}
                  </div>
                  {cell.delta && (
                    <div className="text-[10px] font-semibold text-[#AEC3B0] tabular-nums">
                      {cell.delta}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[#AEC3B0]/15">
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onEditCustomerMetrics(spotlight.customerId);
                }}
                className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-[#AEC3B0]/25 bg-[#163626] text-[11px] font-semibold text-[#E3EED4] hover:bg-[#223D2B] whitespace-nowrap cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                Edit Metrics
              </button>
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onOpenEmailForCustomer(spotlight.customerId, 'report');
                }}
                className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-[#AEC3B0]/25 bg-[#163626] text-[11px] font-semibold text-[#E3EED4] hover:bg-[#223D2B] whitespace-nowrap cursor-pointer"
              >
                <Mail className="w-3 h-3" />
                Gmail Report
              </button>
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onOpenFullMetrics(spotlight.customerId);
                }}
                className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg bg-[#E3EED4] text-[11px] font-bold text-[#0F2A1D] hover:bg-[#F5F9EF] whitespace-nowrap cursor-pointer"
              >
                Full View
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </>
        )}

        {spotlight.kind === 'customer_updated' && (
          <>
            <div className="divide-y divide-[#AEC3B0]/12 text-xs">
              {spotlight.fields.slice(0, 5).map((f) => (
                <div key={f.label} className="py-1.5 flex items-center justify-between gap-3">
                  <span className="text-[#AEC3B0] shrink-0">{f.label}</span>
                  <span className="font-semibold text-[#F5F9EF] truncate text-right tabular-nums">
                    {f.value}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[#AEC3B0]/15">
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onEditCustomerProfile(spotlight.customerId);
                }}
                className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-[#AEC3B0]/25 bg-[#163626] text-[11px] font-semibold text-[#E3EED4] hover:bg-[#223D2B] whitespace-nowrap cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onOpenEmailForCustomer(spotlight.customerId, 'followup');
                }}
                className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-[#AEC3B0]/25 bg-[#163626] text-[11px] font-semibold text-[#E3EED4] hover:bg-[#223D2B] whitespace-nowrap cursor-pointer"
              >
                <Mail className="w-3 h-3" />
                Gmail
              </button>
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onOpenFullMetrics(spotlight.customerId);
                }}
                className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg bg-[#E3EED4] text-[11px] font-bold text-[#0F2A1D] hover:bg-[#F5F9EF] whitespace-nowrap cursor-pointer"
              >
                Metrics
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </>
        )}

        {spotlight.kind === 'followups' && (
          <>
            {spotlight.items.length === 0 ? (
              <div className="py-2 text-xs text-[#AEC3B0]">
                No pending follow-ups found for this timeframe.
              </div>
            ) : (
              <div className="max-h-[210px] overflow-y-auto divide-y divide-[#AEC3B0]/12">
                {spotlight.items.slice(0, 5).map((item) => {
                  const isDone = completedIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className="py-2 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#F5F9EF] truncate">
                          <span className={isDone ? 'line-through opacity-55 truncate' : 'truncate'}>
                            {item.customerName}
                          </span>
                          <span
                            className={`text-[10px] font-semibold shrink-0 tabular-nums ${
                              item.urgency === 'overdue'
                                ? 'text-[#D97757]'
                                : item.urgency === 'today'
                                ? 'text-[#E3EED4]'
                                : 'text-[#AEC3B0]'
                            }`}
                          >
                            ·{' '}
                            {item.urgency === 'overdue'
                              ? `Overdue (${item.dueAt})`
                              : item.urgency === 'today'
                              ? 'Due today'
                              : item.dueAt}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#AEC3B0] truncate">{item.summary}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isDone}
                          onClick={() => {
                            setCompletedIds((prev) => [...prev, item.id]);
                            onCompleteFollowUp(item.id);
                          }}
                          title={isDone ? 'Completed' : 'Mark follow-up completed'}
                          aria-label={`Mark ${item.customerName} follow-up completed`}
                          className={`h-7 px-2 inline-flex items-center gap-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            isDone
                              ? 'border-[#6B9071]/40 bg-[#223D2B] text-[#AEC3B0] cursor-default'
                              : 'border-[#AEC3B0]/25 bg-[#163626] text-[#E3EED4] hover:bg-[#375534] cursor-pointer'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          <span>{isDone ? 'Done' : 'Done'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDismiss();
                            onOpenEmailForCustomer(item.customerId, 'followup');
                          }}
                          title={`Load Gmail follow-up reminder for ${item.customerName}`}
                          aria-label={`Email ${item.customerName}`}
                          className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#AEC3B0]/25 bg-[#163626] text-[#AEC3B0] hover:text-[#F5F9EF] hover:bg-[#223D2B] cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="flex items-center justify-end pt-2 border-t border-[#AEC3B0]/15">
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onOpenFollowUpsPage();
                }}
                className="h-8 px-3 inline-flex items-center gap-1 rounded-lg bg-[#E3EED4] text-[11px] font-bold text-[#0F2A1D] hover:bg-[#F5F9EF] whitespace-nowrap cursor-pointer"
              >
                Open Follow-ups
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </>
        )}

        {spotlight.kind === 'action_notice' && (
          <div className="space-y-1 text-xs text-[#E3EED4]">
            {spotlight.details.map((line, idx) => (
              <div key={idx} className="truncate">
                {line}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Smooth 5-second GPU-composited countdown bar */}
      {!isPinned && (
        <div className="h-[3px] w-full bg-[#223D2B] overflow-hidden" aria-hidden="true">
          <div
            className="h-full w-full bg-[#E3EED4] origin-left"
            style={{ transform: `scaleX(${Math.max(0, Math.min(1, remainingRatio))})` }}
          />
        </div>
      )}
    </aside>
  );
};
