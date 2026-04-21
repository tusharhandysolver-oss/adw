import React from 'react';
import { Search, Calendar } from 'lucide-react';
import { OrderStatus, Order, User } from '../types';
import { TimeFilter } from '../App';
import { cn } from '../lib/utils';

interface FilterBarProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: number[];
  setStatusFilter: (statuses: number[]) => void;
  timeFilter: TimeFilter;
  setTimeFilter: (filter: TimeFilter) => void;
  dateRange: { from: string; to: string };
  setDateRange: (range: { from: string; to: string }) => void;
  statuses: OrderStatus[];
  orders?: Order[];
  statusCounts?: any[];
  users?: User[];
  teamMemberFilter?: number;
  setTeamMemberFilter?: (id: number) => void;
}

export function FilterBar({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  timeFilter,
  setTimeFilter,
  dateRange,
  setDateRange,
  statuses,
  orders = [],
  statusCounts = [],
  users = [],
  teamMemberFilter = 0,
  setTeamMemberFilter
}: FilterBarProps) {
  const timeOptions: TimeFilter[] = ['All', 'Today', 'Yesterday', 'This Week', 'Last Week', 'This Month', 'Last Month'];

  const toggleStatus = (statusId: number) => {
    if (statusFilter.includes(statusId)) {
      setStatusFilter(statusFilter.filter(s => s !== statusId));
    } else {
      setStatusFilter([...statusFilter, statusId]);
    }
  };

  return (
    <section className="space-y-6 rounded-[2.5rem] border border-slate-200/80 bg-white/95 p-6 shadow-[0_30px_60px_-40px_rgba(15,23,42,0.12)] backdrop-blur-xl">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-wrap items-center gap-2">
          {statusCounts.map((status) => {
            const isActive = statusFilter.includes(status.id);
            // Use status color for background when active, otherwise white
            const statusColor = status.color || '#94a3b8';
            
            return (
              <button
                key={status.id}
                onClick={() => toggleStatus(status.id)}
                style={{ 
                  backgroundColor: isActive ? statusColor : 'white',
                  borderColor: isActive ? statusColor : '#e2e8f0',
                  color: isActive ? '#fff' : '#64748b'
                }}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-black uppercase tracking-widest transition-all hover:shadow-md active:scale-95 shadow-sm"
                )}
              >
                <span 
                  className="w-2 h-2 rounded-full shrink-0 shadow-sm" 
                  style={{ backgroundColor: isActive ? '#fff' : statusColor }} 
                />
                {status.name || 'Status'}
                <span className={cn(
                  "ml-1 px-2 py-0.5 rounded-lg text-[10px] font-black",
                  isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                )}>
                  {status.count || 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {users.length > 0 && setTeamMemberFilter && (
            <select
              aria-label="Filter by team member"
              value={teamMemberFilter}
              onChange={(e) => setTeamMemberFilter(Number(e.target.value))}
              className="rounded-full border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20"
            >
              <option value={0}>All Members</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
            </select>
          )}
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="date"
              aria-label="Filter from date"
              value={dateRange.from}
              onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
              className="w-full min-w-[150px] rounded-full border border-slate-200 bg-slate-50 px-11 py-3 text-sm text-slate-700 outline-none focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20"
            />
          </div>
          <span className="text-slate-400">—</span>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="date"
              aria-label="Filter to date"
              value={dateRange.to}
              onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
              className="w-full min-w-[150px] rounded-full border border-slate-200 bg-slate-50 px-11 py-3 text-sm text-slate-700 outline-none focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-full bg-slate-50 p-2">
        {timeOptions.map(option => (
          <button
            key={option}
            onClick={() => setTimeFilter(option)}
            className={cn(
              'rounded-full px-4 py-2 text-sm font-semibold transition-all',
              timeFilter === option
                ? 'bg-white text-brand-orange shadow-sm ring-1 ring-brand-orange/10'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            {option}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          aria-label="Search orders"
          placeholder="Search by Order ID, client, or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-[28px] border border-slate-200 bg-slate-50 px-12 py-4 text-sm text-slate-700 outline-none transition-all focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/20"
        />
      </div>
    </section>
  );
}
