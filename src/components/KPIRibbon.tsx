import React, { useMemo } from 'react';
import { Order } from '../types';
import { TrendingUp, AlertCircle, Wallet } from 'lucide-react';
import { cn } from '../lib/utils';

interface KPIRibbonProps {
  orders: Order[];
}

export function KPIRibbon({ orders }: KPIRibbonProps) {
  const stats = useMemo(() => {
    const totalBilled = orders.reduce((sum, order) => sum + order.amount, 0);
    const pendingBalance = orders.reduce((sum, order) => sum + order.balance, 0);
    const advanceReceived = orders.reduce((sum, order) => sum + (order.advance || 0), 0);

    return [
      {
        label: 'Total Billed',
        value: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(totalBilled),
        icon: TrendingUp,
        color: 'text-slate-600',
        bgColor: 'bg-slate-50',
        valueColor: 'text-gray-900'
      },
      {
        label: 'Pending Balance',
        value: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(pendingBalance),
        icon: AlertCircle,
        color: 'text-red-500',
        bgColor: 'bg-red-50',
        valueColor: 'text-red-600'
      },
      {
        label: 'Total Advance',
        value: new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(advanceReceived),
        icon: Wallet,
        color: 'text-emerald-600',
        bgColor: 'bg-emerald-50',
        valueColor: 'text-gray-900'
      },
    ];
  }, [orders]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {stats.map((stat) => (
        <div key={stat.label} className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-100 flex items-center gap-5 transition-transform hover:-translate-y-0.5 duration-200">
          <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center shrink-0", stat.bgColor)}>
            <stat.icon className={cn("w-6 h-6", stat.color)} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500 mb-1">{stat.label}</p>
            <p className={cn("text-2xl font-bold tracking-tight", stat.valueColor)}>{stat.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
