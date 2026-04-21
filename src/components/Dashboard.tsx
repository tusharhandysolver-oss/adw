import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../services/api';
import { Order } from '../types';
import { format } from 'date-fns';
import { AlertCircle, Clock, TrendingUp, TrendingDown, Users, ShoppingBag, Wallet, Trophy, Calendar, ArrowUpRight, ArrowDownRight, LayoutDashboard } from 'lucide-react';
import { motion } from 'motion/react';
import { Pagination } from './Pagination';
import { cn } from '../lib/utils';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend } from 'recharts';

export const Dashboard: React.FC = () => {
  const [summary, setSummary] = useState<any>(null);
  const [topClients, setTopClients] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [shopComparison, setShopComparison] = useState<any[]>([]);
  const [overdue, setOverdue] = useState<Order[]>([]);
  const [overduePage, setOverduePage] = useState(1);
  const [overduePages, setOverduePages] = useState(1);
  const [overdueTotal, setOverdueTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedShop, setSelectedShop] = useState<number>(0); // 0: All, 1: Shop 1, 2: Emerald
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [summaryData, topClientsData, revenueChartData, comparisonData]: any[] = await Promise.all([
          api.getDashboardSummary(selectedShop || undefined),
          api.getTopClients(selectedShop || undefined),
          api.getRevenueChartData(),
          api.getShopComparisonData()
        ]);
        setSummary(summaryData);
        setTopClients(Array.isArray(topClientsData) ? topClientsData : topClientsData?.data || []);
        setRevenueData(Array.isArray(revenueChartData) ? revenueChartData : revenueChartData?.data || []);
        setShopComparison(comparisonData);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [selectedShop]);

  useEffect(() => {
    const loadOverdue = async () => {
      try {
        const response: any = await api.getOverdueOrders(overduePage, selectedShop || undefined);
        const isArray = Array.isArray(response);
        const items = Array.isArray(response?.data) ? response.data : (isArray ? response : []);
        const total = response?.total ?? (isArray ? response.length : 0);
        const pages = response?.pages ?? (isArray ? Math.max(1, Math.ceil(total / 15)) : 1);
        const pageItems = isArray ? items.slice((overduePage - 1) * 15, overduePage * 15) : items;

        setOverdue(pageItems);
        setOverduePages(pages);
        setOverdueTotal(total);
      } catch (error) {
        console.error('Error fetching overdue orders:', error);
      }
    };

    loadOverdue();
  }, [overduePage, selectedShop]);

  // Calculate Revenue Trend (Current vs Previous Month)
  const revenueTrend = useMemo(() => {
    if (!Array.isArray(revenueData) || revenueData.length < 2) return { percent: 0, isPositive: true };
    
    // Sort by month to ensure chronological comparison
    const sorted = [...revenueData].sort((a, b) => a.month.localeCompare(b.month));
    const currentMonthRev = sorted[sorted.length - 1].revenue || 0;
    const prevMonthRev = sorted[sorted.length - 2].revenue || 0;

    if (prevMonthRev === 0) return { percent: currentMonthRev > 0 ? 100 : 0, isPositive: true };

    const diff = currentMonthRev - prevMonthRev;
    const percent = (diff / prevMonthRev) * 100;
    return { percent, isPositive: percent >= 0 };
  }, [revenueData]);

  const summaryCards = [
    { label: 'Total Revenue', value: summary?.total_revenue || 0, icon: revenueTrend.isPositive ? TrendingUp : TrendingDown, color: 'text-emerald-600', bg: 'bg-emerald-50', gradient: 'from-emerald-500/20 to-transparent', trend: revenueTrend.percent, isPositive: revenueTrend.isPositive },
    { label: 'Pending Balance', value: summary?.total_pending || 0, icon: Wallet, color: 'text-red-600', bg: 'bg-red-50', gradient: 'from-red-500/20 to-transparent' },
    { label: 'Total Orders', value: summary?.total_orders || 0, icon: ShoppingBag, color: 'text-blue-600', bg: 'bg-blue-50', isCurrency: false, gradient: 'from-blue-500/20 to-transparent' },
    { label: 'Total Clients', value: summary?.total_clients || 0, icon: Users, color: 'text-purple-600', bg: 'bg-purple-50', isCurrency: false, gradient: 'from-purple-500/20 to-transparent' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 p-4 lg:p-6 max-w-7xl mx-auto">
      {/* Shop Filter */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-black text-gray-900 tracking-tight">Overview</h2>
        <div className="flex bg-gray-100 p-1 rounded-2xl border border-gray-200 shadow-sm">
          {[
            { id: 0, label: 'All Shops' },
            { id: 1, label: 'Shop 1' },
            { id: 2, label: 'Emerald Plaza' }
          ].map((shop) => (
            <button
              key={shop.id}
              onClick={() => setSelectedShop(shop.id)}
              className={cn(
                "px-4 py-2 text-xs font-black uppercase tracking-widest rounded-xl transition-all",
                selectedShop === shop.id 
                  ? "bg-white text-brand-orange shadow-sm" 
                  : "text-gray-400 hover:text-gray-600"
              )}
            >
              {shop.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {summaryCards.map((card, index) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200, delay: index * 0.1 }}
            className={cn("bg-white p-6 rounded-[2.5rem] shadow-[0_10px_40px_-10px_rgba(0,0,0,0.04)] border border-gray-100 flex items-center gap-4 relative overflow-hidden group hover:shadow-2xl transition-all duration-500 cursor-default")}
          >
            <div className={cn("absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity duration-500", card.gradient)} />
            <div className={`${card.bg} ${card.color} p-4 rounded-[1.5rem] relative z-10 transition-transform duration-500 group-hover:scale-110 shadow-sm`}>
              <card.icon size={28} />
            </div>
            <div className="relative z-10 min-w-0 flex-1">
              <p className="text-[11px] font-black uppercase tracking-widest text-gray-400 mb-1">{card.label}</p>
              <p className="text-xl sm:text-2xl lg:text-3xl font-black text-gray-900 tracking-tighter" title={card.isCurrency === false ? String(card.value) : `₹${card.value}`}>
                {card.isCurrency === false ? card.value : `₹${new Intl.NumberFormat('en-IN').format(Math.round(card.value))}`}
              </p>
              
              {card.label === 'Total Revenue' && card.trend !== undefined && (
                <div className={cn(
                  "flex items-center gap-1 text-[10px] font-bold mt-1 uppercase tracking-wider",
                  card.isPositive ? "text-emerald-500" : "text-red-500"
                )}>
                  {card.isPositive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                  {Math.abs(card.trend).toFixed(1)}% vs last month
                </div>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 w-full">
        {/* Revenue Chart */}
        <div className="lg:col-span-2 bg-white p-8 rounded-[2rem] shadow-[0_10px_40px_-10px_rgba(0,0,0,0.04)] border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-black text-gray-900 flex items-center gap-3">
              <Calendar className="text-orange-500" size={20} />
              Revenue Trend (Last 6 Months)
            </h3>
          </div>
          <div className="w-full h-[320px] min-h-[320px] flex flex-col" style={{ minWidth: 0 }}>
            {Array.isArray(revenueData) && revenueData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis
                  dataKey={(d) => d.month || d.label || ''}
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#9ca3af', fontSize: 12 }}
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#9ca3af', fontSize: 12 }}
                  tickFormatter={(value) => `₹${value >= 1000 ? (value/1000).toFixed(1) + 'k' : value}`}
                />
                <Tooltip 
                  cursor={{ fill: '#f9fafb' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                  formatter={(value: number) => [`₹${new Intl.NumberFormat('en-IN').format(value)}`, 'Revenue']}
                />
                <Bar dataKey="revenue" radius={[4, 4, 0, 0]}>
                  {revenueData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === revenueData.length - 1 ? '#f97316' : '#fdba74'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-400">
                <p>No revenue data available</p>
              </div>
            )}
          </div>
        </div>

        {/* Top Clients */}
        <div className="bg-white p-8 rounded-[2rem] shadow-[0_10px_40px_-10px_rgba(0,0,0,0.04)] border border-gray-100">
          <h3 className="text-xl font-black text-gray-900 mb-6 flex items-center gap-3">
            <Trophy className="text-yellow-500" size={20} />
            Top Clients
          </h3>
          <div className="space-y-4">
            {Array.isArray(topClients) && topClients.map((client, index) => (
              <div key={client.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center font-bold text-sm">
                    {index + 1}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900 truncate max-w-[120px]">{client.organisation || client.full_name}</p>
                    <p className="text-xs text-gray-500">{client.order_count} Orders</p>
                  </div>
                </div>
                <p className="text-sm font-bold text-gray-900">
                  ₹{new Intl.NumberFormat('en-IN').format(Math.round(client.total_spent))}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Shop Performance Comparison */}
      <div className="bg-white p-8 rounded-[2rem] shadow-[0_10px_40px_-10px_rgba(0,0,0,0.04)] border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-black text-gray-900 flex items-center gap-3">
            <LayoutDashboard className="text-orange-500" size={20} />
            Shop Performance: Design Value vs Total Amount
          </h3>
          <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200 shadow-sm">
            {(['bar', 'line'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setChartType(type)}
                className={cn(
                  "px-3 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all",
                  chartType === type 
                    ? "bg-white text-brand-orange shadow-sm" 
                    : "text-gray-400 hover:text-gray-600"
                )}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
        <div className="w-full h-[320px] min-h-[320px]">
          {shopComparison.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'bar' ? (
                <BarChart data={shopComparison} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#9ca3af', fontSize: 12 }}
                    tickFormatter={(value) => `₹${value >= 1000 ? (value/1000).toFixed(1) + 'k' : value}`}
                  />
                  <Tooltip 
                    cursor={{ fill: '#f9fafb' }}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                    formatter={(value: number) => `₹${new Intl.NumberFormat('en-IN').format(value)}`}
                  />
                  <Legend verticalAlign="top" height={36}/>
                  <Bar name="Total Amount" dataKey="amount" fill="#f97316" radius={[4, 4, 0, 0]} />
                  <Bar name="Design Value" dataKey="designValue" fill="#fdba74" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : (
                <LineChart data={shopComparison} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#9ca3af', fontSize: 12 }}
                    tickFormatter={(value) => `₹${value >= 1000 ? (value/1000).toFixed(1) + 'k' : value}`}
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                    formatter={(value: number) => `₹${new Intl.NumberFormat('en-IN').format(value)}`}
                  />
                  <Legend verticalAlign="top" height={36}/>
                  <Line type="monotone" name="Total Amount" dataKey="amount" stroke="#f97316" strokeWidth={3} dot={{ r: 6 }} activeDot={{ r: 8 }} />
                  <Line type="monotone" name="Design Value" dataKey="designValue" stroke="#fdba74" strokeWidth={3} dot={{ r: 6 }} activeDot={{ r: 8 }} />
                </LineChart>
              )}
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400">
              <p>No comparison data available</p>
            </div>
          )}
        </div>
      </div>

      {/* Overdue Orders */}
      <section>
        <div className="bg-red-50 border-b border-red-100 px-4 py-2 mb-4 flex items-center justify-between rounded-t-xl">
          <h2 className="text-red-600 font-bold text-sm uppercase tracking-wider flex items-center gap-2">
            <AlertCircle size={18} />
            Overdue Orders
          </h2>
          <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold">
            {overdueTotal} Pending
          </span>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/50 border-b border-gray-100">
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Order ID</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Client</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Balance</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {!Array.isArray(overdue) || overdue.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-gray-400 italic">
                      No overdue orders found. Great job!
                    </td>
                  </tr>
                ) : (
                  overdue.map((order) => (
                    <tr key={order.id} className="hover:bg-gray-50/50 transition-colors group">
                      <td className="px-6 py-4 font-mono text-sm text-gray-500 group-hover:text-orange-600 transition-colors">#{order.id}</td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-bold text-gray-900">{order.client?.organisation || 'N/A'}</div>
                        <div className="text-xs text-gray-500">{order.client?.full_name}</div>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        ₹{new Intl.NumberFormat('en-IN').format(order.amount)}
                      </td>
                      <td className="px-6 py-4 text-sm font-bold text-red-600">
                        ₹{new Intl.NumberFormat('en-IN').format(order.balance)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-red-600 font-bold text-sm">
                          <Clock size={14} />
                          {order.due_date ? format(new Date(order.due_date), 'MMM d, yyyy') : 'N/A'}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={overduePage}
            totalPages={overduePages}
            totalRecords={overdueTotal}
            recordsPerPage={15}
            onPageChange={(page) => setOverduePage(page)}
          />
        </div>
      </section>
    </div>
  );
};
