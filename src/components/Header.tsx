import React, { useState } from 'react';
import { Search, Bell } from 'lucide-react';
import { format } from 'date-fns';
import { Order } from '../types';

interface HeaderProps {
  title?: string;
  user?: any;
  overdueOrders?: Order[];
}

export function Header({ title = "Orders", user, overdueOrders = [] }: HeaderProps) {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const overdueCount = overdueOrders.length;
  return (
    <header className="h-20 bg-white border-b border-gray-100 flex items-center justify-between px-8 shrink-0 sticky top-0 z-10 shadow-[0_4px_24px_rgba(0,0,0,0.02)]">
      <div className="flex items-center gap-6">
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">{title}</h1>
      </div>
      
      <div className="flex items-center gap-6">
        <div className="relative hidden md:block w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Global search..." 
            className="w-full pl-9 pr-4 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange transition-all"
          />
        </div>
        
      <div className="flex items-center gap-4">
          <div className="relative">
            <button
              onClick={() => setShowNotifications((prev) => !prev)}
              className="relative p-2.5 text-gray-400 hover:text-brand-orange hover:bg-brand-orange-light rounded-xl transition-colors"
            >
              <Bell className="w-5 h-5" />
              {overdueCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-5 rounded-full bg-brand-orange text-white text-[10px] font-bold flex items-center justify-center px-1.5">
                  {overdueCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 z-50 overflow-hidden">
                <div className="p-4 border-b border-gray-100">
                  <p className="text-sm font-semibold text-gray-900">Overdue Orders</p>
                  <p className="text-xs text-gray-500 mt-1">{overdueCount} overdue order{overdueCount === 1 ? '' : 's'} pending</p>
                </div>
                <div className="max-h-72 overflow-y-auto">
                  {overdueOrders.length > 0 ? overdueOrders.slice(0, 5).map((order) => (
                    <div key={order.id} className="px-4 py-3 hover:bg-gray-50 border-b last:border-b-0">
                      <p className="text-sm font-semibold text-gray-900">Order #{order.id}</p>
                      <p className="text-xs text-slate-500">{order.client_organisation || order.client_name || order.client?.organisation || order.client?.full_name || 'Unknown client'}</p>
                      <p className="text-xs text-red-600 mt-1">Due {order.due_date ? format(new Date(order.due_date), 'MMM d, yyyy') : 'N/A'}</p>
                    </div>
                  )) : (
                    <div className="px-4 py-4 text-sm text-gray-500">No overdue orders at the moment.</div>
                  )}
                </div>
              </div>
            )}
          </div>

          {user && (
            <div className="relative">
              <button 
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 px-4 py-2.5 text-gray-600 hover:bg-gray-50/80 rounded-xl transition-colors text-sm font-medium"
              >
                <div className="w-8 h-8 bg-brand-orange/20 rounded-lg flex items-center justify-center text-brand-orange font-bold">
                  {user.email?.[0]?.toUpperCase() || 'U'}
                </div>
                <span className="hidden sm:inline truncate max-w-[150px]">{user.email?.split('.')[0] || user.email}</span>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 z-50">
                  <div className="p-3">
                    <p className="text-sm font-medium text-gray-900">{user.email?.split('.')[0] || user.email}</p>
                    <p className="text-xs text-gray-500 mt-1">{user.email}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
