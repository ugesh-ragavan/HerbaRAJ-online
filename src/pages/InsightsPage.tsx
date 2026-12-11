import React from 'react';
import { Award, MessageSquare, ArrowRight } from 'lucide-react';
import type { CustomerSubTab, NavPage } from '../types';
import type { CoachDashboardSummary } from '../services/progressService';

interface InsightsPageProps {
  summary: CoachDashboardSummary;
  onNavigate: (page: NavPage, subTab?: CustomerSubTab) => void;
  onAskBriefing: () => void;
  onCreateBestCertificate: (customerId: string) => void;
  embedded?: boolean;
}

export const InsightsPage: React.FC<InsightsPageProps> = ({
  summary,
  onNavigate,
  onAskBriefing,
  onCreateBestCertificate,
  embedded = false,
}) => {
  const kpiCards: Array<{
    label: string;
    value: number;
    color: string;
    targetPage: NavPage;
    targetSubTab?: CustomerSubTab;
    subtext: string;
  }> = [
    {
      label: 'Active Customers',
      value: summary.activeCount,
      color: 'text-sage-pine',
      targetPage: 'customers',
      targetSubTab: 'directory',
      subtext: 'Currently enrolled in active coaching',
    },
    {
      label: 'New This Week',
      value: summary.newCount,
      color: 'text-rich-moss',
      targetPage: 'customers',
      targetSubTab: 'directory',
      subtext: 'Added within the last 7 days',
    },
    {
      label: 'Follow-ups Due',
      value: summary.followUpsDueCount,
      color: 'text-deep-forest',
      targetPage: 'followups',
      subtext: 'Scheduled due today or overdue',
    },
    {
      label: 'Progressing',
      value: summary.progressingCount,
      color: 'text-sage-pine',
      targetPage: 'customers',
      targetSubTab: 'metrics',
      subtext: 'Positive weight, fat, or muscle trend',
    },
    {
      label: 'Needs Support',
      value: summary.needingAttentionCount,
      color: 'text-attn-coral',
      targetPage: 'customers',
      targetSubTab: 'directory',
      subtext: 'Missing follow-up date or needs check-in',
    },
    {
      label: 'Updated This Week',
      value: summary.updatedThisWeekCount,
      color: 'text-rich-moss',
      targetPage: 'customers',
      targetSubTab: 'metrics',
      subtext: 'Profiles updated in last 7 days',
    },
  ];

  return (
    <div
      className={
        embedded
          ? 'space-y-5'
          : 'h-full flex flex-col bg-inner-page text-deep-forest rounded-[18px] p-5 sm:p-6 overflow-y-auto space-y-5'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {embedded ? (
            <h2 className="text-lg font-extrabold tracking-tight text-deep-forest">Coach Insights</h2>
          ) : (
            <h1 className="text-2xl font-extrabold tracking-tight text-deep-forest">Coach Insights</h1>
          )}
          <p className="text-xs text-muted-text mt-0.5">
            Transparent weekly coaching overview computed directly from your customer records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAskBriefing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-3.5 py-2 text-xs font-semibold text-deep-forest hover:bg-botanical-cream/50 whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Ask Herba for Briefing
          </button>
          <button
            type="button"
            disabled={!summary.bestOfWeek}
            onClick={() =>
              summary.bestOfWeek && onCreateBestCertificate(summary.bestOfWeek.customer.id)
            }
            className="inline-flex items-center gap-1.5 rounded-xl herba-gradient-btn px-4 py-2 text-xs font-extrabold text-deep-forest hover:opacity-95 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Award className="w-3.5 h-3.5" />
            Create Best-Progress Certificate
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl bg-white border border-soft-border p-5 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="text-xs font-semibold text-muted-text">{card.label}</div>
              <div className={`text-4xl font-extrabold mt-1.5 tabular-nums ${card.color}`}>
                {card.value}
              </div>
              <p className="text-[11px] text-muted-text mt-1">{card.subtext}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(card.targetPage, card.targetSubTab)}
              className="self-start inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-inner-page/60 px-3 py-1.5 text-xs font-semibold text-deep-forest hover:bg-botanical-cream transition-colors cursor-pointer"
            >
              Open
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Best Progress of the Week Gradient Hero Banner */}
      <div className="herba-gradient-hero-card rounded-2xl border border-mist-sage/40 p-6 text-light-text flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-botanical-cream">
            Best Progress of the Week
          </div>
          {summary.bestOfWeek ? (
            <>
              <div className="text-xl font-extrabold text-white">
                ★ {summary.bestOfWeek.customer.name} — {summary.bestOfWeek.basis}
              </div>
              <p className="text-xs text-botanical-cream/90">
                Calculated from verified deltas across consecutive recorded body-composition readings.
              </p>
            </>
          ) : (
            <div className="text-base font-bold text-white">
              Record at least two body-composition readings for a customer to highlight weekly progress.
            </div>
          )}
        </div>

        {summary.bestOfWeek && (
          <button
            type="button"
            onClick={() => onCreateBestCertificate(summary.bestOfWeek!.customer.id)}
            className="rounded-xl bg-botanical-cream px-4 py-2.5 text-xs font-extrabold text-deep-forest hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Open Certificate
          </button>
        )}
      </div>

      {/* Actionable Attention List */}
      {summary.needingAttentionCustomers.length > 0 && (
        <section className="rounded-2xl bg-white border border-soft-border p-5">
          <h2 className="text-sm font-bold text-deep-forest mb-3">
            Customers Needing Attention ({summary.needingAttentionCustomers.length})
          </h2>
          <div className="divide-y divide-inner-page">
            {summary.needingAttentionCustomers.map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-deep-forest">{c.name}</div>
                  <div className="text-xs text-muted-text">
                    {c.next_follow_up_at
                      ? `Last updated ${c.updated_at.slice(0, 10)}`
                      : 'No upcoming follow-up date scheduled'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('followups')}
                  className="rounded-xl border border-soft-border px-3 py-1.5 text-xs font-semibold text-deep-forest hover:bg-botanical-cream/60 cursor-pointer"
                >
                  Schedule Check-in
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
