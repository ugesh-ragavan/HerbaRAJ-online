import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Activity,
  CalendarPlus,
  Camera,
  FileText,
  Users,
  BarChart3,
} from 'lucide-react';
import type {
  BodyCompositionReading,
  Customer,
  CustomerPhoto,
  CustomerSubTab,
  NavPage,
} from '../types';
import type { CoachDashboardSummary } from '../services/progressService';
import { BodyCompPage } from './BodyCompPage';
import { InsightsPage } from './InsightsPage';

interface CustomersPageProps {
  customers: Customer[];
  readings: BodyCompositionReading[];
  customerPhotos: CustomerPhoto[];
  dashboardSummary: CoachDashboardSummary;
  activeCustomerId: string;
  activeSubTab: CustomerSubTab;
  onChangeSubTab: (tab: CustomerSubTab) => void;
  onSelectActiveCustomer: (id: string) => void;
  onAddCustomer: () => void;
  onEditCustomer: (c: Customer) => void;
  onDeleteCustomer: (c: Customer) => void;
  onOpenPhotoStudio: (c: Customer) => void;
  onOpenReport: (customerId: string) => void;
  onScheduleFollowUp: (customerId: string) => void;
  onOpenAddReading: (customer: Customer, prefill?: Partial<BodyCompositionReading>) => void;
  onExtractScreenshot: (
    customer: Customer,
    imageBase64: string,
    mimeType: string
  ) => Promise<void>;
  onNavigate: (page: NavPage, subTab?: CustomerSubTab) => void;
  onAskBriefing: () => void;
  onCreateBestCertificate: (customerId: string) => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = ({
  customers,
  readings,
  customerPhotos,
  dashboardSummary,
  activeCustomerId,
  activeSubTab,
  onChangeSubTab,
  onSelectActiveCustomer,
  onAddCustomer,
  onEditCustomer,
  onDeleteCustomer,
  onOpenPhotoStudio,
  onOpenReport,
  onScheduleFollowUp,
  onOpenAddReading,
  onExtractScreenshot,
  onNavigate,
  onAskBriefing,
  onCreateBestCertificate,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return `${c.name} ${c.email} ${c.phone} ${c.goal} ${c.notes}`.toLowerCase().includes(q);
    });
  }, [customers, search, statusFilter]);

  const photosByCustomer = useMemo(() => {
    const map = new Map<
      string,
      { profile: CustomerPhoto | null; before: CustomerPhoto | null; afterCount: number }
    >();
    for (const p of customerPhotos) {
      const entry = map.get(p.customer_id) || { profile: null, before: null, afterCount: 0 };
      if (p.photo_type === 'profile' && !entry.profile) entry.profile = p;
      else if (p.photo_type === 'before' && !entry.before) entry.before = p;
      else if (p.photo_type === 'after') entry.afterCount += 1;
      map.set(p.customer_id, entry);
    }
    return map;
  }, [customerPhotos]);

  return (
    <div className="h-full flex flex-col bg-inner-page text-deep-forest rounded-[18px] p-4 sm:p-6 overflow-y-auto">
      {/* Unified Customers Header + Subpage Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-soft-border">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-deep-forest">Customers</h1>
          <p className="text-xs text-muted-text mt-0.5 tabular-nums">
            {customers.length} profile{customers.length === 1 ? '' : 's'} · Synced privately to Firebase Cloud
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Subpage Switcher: Directory / Metrics / Insights */}
          <div
            role="tablist"
            aria-label="Customer subpages"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-soft-border"
          >
            {(
              [
                ['directory', 'Directory', Users],
                ['metrics', 'Metrics', Activity],
                ['insights', 'Insights', BarChart3],
              ] as const
            ).map(([tabId, label, Icon]) => {
              const active = activeSubTab === tabId;
              return (
                <button
                  key={tabId}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onChangeSubTab(tabId)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-rich-moss text-light-text'
                      : 'text-muted-text hover:text-deep-forest hover:bg-inner-page'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {activeSubTab === 'directory' && (
            <button
              type="button"
              onClick={onAddCustomer}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Customer
            </button>
          )}
        </div>
      </div>

      {/* SUBPAGE 1: CUSTOMER DIRECTORY */}
      {activeSubTab === 'directory' && (
        <>
          {/* Search & Status Filter */}
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-muted-text absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by customer name, goal, email, or notes..."
                className="w-full rounded-xl border border-soft-border bg-white pl-10 pr-4 py-2.5 text-sm text-deep-forest placeholder:text-muted-text/60 focus:outline-none focus:border-rich-moss"
              />
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-soft-border overflow-x-auto">
              {[
                ['all', 'All'],
                ['active', 'Active'],
                ['new', 'New'],
                ['needs-support', 'Needs Support'],
                ['follow-up-due', 'Follow-up Due'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    statusFilter === key
                      ? 'bg-rich-moss text-light-text'
                      : 'text-muted-text hover:text-deep-forest'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Customer Cards */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-soft-border bg-white p-10 text-center">
              <p className="text-sm font-semibold text-deep-forest">No matching customers found.</p>
              <p className="text-xs text-muted-text mt-1">
                Add your first customer profile or adjust the search filter.
              </p>
              <button
                type="button"
                onClick={onAddCustomer}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add First Customer
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
              {filtered.map((c) => {
                const custReadings = readings.filter((r) => r.customer_id === c.id);
                const photoSummary = photosByCustomer.get(c.id);
                const isSelected = c.id === activeCustomerId;
                return (
                  <div
                    key={c.id}
                    className={`rounded-2xl bg-white border p-4 transition-colors ${
                      isSelected ? 'border-rich-moss ring-1 ring-rich-moss/20' : 'border-soft-border'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        {/* Desktop / Profile Picture Avatar */}
                        <button
                          type="button"
                          onClick={() => onOpenPhotoStudio(c)}
                          title="Manage profile, Before & After photos"
                          className="relative w-12 h-12 rounded-2xl overflow-hidden border border-soft-border bg-botanical-cream flex items-center justify-center shrink-0 group cursor-pointer"
                        >
                          {photoSummary?.profile ? (
                            <img
                              src={photoSummary.profile.image_data}
                              alt={c.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-sm font-extrabold text-rich-moss">
                              {c.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <span className="absolute inset-0 bg-deep-forest/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Camera className="w-4 h-4 text-white" />
                          </span>
                        </button>

                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectActiveCustomer(c.id)}
                            className="text-left text-base font-extrabold text-deep-forest hover:text-rich-moss truncate block cursor-pointer"
                          >
                            {c.name}
                          </button>
                          <div className="text-xs text-muted-text mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                            <span className="capitalize font-medium text-rich-moss">
                              {c.status.replace('-', ' ')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {c.gender || 'Sex N/A'}
                              {c.age ? `, ${c.age}y` : ''}
                            </span>
                            {c.dob && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>DOB {c.dob}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>
                              {custReadings.length} reading{custReadings.length === 1 ? '' : 's'}
                            </span>
                            {c.current_weight_kg != null && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-deep-forest">{c.current_weight_kg} kg</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditCustomer(c)}
                          className="p-2 rounded-lg text-muted-text hover:bg-inner-page hover:text-deep-forest cursor-pointer"
                          title="Edit customer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(confirmDeleteId === c.id ? null : c.id)}
                          className="p-2 rounded-lg text-muted-text hover:bg-attn-coral/15 hover:text-attn-coral cursor-pointer"
                          title="Delete customer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {c.goal && (
                      <p className="mt-2.5 text-xs text-deep-forest">
                        <span className="font-semibold text-muted-text">Goal: </span>
                        {c.goal}
                      </p>
                    )}
                    {c.latest_feeling && (
                      <p className="mt-1 text-xs text-muted-text line-clamp-2">
                        &ldquo;{c.latest_feeling}&rdquo;
                      </p>
                    )}

                    {/* Photo Progress Summary Line */}
                    {(photoSummary?.before || (photoSummary?.afterCount || 0) > 0) && (
                      <div className="mt-2 text-[11px] font-semibold text-rich-moss tabular-nums">
                        Body Photos: {photoSummary?.before ? 'Before set' : 'No Before'} ·{' '}
                        {photoSummary?.afterCount || 0} After day
                        {photoSummary?.afterCount === 1 ? '' : 's'} logged
                      </div>
                    )}

                    {confirmDeleteId === c.id && (
                      <div className="mt-3 rounded-xl bg-attn-coral/10 border border-attn-coral/40 p-2.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-deep-forest">
                          Delete {c.name}, their readings &amp; photos?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-soft-border text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCustomer(c);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-attn-coral text-xs font-bold text-white cursor-pointer"
                          >
                            Confirm
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="mt-3.5 pt-3 border-t border-inner-page flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-muted-text tabular-nums">
                        Next follow-up:{' '}
                        {c.next_follow_up_at ? c.next_follow_up_at.slice(0, 10) : 'Not scheduled'}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenPhotoStudio(c)}
                          className="inline-flex items-center gap-1 rounded-lg border border-soft-border bg-inner-page px-2.5 py-1.5 text-xs font-semibold text-deep-forest hover:bg-botanical-cream cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          Photos
                        </button>
                        <button
                          type="button"
                          onClick={() => onScheduleFollowUp(c.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-soft-border bg-inner-page px-2.5 py-1.5 text-xs font-semibold text-deep-forest hover:bg-botanical-cream cursor-pointer"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          Follow-up
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenReport(c.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-soft-border bg-inner-page px-2.5 py-1.5 text-xs font-semibold text-deep-forest hover:bg-botanical-cream cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Report
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectActiveCustomer(c.id);
                            onChangeSubTab('metrics');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-rich-moss px-3 py-1.5 text-xs font-bold text-light-text hover:bg-deep-forest cursor-pointer"
                        >
                          <Activity className="w-3.5 h-3.5" />
                          Metrics
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* SUBPAGE 2: BODY METRICS */}
      {activeSubTab === 'metrics' && (
        <BodyCompPage
          embedded
          customers={customers}
          readings={readings}
          selectedCustomerId={activeCustomerId}
          onSelectCustomer={onSelectActiveCustomer}
          onOpenAddReading={onOpenAddReading}
          onExtractScreenshot={onExtractScreenshot}
        />
      )}

      {/* SUBPAGE 3: COACH INSIGHTS */}
      {activeSubTab === 'insights' && (
        <InsightsPage
          embedded
          summary={dashboardSummary}
          onNavigate={onNavigate}
          onAskBriefing={onAskBriefing}
          onCreateBestCertificate={onCreateBestCertificate}
        />
      )}
    </div>
  );
};
