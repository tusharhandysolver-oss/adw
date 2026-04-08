import React, { useMemo } from 'react';
import { Order } from '../types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { format, subDays, isAfter, parseISO } from 'date-fns';

interface ReportsScreenProps {
  orders: Order[];
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
};

export function ReportsScreen({ orders }: ReportsScreenProps) {
  // 1. Trend Line Chart Data (Orders vs Collections last 30 days)
  const trendData = useMemo(() => {
    const thirtyDaysAgo = subDays(new Date(), 30);
    const dataMap = new Map<string, { date: string, orders: number, collections: number }>();
    
    // Initialize last 30 days
    for (let i = 29; i >= 0; i--) {
      const d = subDays(new Date(), i);
      const dateStr = format(d, 'MMM dd');
      dataMap.set(dateStr, { date: dateStr, orders: 0, collections: 0 });
    }

    orders.forEach(order => {
      const orderDate = parseISO(order.order_date);
      if (isAfter(orderDate, thirtyDaysAgo)) {
        const dateStr = format(orderDate, 'MMM dd');
        if (dataMap.has(dateStr)) {
          dataMap.get(dateStr)!.orders += order.amount;
          dataMap.get(dateStr)!.collections += (order.advance || 0);
        }
      }
    });

    return Array.from(dataMap.values());
  }, [orders]);

  // 2. Pie Chart Data (Orders by Status)
  const statusData = useMemo(() => {
    const counts: Record<string, number> = {};
    orders.forEach(order => {
      const statusName = order.status?.name || 'Unknown';
      counts[statusName] = (counts[statusName] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [orders]);

  const COLORS = ['#E67E22', '#F39C12', '#F1C40F', '#D35400', '#E74C3C', '#3498DB', '#2ECC71'];

  // 3. Top Items Table
  const topItems = useMemo(() => {
    const itemMap = new Map<string, { name: string, count: number, revenue: number }>();
    orders.forEach(order => {
      order.items?.forEach(item => {
        if (!itemMap.has(item.item)) {
          itemMap.set(item.item, { name: item.item, count: 0, revenue: 0 });
        }
        const existing = itemMap.get(item.item)!;
        existing.count += item.quantity;
        existing.revenue += item.amount;
      });
    });
    return Array.from(itemMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [orders]);

  return (
    <div className="flex flex-col h-full space-y-6 overflow-y-auto pb-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend Line Chart */}
        <div className="bg-white p-6 rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 lg:col-span-2">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Orders vs. Advance (Last 30 Days)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <defs>
                  <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E67E22" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#E67E22" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorCollections" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F39C12" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#F39C12" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} tickFormatter={(value) => `₹${value/1000}k`} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px -4px rgba(0,0,0,0.1)' }}
                  formatter={(value: number) => formatCurrency(value)}
                />
                <Line type="monotone" dataKey="orders" name="Orders" stroke="#E67E22" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: '#E67E22', stroke: '#fff', strokeWidth: 2 }} />
                <Line type="monotone" dataKey="collections" name="Advance" stroke="#F39C12" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: '#F39C12', stroke: '#fff', strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart */}
        <div className="bg-white p-6 rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 flex flex-col">
          <h3 className="text-lg font-bold text-gray-900 mb-2">Orders by Status</h3>
          <div className="flex-1 min-h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px -4px rgba(0,0,0,0.1)' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            {statusData.map((entry, index) => (
              <div key={entry.name} className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                <span className="text-gray-600 truncate" title={entry.name}>{entry.name}</span>
                <span className="font-medium text-gray-900 ml-auto">{entry.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Items Table */}
      <div className="bg-white rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h3 className="text-lg font-bold text-gray-900">Top Items by Revenue</h3>
        </div>
        <table className="w-full text-left border-collapse">
          <thead className="bg-gray-50/50 border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500 font-medium">
            <tr>
              <th className="px-6 py-4">Item Name</th>
              <th className="px-6 py-4 text-right">Units Sold</th>
              <th className="px-6 py-4 text-right">Total Revenue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {topItems.map((item, index) => (
              <tr key={index} className="hover:bg-gray-50/50 transition-colors">
                <td className="px-6 py-4 font-medium text-gray-900">{item.name}</td>
                <td className="px-6 py-4 text-right text-gray-600">{item.count}</td>
                <td className="px-6 py-4 text-right font-bold text-brand-orange">{formatCurrency(item.revenue)}</td>
              </tr>
            ))}
            {topItems.length === 0 && (
              <tr>
                <td colSpan={3} className="px-6 py-8 text-center text-gray-500">No item data available.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
