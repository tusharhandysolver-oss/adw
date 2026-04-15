import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Order } from '../types';
import { format } from 'date-fns';
import { AlertCircle, Clock, TrendingUp, Users, ShoppingBag, Wallet, Trophy, Calendar } from 'lucide-react';
import { motion } from 'motion/react';
import { Pagination } from './Pagination';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [topClients, setTopClients] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [overdue, setOverdue] = useState<Order[]>([]);
  const [overduePage, setOverduePage] = useState(1);
  const [overduePages, setOverduePages] = useState(1);
  const [overdueTotal, setOverdueTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, summaryData, topClientsData, revenueChartData]: any[] = await Promise.all([
          api.getDashboardStats(),
          api.getDashboardSummary(),
          api.getTopClients(),
          api.getRevenueChartData()
        ]);
        setStats(Array.isArray(statsData) ? statsData : statsData?.data || []);
        setSummary(summaryData);
        setTopClients(Array.isArray(topClientsData) ? topClientsData : topClientsData?.data || []);
        setRevenueData(Array.isArray(revenueChartData) ? revenueChartData : revenueChartData?.data || []);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    const loadOverdue = async () => {
      try {
        const response: any = await api.getOverdueOrders(overduePage);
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
  }, [overduePage]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  const summaryCards = [
    { label: 'Total Revenue', value: summary?.total_revenue || 0, icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Pending Balance', value: summary?.total_pending || 0, icon: Wallet, color: 'text-red-600', bg: 'bg-red-50' },
    { label: 'Total Orders', value: summary?.total_orders || 0, icon: ShoppingBag, color: 'text-blue-600', bg: 'bg-blue-50', isCurrency: false },
    { label: 'Total Clients', value: summary?.total_clients || 0, icon: Users, color: 'text-purple-600', bg: 'bg-purple-50', isCurrency: false },
  ];

  return (
    <div className="space-y-8 p-6 max-w-7xl mx-auto">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {summaryCards.map((card, index) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4"
          >
            <div className={`${card.bg} ${card.color} p-3 rounded-xl`}>
              <card.icon size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">{card.label}</p>
              <p className="text-2xl font-bold text-gray-900">
                {card.isCurrency === false ? card.value : `₹${new Intl.NumberFormat('en-IN').format(Math.round(card.value))}`}
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 w-full">
        {/* Revenue Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Calendar className="text-orange-500" size={20} />
              Revenue Trend (Last 6 Months)
            </h3>
          </div>
          <div className="w-full" style={{ minHeight: '320px', height: '320px', display: 'block', minWidth: 0 }}>
            {Array.isArray(revenueData) && revenueData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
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
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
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

      {/* Category wise INR Amount */}
      <section>
        <div className="bg-orange-50 border-b border-orange-100 px-4 py-2 mb-6 rounded-t-xl">
          <h2 className="text-orange-600 font-bold text-sm uppercase tracking-wider">
            Category wise INR Amount
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {Array.isArray(stats) && stats.map((stat, index) => (
            <motion.div
              key={stat.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col items-center text-center hover:shadow-md transition-shadow"
            >
              <div 
                className="w-2 h-2 rounded-full mb-3" 
                style={{ backgroundColor: stat.color || '#e2e8f0' }}
              />
              <span className="text-gray-500 text-xs font-bold uppercase tracking-tight mb-2">{stat.name}</span>
              <span className="text-gray-400 text-xs mb-1">{stat.order_count} Orders</span>
              <span className="text-gray-900 text-xl font-black">
                ₹{new Intl.NumberFormat('en-IN').format(Math.round(stat.total_amount || 0))}
              </span>
            </motion.div>
          ))}
        </div>
      </section>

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
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {!Array.isArray(overdue) || overdue.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-400 italic">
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
                      <td className="px-6 py-4 text-center">
                        <span 
                          className="px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest"
                          style={{ 
                            backgroundColor: `${order.status?.color}15`, 
                            color: order.status?.color,
                            border: `1px solid ${order.status?.color}30`
                          }}
                        >
                          {order.status?.name}
                        </span>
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
