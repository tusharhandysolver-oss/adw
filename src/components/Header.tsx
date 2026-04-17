import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { format } from 'date-fns';

interface HeaderProps {
  title?: string;
  user?: any;
}

export function Header({ title = "Orders", user }: HeaderProps) {
  const [showUserMenu, setShowUserMenu] = useState(false);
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
