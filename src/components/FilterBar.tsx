import React from 'react';
import { Search, Calendar, Filter } from 'lucide-react';
import { OrderStatus, Order } from '../types';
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
  orders = []
}: FilterBarProps) {
  const timeOptions: TimeFilter[] = ['All', 'Today', 'Yesterday', 'This Week', 'Last Week', 'This Month', 'Last Month'];

  const toggleStatus = (statusId: number) => {
    if (statusFilter.includes(statusId)) {
      setStatusFilter(statusFilter.filter(s => s !== statusId));
    } else {
      setStatusFilter([...statusFilter, statusId]);
    }
  };

  const getStatusCount = (statusId: number) => {
    return Array.isArray(orders) ? orders.filter(o => o.status_id === statusId).length : 0;
  };

  return (
    <section className="space-y-6 rounded-[32px] border border-slate-200/80 bg-white/95 p-5 shadow-[0_30px_60px_-40px_rgba(15,23,42,0.18)] backdrop-blur-xl">
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <div className="flex flex-wrap items-center gap-3">
          {Array.isArray(statuses) && statuses.map(status => (
            <button
              key={status.id}
              onClick={() => toggleStatus(status.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all',
                statusFilter.includes(status.id)
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              )}
            >
              <span>{status.name}</span>
              <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-slate-800 text-[11px] font-bold text-white">
                {getStatusCount(status.id)}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 justify-end">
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
