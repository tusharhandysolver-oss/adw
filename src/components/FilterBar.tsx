import React from 'react';
import { Search, Calendar, Filter } from 'lucide-react';
import { OrderStatus } from '../types';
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
  statuses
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
    <div className="flex flex-col bg-white shrink-0 border-b border-gray-100">
      {/* Top row: Status counts and Date Range */}
      <div className="p-4 flex flex-wrap items-center justify-between gap-4 border-b border-gray-50">
        <div className="flex flex-wrap items-center gap-6">
          {statuses.map(status => (
            <button 
              key={status.id}
              onClick={() => toggleStatus(status.id)}
              className={cn(
                "flex items-center gap-2 transition-all",
                statusFilter.includes(status.id) ? "opacity-100 scale-105" : "opacity-60 hover:opacity-100"
              )}
            >
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: status.color }}>{status.name}</span>
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white" style={{ backgroundColor: status.color }}>
                {/* Count would go here, for now just a placeholder or dot */}
                •
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input 
              type="date"
              value={dateRange.from}
              onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
              className="pl-9 pr-3 py-1.5 bg-white border border-gray-200 rounded-full text-xs focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange"
              placeholder="From Due Date"
            />
          </div>
          <span className="text-gray-400">—</span>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input 
              type="date"
              value={dateRange.to}
              onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
              className="pl-9 pr-3 py-1.5 bg-white border border-gray-200 rounded-full text-xs focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange"
              placeholder="To Due Date"
            />
          </div>
        </div>
      </div>

      {/* Middle row: Tabs */}
      <div className="px-4 py-2 flex items-center justify-end">
        <div className="inline-flex p-1 bg-gray-50 rounded-full border border-gray-200">
          {timeOptions.map(option => (
            <button
              key={option}
              onClick={() => setTimeFilter(option)}
              className={cn(
                "px-4 py-1.5 rounded-full text-xs font-semibold transition-all",
                timeFilter === option 
                  ? "bg-white text-brand-orange shadow-sm ring-1 ring-brand-orange/10" 
                  : "text-gray-500 hover:text-gray-700"
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom row: Search */}
      <div className="p-4 pt-0">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search by Order ID, Client Name, or Phone..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-gray-50/50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange transition-all"
          />
        </div>
      </div>
    </div>
  );
}
