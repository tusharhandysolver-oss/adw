import React, { useState } from 'react';
import { Order, Client, OrderStatus } from '../types';
import { FileText, Edit3, Inbox, Calendar, User, Plus, Trash2 } from 'lucide-react';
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
  onDelete?: (id: number) => void;
  onSuccess: (message: string) => void;
  onRefreshClients?: () => void;
  shop_no: number;
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
};

export function OrderTable({ orders, clients, statuses, onEdit, onCreate, onDownload, onDelete, onSuccess, onRefreshClients, shop_no }: OrderTableProps) {
  const [isQuickAddClientOpen, setIsQuickAddClientOpen] = useState(false);

  return (
    <div className="w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Orders</h2>
        </div>
        <button
          onClick={onCreate}
          aria-label="Create new order"
          className="inline-flex items-center gap-2 px-6 py-3 bg-brand-orange text-white rounded-xl text-xs font-bold hover:bg-brand-orange-hover transition-all shadow-md active:scale-95 ml-2"
        >
          <Plus className="w-4 h-4" />
          New Order
        </button>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-4 px-4 pb-4">
        {orders.length === 0 ? (
           <div className="py-10 text-center text-gray-500">No orders found</div>
        ) : (
          orders.map((order) => (
            <div key={order.id} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm space-y-3">
              <div className="flex justify-between items-start">
                <div className="flex flex-col">
                  <span className="font-bold text-gray-900">Order #{order.id}</span>
                  <span className="text-[10px] text-gray-500">{order.order_date ? format(new Date(order.order_date), 'MMM d, yyyy') : '-'}</span>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold text-white shadow-sm" style={{ backgroundColor: order.status?.color || '#9ca3af' }}>
                  {order.status?.name || 'Unknown'}
                </span>
              </div>
              <div className="pt-2 border-t border-gray-50">
                <p className="text-xs font-bold text-gray-900">{order.client?.organisation || order.client?.full_name}</p>
                <p className="text-[10px] text-gray-500">{order.client?.phone}</p>
              </div>
              <div className="grid grid-cols-3 gap-2 py-2 bg-gray-50 rounded-xl px-3">
                <div className="text-center"><p className="text-[9px] text-gray-400 uppercase">Billed</p><p className="text-xs font-bold">{formatCurrency(order.amount)}</p></div>
                <div className="text-center"><p className="text-[9px] text-gray-400 uppercase">Paid</p><p className="text-xs font-bold text-emerald-600">{formatCurrency(order.advance)}</p></div>
                <div className="text-center"><p className="text-[9px] text-gray-400 uppercase">Balance</p><p className={cn("text-xs font-bold", order.balance > 0 ? "text-red-600" : "text-gray-900")}>{formatCurrency(order.balance)}</p></div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button onClick={() => onDownload(order)} className="p-2.5 bg-gray-100 text-gray-600 rounded-xl active:bg-brand-orange/10 active:text-brand-orange"><FileText size={18} /></button>
                <button onClick={() => onEdit(order)} className="p-2.5 bg-brand-orange text-white rounded-xl active:scale-95"><Edit3 size={18} /></button>
                {onDelete && (
                  <button onClick={() => onDelete(order.id)} className="p-2.5 bg-red-50 text-red-500 rounded-xl active:scale-95"><Trash2 size={18} /></button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <table className="hidden md:table w-full text-left border-collapse whitespace-nowrap">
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
                    {onDelete && (
                      <button
                        onClick={() => onDelete(order.id)}
                        aria-label={`Delete order ${order.id}`}
                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors relative group/btn"
                      >
                        <Trash2 className="w-4 h-4" />
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 invisible group-hover/btn:opacity-100 group-hover/btn:visible transition-all whitespace-nowrap z-10">
                          Delete
                        </div>
                      </button>
                    )}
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
