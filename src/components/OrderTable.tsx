import React, { useState } from 'react';
import { Order, Client, OrderStatus } from '../types';
import { FileText, Edit3, Inbox, Calendar, User, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { QuickAddClientModal } from './QuickAddClientModal';
import { api } from '../services/api';
import { cn } from '../lib/utils';

interface OrderTableProps {
  orders: Order[];
  clients: Client[];
  statuses: OrderStatus[];
  onEdit: (order: Order) => void;
  onCreate: () => void;
  onDownload: (order: Order) => void;
  onSuccess: (message: string) => void;
  onRefreshClients?: () => void;
  shop_no: number;
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
};

export function OrderTable({ orders, clients, statuses, onEdit, onCreate, onDownload, onSuccess, onRefreshClients, shop_no }: OrderTableProps) {
  const [isQuickAddClientOpen, setIsQuickAddClientOpen] = useState(false);

  return (
    <div className="w-full overflow-x-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Orders</h2>
          <p className="text-xs text-gray-500">Create and update orders with a full form.</p>
        </div>
        <button
          onClick={onCreate}
          aria-label="Create new order"
          className="inline-flex items-center gap-2 px-3 py-2 bg-brand-orange text-white rounded-xl text-xs font-semibold hover:bg-brand-orange-hover transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Order
        </button>
      </div>
      <table className="w-full text-left border-collapse whitespace-nowrap min-w-[1000px]">
        <thead>
          <tr className="bg-white border-b border-gray-100 text-xs uppercase tracking-wider text-gray-400 font-semibold">
            <th className="px-6 py-4 font-medium" rowSpan={2}>Order Details</th>
            <th className="px-6 py-4 font-medium" rowSpan={2}>Shop</th>
            <th className="px-6 py-4 font-medium" rowSpan={2}>Client</th>
            <th className="px-6 py-4 font-medium" rowSpan={2}>Status</th>
            <th className="px-6 py-4 font-medium" rowSpan={2}>Due Date</th>
            <th className="px-6 py-4 font-medium" rowSpan={2}>Design Value</th>
            <th className="px-6 py-3 text-center border-l border-gray-100 font-medium border-b" colSpan={3}>Ledger</th>
            <th className="px-6 py-4 text-right font-medium" rowSpan={2}>Actions</th>
          </tr>
          <tr className="bg-gray-50/30 border-b border-gray-100 text-[11px] uppercase tracking-wider text-gray-400 font-medium">
            <th className="px-4 py-2 border-l border-gray-100 text-right">Amount</th>
            <th className="px-4 py-2 text-right">Advance</th>
            <th className="px-4 py-2 text-right">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {orders.length === 0 ? (
            <tr>
              <td colSpan={9} className="px-6 py-20 text-center">
                <div className="flex flex-col items-center justify-center">
                  <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                    <Inbox className="w-8 h-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-1">No orders found</h3>
                  <p className="text-gray-500 max-w-sm">We couldn't find any orders matching your current filters.</p>
                </div>
              </td>
            </tr>
          ) : (
            orders.map((order) => (
              <tr key={order.id} className="hover:bg-brand-orange-light transition-colors group">
                <td className="px-6 py-4">
                  <div className="flex flex-col">
                    <span className="font-medium text-gray-900">Order #{order.id}</span>
                    <span className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {order.order_date ? format(new Date(order.order_date), 'MMM d, yyyy') : '-'}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className="text-xs font-medium text-gray-400">
                    Shop {order.shop_no}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-xs font-medium text-gray-600 shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-medium text-gray-900">{order.client?.organisation || order.client?.full_name}</span>
                      <span className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                        {order.client?.full_name} • {order.client?.phone}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span 
                    className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold text-white shadow-sm"
                    style={{ backgroundColor: order.status?.color || '#9ca3af' }}
                  >
                    {order.status?.name || 'Unknown'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span className="text-sm text-gray-600">
                    {order.due_date ? format(new Date(order.due_date), 'MMM d, yyyy') : '-'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span className="text-sm font-medium text-gray-600">
                    {order.design_value ? order.design_value.toFixed(2) : '0.00'}
                  </span>
                </td>
                <td className="px-4 py-4 border-l border-gray-100 text-right text-sm text-gray-600">
                  {formatCurrency(order.amount)}
                </td>
                <td className="px-4 py-4 text-right text-sm text-gray-600">
                  {formatCurrency(order.advance)}
                </td>
                <td className="px-4 py-4 text-right text-sm">
                  {order.balance > 0 ? (
                    <span className="inline-flex items-center px-2 py-1 rounded-md bg-red-50 text-red-600 font-medium text-xs">
                      {formatCurrency(order.balance)}
                    </span>
                  ) : (
                    <span className="text-gray-400 font-medium">
                      {formatCurrency(order.balance)}
                    </span>
                  )}
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button 
                      onClick={() => onDownload(order)}
                      aria-label={`Generate invoice for order ${order.id}`}
                      className="p-2 text-gray-400 hover:text-brand-orange hover:bg-brand-orange/10 rounded-lg transition-colors relative group/btn"
                      title="Generate Invoice"
                    >
                      <FileText className="w-4 h-4" />
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 invisible group-hover/btn:opacity-100 group-hover/btn:visible transition-all whitespace-nowrap z-10">
                        Generate
                      </div>
                    </button>
                    <button 
                      onClick={() => onEdit(order)}
                      aria-label={`Edit order ${order.id}`}
                      className="p-2 text-gray-400 hover:text-brand-orange hover:bg-brand-orange/10 rounded-lg transition-colors relative group/btn"
                    >
                      <Edit3 className="w-4 h-4" />
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 invisible group-hover/btn:opacity-100 group-hover/btn:visible transition-all whitespace-nowrap z-10">
                        Update
                      </div>
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <QuickAddClientModal 
        isOpen={isQuickAddClientOpen} 
        onClose={() => setIsQuickAddClientOpen(false)} 
        onSuccess={(clientId) => {
          if (onRefreshClients) onRefreshClients();
        }}
      />
    </div>
  );
}
