import React, { useState, useMemo, useEffect } from 'react';
import { Order, Payment, Client, User } from '../types';
import { Search, TrendingUp, AlertCircle, Save, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../lib/utils';
import { EmptyState } from './EmptyState';
import { Pagination } from './Pagination';
import { api } from '../services/api';

interface PaymentsScreenProps {
  orders: Order[];
  payments: Payment[];
  clients: Client[];
  onSuccess: (message: string) => void;
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
};

export function PaymentsScreen({ orders, payments, clients, onSuccess }: PaymentsScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [paymentPage, setPaymentPage] = useState(1);
  const [paymentPages, setPaymentPages] = useState(1);
  const [paymentTotal, setPaymentTotal] = useState(0);
  const [paymentList, setPaymentList] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [quickPayment, setQuickPayment] = useState({
    order_id: 0, // Changed to order_id
    amount: 0,
    date: format(new Date(), 'yyyy-MM-dd'),
    received_by: 0,
    description: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchUsers = async () => {
      const u = await api.getUsers(); // This might return an error object if the API fails
      const userData = Array.isArray(u) ? u : [];
      setUsers(userData);
      if (u.length > 0 && quickPayment.received_by === 0) {
        setQuickPayment(prev => ({ ...prev, received_by: Number(u[0].id) }));
      }
    };
    fetchUsers();
  }, []);

  const fetchPayments = async (page = 1) => {
    try {
      setIsLoading(true);
      const response = await api.getPayments(page);
      const paymentsData = response.data || response;
      setPaymentList(Array.isArray(paymentsData) ? paymentsData : []); // Ensure it's an array
      setPaymentPage(response.page || page);
      setPaymentPages(response.pages || 1);
      setPaymentTotal(response.total || paymentsData.length);
    } catch (error) {
      console.error('Error fetching payments:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const filteredPayments = useMemo(() => {
    return paymentList.filter(payment => 
      payment.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      payment.order_id?.toString().includes(searchQuery) ||
      payment.received_by_name?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [paymentList, searchQuery]);

  const totalCollections = paymentList.reduce((sum, p) => sum + p.amount, 0);
  const pendingReceivables = orders.reduce((sum, o) => sum + o.balance, 0);

  const handleQuickSave = async () => {
    if (!quickPayment.order_id || quickPayment.amount <= 0) {
      alert("Please select an order and enter an amount"); // This alert still refers to 'order'
      return;
    }
    setIsSubmitting(true);
    try {
      await api.addPayment(quickPayment);
      onSuccess(`Payment of ${formatCurrency(quickPayment.amount)} recorded successfully!`);
      setQuickPayment({
        ...quickPayment, // This still refers to 'order'
        order_id: 0,
        amount: 0,
        description: ''
      });
    } catch (error) {
      console.error("Error recording payment:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this payment?")) return;
    try {
      await api.deletePayment(id);
      onSuccess("Payment deleted successfully");
    } catch (error) {
      console.error("Error deleting payment:", error);
    }
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 shrink-0">
        <div className="bg-white p-6 rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Total Collections</p>
            <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalCollections)}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 flex items-center gap-4">
          <div className="w-12 h-12 bg-red-50 rounded-xl flex items-center justify-center text-red-600">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Pending Receivables</p>
            <p className="text-2xl font-bold text-gray-900">{formatCurrency(pendingReceivables)}</p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 flex flex-col flex-1 overflow-hidden">
        <div className="p-4 border-b border-gray-100 shrink-0 flex items-center justify-between">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input 
              type="text" 
              placeholder="Filter by Order ID, Receiver, or Description..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange transition-all"
            />
          </div>
        </div>

        {/* Mobile View: Payment Cards */}
        <div className="md:hidden flex-1 overflow-y-auto p-4 space-y-4">
          {filteredPayments.length === 0 ? (
            <EmptyState onClearFilters={() => setSearchQuery('')} message="No payments found." />
          ) : (
            filteredPayments.map((payment) => (
              <div key={payment.id} className="bg-white border border-gray-100 rounded-[32px] p-6 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.04)] space-y-4 relative overflow-hidden group hover:shadow-lg transition-all duration-300">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-500 transition-all group-hover:w-2" />
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">
                    {payment.date ? format(new Date(payment.date), 'MMM d, yyyy') : '-'}
                  </span>
                  <div className="bg-slate-900 text-white px-4 py-1.5 rounded-full shadow-lg shadow-slate-900/10">
                    <span className="font-bold text-[10px] uppercase tracking-wider">Order #{payment.order_id}</span>
                  </div>
                </div>
                <div>
                   <p className="text-lg font-black text-gray-900 leading-none tracking-tight">{payment.client?.organisation || payment.client?.full_name}</p>
                   <p className="text-xs text-gray-500 font-medium mt-2 bg-gray-50 inline-block px-3 py-1 rounded-lg border border-gray-100">{payment.description || 'Standard payment'}</p>
                </div>
                <div className="flex justify-between items-center pt-4 border-t border-gray-50">
                  <div className="flex flex-col"><span className="text-[10px] text-gray-400 uppercase font-black tracking-widest mb-1">Receipt Amount</span><p className="text-2xl font-black text-emerald-600 leading-none tracking-tighter">{formatCurrency(payment.amount)}</p></div>
                  <button 
                    onClick={() => handleDelete(payment.id)}
                    className="p-4 text-red-500 bg-red-50 rounded-2xl active:scale-90 transition-all hover:bg-red-100 shadow-sm"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop View: Table */}
        <div className="hidden md:block flex-1 overflow-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead className="bg-white border-b border-gray-100 text-xs uppercase tracking-wider text-gray-400 font-semibold sticky top-0 z-10">
              <tr>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Order</th>
                <th className="px-6 py-4">Amount</th>
                <th className="px-6 py-4">Description</th>
                <th className="px-6 py-4">Received By</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {/* Quick Entry Row */}
              <tr className="bg-brand-orange-light/20 border-b-2 border-brand-orange/10">
                <td className="px-6 py-4">
                  <input 
                    type="date" 
                    className="text-xs border border-gray-200 rounded-lg p-1.5 focus:ring-1 focus:ring-brand-orange bg-white"
                    value={quickPayment.date}
                    onChange={(e) => setQuickPayment({...quickPayment, date: e.target.value})}
                  />
                </td>
                <td className="px-6 py-4">
                  <select 
                    className="text-xs border border-gray-200 rounded-lg p-1.5 focus:ring-1 focus:ring-brand-orange bg-white min-w-[120px]"
                    value={quickPayment.order_id} // Changed to order_id
                    onChange={(e) => setQuickPayment({...quickPayment, order_id: Number(e.target.value)})} // Changed to order_id
                  >
                    <option value={0}>Select Order...</option>
                    {orders.map(o => (
                      <option key={o.id} value={o.id}>Order #{o.id} ({o.client?.organisation || o.client?.full_name})</option>
                    ))}
                  </select>
                </td>
                <td className="px-6 py-4">
                  <input 
                    type="number" 
                    placeholder="Amount"
                    className="w-24 text-xs border border-gray-200 rounded-lg p-1.5 focus:ring-1 focus:ring-brand-orange bg-white"
                    value={quickPayment.amount || ''}
                    onChange={(e) => setQuickPayment({...quickPayment, amount: Number(e.target.value)})}
                  />
                </td>
                <td className="px-6 py-4">
                  <input 
                    type="text" 
                    placeholder="Description..."
                    className="text-xs border border-gray-200 rounded-lg p-1.5 focus:ring-1 focus:ring-brand-orange bg-white w-48"
                    value={quickPayment.description}
                    onChange={(e) => setQuickPayment({...quickPayment, description: e.target.value})}
                  />
                </td>
                <td className="px-6 py-4">
                  <select 
                    className="text-xs border border-gray-200 rounded-lg p-1.5 focus:ring-1 focus:ring-brand-orange bg-white w-32"
                    value={quickPayment.received_by}
                    onChange={(e) => setQuickPayment({...quickPayment, received_by: Number(e.target.value)})}
                  >
                    {users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                  </select>
                </td>
                <td className="px-6 py-4 text-right">
                  <button 
                    onClick={handleQuickSave}
                    disabled={isSubmitting}
                    className="flex items-center gap-2 px-4 py-2 bg-brand-orange text-white rounded-lg text-xs font-bold hover:bg-brand-orange-hover transition-all shadow-sm disabled:opacity-50 ml-auto"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save
                  </button>
                </td>
              </tr>

              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-20 text-center">
                    <EmptyState onClearFilters={() => setSearchQuery('')} message="No payments found." />
                  </td>
                </tr>
              ) : (
                filteredPayments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-brand-orange-light/50 transition-colors group">
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {payment.date ? format(new Date(payment.date), 'MMM d, yyyy') : '-'}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-brand-orange font-medium text-sm">
                        Order #{payment.order_id} // Changed to order_id
                      </span>
                      <p className="text-xs text-gray-400">{payment.client?.organisation || payment.client?.full_name}</p>
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-900">
                      {formatCurrency(payment.amount)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {payment.description || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {payment.received_by_name}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button 
                        onClick={() => handleDelete(payment.id)}
                        className="p-2 text-gray-400 sm:text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <div className="border-t border-gray-100 px-4 py-4 sm:px-6">
            <Pagination
              currentPage={paymentPage}
              totalPages={paymentPages}
              totalRecords={paymentTotal}
              recordsPerPage={15}
              onPageChange={(page) => fetchPayments(page)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
