import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { format } from 'date-fns';
import { FestiveSurface, FestiveBadge, FestiveGarland } from '@handysolver/festive';

interface HeaderProps {
  title?: string;
  user?: any;
}

export function Header({ title = "Orders", user }: HeaderProps) {
  const [showUserMenu, setShowUserMenu] = useState(false);
  return (
    <header className="h-20 bg-white border-b border-gray-100 flex items-center justify-between px-8 shrink-0 sticky top-0 z-10 shadow-[0_4px_24px_rgba(0,0,0,0.02)]" style={{ isolation: 'isolate' }}>
      <FestiveSurface />
      <div className="flex items-center gap-6">
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">{title}</h1>
      </div>
      
      <div className="flex items-center gap-6">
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
      <FestiveBadge />
      <FestiveGarland />
    </header>
  );
}
