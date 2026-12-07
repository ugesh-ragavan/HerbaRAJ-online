import React, { useMemo, useState } from 'react';
import { CalendarPlus, CheckCircle2, Trash2 } from 'lucide-react';
import type { Customer, FollowUp } from '../types';

interface FollowUpsPageProps {
  customers: Customer[];
  followUps: FollowUp[];
  onSchedule: () => void;
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
  onOpenCustomerMetrics: (customerId: string) => void;
}

export const FollowUpsPage: React.FC<FollowUpsPageProps> = ({
  customers,
  followUps,
  onSchedule,
  onComplete,
  onDelete,
  onOpenCustomerMetrics,
}) => {
  const [filter, setFilter] = useState<'pending' | 'completed' | 'all'>('pending');
  const today = new Date().toISOString().slice(0, 10);

  const custMap = useMemo(() => {
    const m = new Map<string, Customer>();
    customers.forEach((c) => m.set(c.id, c));
    return m;
  }, [customers]);

  const list = useMemo(() => {
    return followUps
      .filter((f) => (filter === 'all' ? true : f.status === filter))
      .sort((a, b) => a.due_at.localeCompare(b.due_at));
  }, [followUps, filter]);

  return (
    <div className="h-full flex flex-col bg-[#F2F6EE] text-[#0F2A1D] rounded-[18px] p-5 sm:p-6 overflow-y-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F2A1D]">Follow-ups</h1>
          <p className="text-xs text-[#4A6650] mt-0.5 tabular-nums">
            {followUps.filter((f) => f.status === 'pending').length} pending ·{' '}
            {followUps.filter((f) => f.status === 'completed').length} completed
          </p>
        </div>
        <button
          type="button"
          disabled={customers.length === 0}
          onClick={onSchedule}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#375534] px-4 py-2.5 text-xs font-bold text-[#F5F9EF] hover:bg-[#0F2A1D] disabled:opacity-40 whitespace-nowrap cursor-pointer"
        >
          <CalendarPlus className="w-4 h-4" />
          Schedule Follow-up
        </button>
      </div>

      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#C9D8C7] self-start">
        {(['pending', 'completed', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
              filter === tab ? 'bg-[#375534] text-[#F5F9EF]' : 'text-[#4A6650] hover:text-[#0F2A1D]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-white border border-[#C9D8C7] divide-y divide-[#F2F6EE]">
        {list.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#4A6650]">
            No {filter === 'all' ? '' : filter} follow-ups right now.
          </div>
        ) : (
          list.map((fu) => {
            const c = custMap.get(fu.customer_id);
            const isOverdue = fu.status === 'pending' && fu.due_at.slice(0, 10) <= today;
            return (
              <div
                key={fu.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F2F6EE]/50 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => c && onOpenCustomerMetrics(c.id)}
                      className="text-sm font-bold text-[#0F2A1D] hover:text-[#375534] cursor-pointer"
                    >
                      {c?.name || 'Unknown Customer'}
                    </button>
                    <span className="text-xs text-[#4A6650] tabular-nums">
                      · Due {fu.due_at.slice(0, 10)}
                    </span>
                    {isOverdue && (
                      <span className="text-xs font-bold text-[#D97757]">· Due Today / Overdue</span>
                    )}
                    {fu.status === 'completed' && (
                      <span className="text-xs font-semibold text-[#375534]">
                        · Completed {fu.completed_at?.slice(0, 10)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4A6650] mt-1">{fu.summary}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {fu.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => onComplete(fu.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl herba-gradient-btn px-3.5 py-1.5 text-xs font-bold text-[#0F2A1D] hover:opacity-95 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Completed
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(fu.id)}
                    className="p-2 rounded-lg text-[#4A6650] hover:bg-[#D97757]/15 hover:text-[#D97757] cursor-pointer"
                    aria-label="Delete follow-up"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
