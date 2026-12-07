import React, { useMemo, useState } from 'react';
import { Search, Plus, Pencil, Trash2, Activity, CalendarPlus } from 'lucide-react';
import type { BodyCompositionReading, Customer } from '../types';

interface CustomersPageProps {
  customers: Customer[];
  readings: BodyCompositionReading[];
  activeCustomerId: string;
  onSelectActiveCustomer: (id: string) => void;
  onAddCustomer: () => void;
  onEditCustomer: (c: Customer) => void;
  onDeleteCustomer: (c: Customer) => void;
  onViewBodyComp: (customerId: string) => void;
  onScheduleFollowUp: (customerId: string) => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = ({
  customers,
  readings,
  activeCustomerId,
  onSelectActiveCustomer,
  onAddCustomer,
  onEditCustomer,
  onDeleteCustomer,
  onViewBodyComp,
  onScheduleFollowUp,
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

  return (
    <div className="h-full flex flex-col bg-[#F2F6EE] text-[#0F2A1D] rounded-[18px] p-5 sm:p-6 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F2A1D]">Customers</h1>
          <p className="text-xs text-[#4A6650] mt-0.5 tabular-nums">
            {customers.length} total profile{customers.length === 1 ? '' : 's'} · Stored locally in IndexedDB
          </p>
        </div>
        <button
          type="button"
          onClick={onAddCustomer}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#375534] px-4 py-2.5 text-xs font-bold text-[#F5F9EF] hover:bg-[#0F2A1D] transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#4A6650] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, goal, email, or notes..."
            className="w-full rounded-xl border border-[#C9D8C7] bg-white pl-10 pr-4 py-2.5 text-sm text-[#0F2A1D] placeholder:text-[#4A6650]/60 focus:outline-none focus:border-[#375534]"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#C9D8C7] overflow-x-auto">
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
                  ? 'bg-[#375534] text-[#F5F9EF]'
                  : 'text-[#4A6650] hover:text-[#0F2A1D]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Customer List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#C9D8C7] bg-white p-10 text-center">
          <p className="text-sm font-semibold text-[#0F2A1D]">No matching customers found.</p>
          <p className="text-xs text-[#4A6650] mt-1">
            Add your first customer profile or adjust the search filter.
          </p>
          <button
            type="button"
            onClick={onAddCustomer}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#375534] px-4 py-2 text-xs font-bold text-[#F5F9EF] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add First Customer
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
          {filtered.map((c) => {
            const custReadings = readings.filter((r) => r.customer_id === c.id);
            const isSelected = c.id === activeCustomerId;
            return (
              <div
                key={c.id}
                className={`rounded-2xl bg-white border p-4 transition-colors ${
                  isSelected ? 'border-[#375534] ring-1 ring-[#375534]/20' : 'border-[#C9D8C7]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectActiveCustomer(c.id)}
                      className="text-left text-base font-extrabold text-[#0F2A1D] hover:text-[#375534] truncate block cursor-pointer"
                    >
                      {c.name}
                    </button>
                    <div className="text-xs text-[#4A6650] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span className="capitalize font-medium text-[#375534]">
                        {c.status.replace('-', ' ')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{c.gender || 'Sex N/A'}{c.age ? `, ${c.age}y` : ''}</span>
                      <span aria-hidden="true">·</span>
                      <span>{custReadings.length} reading{custReadings.length === 1 ? '' : 's'}</span>
                      {c.current_weight_kg != null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{c.current_weight_kg} kg</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditCustomer(c)}
                      className="p-2 rounded-lg text-[#4A6650] hover:bg-[#F2F6EE] hover:text-[#0F2A1D] cursor-pointer"
                      title="Edit customer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(confirmDeleteId === c.id ? null : c.id)}
                      className="p-2 rounded-lg text-[#4A6650] hover:bg-[#D97757]/15 hover:text-[#D97757] cursor-pointer"
                      title="Delete customer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {c.goal && (
                  <p className="mt-2.5 text-xs text-[#0F2A1D]">
                    <span className="font-semibold text-[#4A6650]">Goal: </span>
                    {c.goal}
                  </p>
                )}
                {c.latest_feeling && (
                  <p className="mt-1 text-xs text-[#4A6650] line-clamp-2">
                    &ldquo;{c.latest_feeling}&rdquo;
                  </p>
                )}

                {confirmDeleteId === c.id && (
                  <div className="mt-3 rounded-xl bg-[#D97757]/10 border border-[#D97757]/40 p-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F2A1D]">
                      Delete {c.name} and their readings?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#C9D8C7] text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCustomer(c);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#D97757] text-xs font-bold text-white cursor-pointer"
                      >
                        Confirm
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-3.5 pt-3 border-t border-[#F2F6EE] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#4A6650] tabular-nums">
                    Next follow-up: {c.next_follow_up_at ? c.next_follow_up_at.slice(0, 10) : 'Not scheduled'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onScheduleFollowUp(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#C9D8C7] bg-[#F2F6EE] px-2.5 py-1.5 text-xs font-semibold text-[#0F2A1D] hover:bg-[#E3EED4] cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      Follow-up
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewBodyComp(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#375534] px-3 py-1.5 text-xs font-bold text-[#F5F9EF] hover:bg-[#0F2A1D] cursor-pointer"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      View Metrics
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
