import React, { useMemo } from 'react';
import { Order } from '../types';
import { TrendingUp, AlertCircle, Wallet } from 'lucide-react';
import { cn } from '../lib/utils';

interface KPIRibbonProps {
  stats?: {
    totalBilled: number;
    totalAdvance: number;
    totalBalance: number;
  };
  activeFilter: 'all' | 'pending' | 'advance';
  onFilterChange: (filter: 'all' | 'pending' | 'advance') => void;
}

export function KPIRibbon({ stats, activeFilter, onFilterChange }: KPIRibbonProps) {
  const items = useMemo(() => {
    return [
      {
        id: 'all' as const,
        label: 'Total Billed',
        value: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(stats?.totalBilled || 0),
        icon: TrendingUp,
        color: 'text-slate-600',
        bgColor: 'bg-white',
        accent: 'border-slate-200',
        valueColor: 'text-gray-900'
      },
      {
        id: 'pending' as const,
        label: 'Pending Balance',
        value: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(stats?.totalBalance || 0),
        icon: AlertCircle,
        color: 'text-red-500',
        bgColor: 'bg-red-50/50',
        accent: 'border-red-100',
        valueColor: 'text-red-600'
      },
      {
        id: 'advance' as const,
        label: 'Total Advance',
        value: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(stats?.totalAdvance || 0),
        icon: Wallet,
        color: 'text-emerald-600',
        bgColor: 'bg-emerald-50/50',
        accent: 'border-emerald-100',
        valueColor: 'text-gray-900'
      },
    ];
  }, [stats]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
      {items.map((stat) => (
        <button 
          key={stat.label} 
          onClick={() => onFilterChange(stat.id)}
          className={cn(
            "bg-white rounded-[2rem] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border-2 flex items-center gap-5 transition-all hover:shadow-2xl hover:-translate-y-1 duration-300 text-left outline-none",
            stat.accent,
            activeFilter === stat.id ? "ring-2 ring-brand-orange ring-offset-2 scale-[1.02]" : "opacity-80 grayscale-[0.3] hover:grayscale-0 hover:opacity-100"
          )}
        >
          <div className={cn("w-16 h-16 rounded-[1.25rem] flex items-center justify-center shrink-0 shadow-inner", stat.bgColor)}>
            <stat.icon className={cn("w-6 h-6", stat.color)} />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-1">{stat.label}</p>
            <p className={cn("text-3xl font-black tracking-tight leading-none", stat.valueColor)}>{stat.value}</p>
          </div>
        </button>
      ))}
    </div>
  );
}
