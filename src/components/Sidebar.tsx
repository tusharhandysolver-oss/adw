import React, { useState } from 'react';
import { LayoutDashboard, LayoutList, ShoppingCart, Receipt, Users, Package, PieChart, LogOut, ChevronRight, ChevronLeft, ShieldCheck, Gift, ExternalLink } from 'lucide-react';
import { cn } from '../lib/utils';

const REFERRAL_URL = 'https://referral-umber.vercel.app/';

function referralUrl(email?: string, name?: string) {
  if (!email) return REFERRAL_URL;
  const referrerName = (typeof name === 'string' && name.trim()) || email.split('@')[0];
  return `${REFERRAL_URL}?${new URLSearchParams({ referrerEmail: email, referrerName })}`;
}

const SPARKLES = [
  { x: -11, y: -11, size: 7, delay: 0 },
  { x: 12, y: -9, size: 5, delay: 90 },
  { x: 10, y: 11, size: 6, delay: 170 },
];

export type Screen = 'dashboard' | 'orders' | 'payments' | 'clients' | 'items' | 'reports' | 'shop_emerald' | 'all_orders' | 'admin_billing';

interface SidebarProps {
  currentScreen: Screen;
  setCurrentScreen: (screen: Screen) => void;
  onLogout?: () => void;
  isAdmin?: boolean;
  className?: string;
  email?: string;
  name?: string;
}

export function Sidebar({ currentScreen, setCurrentScreen, onLogout, isAdmin, className, email, name }: SidebarProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const navItems: { id: Screen; label: string; icon: React.ElementType }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'all_orders', label: 'All Orders', icon: LayoutList },
    { id: 'payments', label: 'Payments', icon: Receipt },
    { id: 'clients', label: 'Clients', icon: Users },
    { id: 'items', label: 'Items', icon: Package },
    // { id: 'reports', label: 'Reports', icon: PieChart },
    { id: 'shop_emerald', label: 'Shop Emerald', icon: ShoppingCart },
    ...(isAdmin ? [{ id: 'admin_billing' as Screen, label: 'Admin Subscription', icon: ShieldCheck }] : [])
  ];

  return (
    <>
      <aside 
        className={cn(
          "hidden md:flex bg-white border-r border-gray-100 flex-col transition-all duration-300 z-20 relative shadow-[4px_0_24px_rgba(0,0,0,0.02)] shrink-0",
          isExpanded ? "w-64" : "w-20",
          className
        )}
      >
        <div className="h-20 flex items-center justify-between px-6 border-b border-gray-100 shrink-0">
          {isExpanded ? (
            <div className="flex items-center gap-3 text-brand-orange font-bold text-xl tracking-tight">
              <div className="w-8 h-8 bg-brand-orange rounded-lg flex items-center justify-center text-white">
                A
              </div>
              ADW
            </div>
          ) : (
            <div className="w-8 h-8 bg-brand-orange rounded-lg flex items-center justify-center text-white font-bold mx-auto">
              A
            </div>
          )}
          <button 
            onClick={() => setIsExpanded(!isExpanded)}
            className={cn(
              "p-1.5 text-gray-400 hover:text-brand-orange hover:bg-brand-orange-light rounded-lg transition-colors absolute -right-3 top-7 bg-white border border-gray-100 shadow-sm",
              !isExpanded && "hidden"
            )}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          {!isExpanded && (
            <button 
              onClick={() => setIsExpanded(true)}
              className="absolute -right-3 top-7 p-1.5 text-gray-400 hover:text-brand-orange hover:bg-brand-orange-light rounded-lg transition-colors bg-white border border-gray-100 shadow-sm"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex-1 py-6 flex flex-col gap-2 px-4 overflow-y-auto overflow-x-hidden">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentScreen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentScreen(item.id)}
                className={cn(
                  "flex items-center gap-3 px-3 py-3 rounded-xl transition-all group relative",
                  isActive 
                    ? "bg-brand-orange-light text-brand-orange" 
                    : "text-slate-500 hover:bg-gray-50 hover:text-brand-orange"
                )}
                title={!isExpanded ? item.label : undefined}
              >
                <Icon className={cn("w-5 h-5 shrink-0 transition-colors", isActive ? "text-brand-orange" : "text-brand-orange/70 group-hover:text-brand-orange")} />
                {isExpanded && (
                  <span className={cn("font-medium text-sm", isActive ? "text-brand-orange" : "text-slate-600 group-hover:text-brand-orange")}>
                    {item.label}
                  </span>
                )}
                {!isExpanded && (
                  <div className="absolute left-full ml-4 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50">
                    {item.label}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-4 border-t border-gray-100 flex flex-col gap-2">
          {/* Refer & earn button */}
          <a
            href={referralUrl(email, name)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Refer and earn"
            title={!isExpanded ? 'Refer & earn' : undefined}
            className={cn(
              "refer-button group relative isolate flex h-11 items-center overflow-hidden rounded-xl bg-gradient-to-r from-brand-orange to-brand-orange-hover text-[13px] font-semibold text-white shadow-md transition hover:brightness-105 hover:shadow-lg",
              isExpanded ? "gap-2.5 px-3" : "justify-center"
            )}
          >
            <span className="relative grid w-5 h-5 shrink-0 place-items-center">
              <span aria-hidden="true" className="pointer-events-none absolute inset-0">
                {SPARKLES.map((s, i) => (
                  <span
                    key={i}
                    className="refer-sparkle"
                    style={{ '--sparkle-x': `${s.x}px`, '--sparkle-y': `${s.y}px`, '--sparkle-size': `${s.size}px`, '--sparkle-delay': `${s.delay}ms` } as React.CSSProperties}
                  />
                ))}
              </span>
              <Gift className="refer-gift w-5 h-5" />
            </span>
            {isExpanded && (
              <>
                <span className="truncate">Refer &amp; earn</span>
                <ExternalLink className="ml-auto w-3.5 h-3.5 opacity-70 transition duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
              </>
            )}
            {!isExpanded && (
              <div className="absolute left-full ml-4 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50">
                Refer &amp; earn
              </div>
            )}
          </a>

          {isExpanded && (
            <div className="text-center px-2">
              <p className="text-[10px] text-gray-400 leading-relaxed">
                Made with <span className="text-brand-orange">♥</span> by{' '}
                <span className="font-semibold text-gray-500">Handysolver</span> © 2026
              </p>
            </div>
          )}
          <button
            onClick={onLogout}
            className="flex items-center gap-3 px-3 py-3 w-full rounded-xl text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors group relative"
          >
            <LogOut className="w-5 h-5 shrink-0 text-slate-400 group-hover:text-red-500" />
            {isExpanded && <span className="font-medium text-sm">Logout</span>}
            {!isExpanded && (
              <div className="absolute left-full ml-4 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50">
                Logout
              </div>
            )}
          </button>
        </div>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-50 bg-white border-t border-gray-200 shadow-[0_-10px_24px_rgba(0,0,0,0.08)] md:hidden">
        <div className="flex items-center justify-between overflow-x-auto px-2 py-2 gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentScreen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentScreen(item.id)}
                className={cn(
                  "flex min-w-[72px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 transition-colors",
                  isActive ? 'bg-brand-orange/10 text-brand-orange' : 'text-slate-500 hover:bg-gray-100'
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold text-center leading-4">{item.label}</span>
              </button>
            );
          })}
          <button
            onClick={onLogout}
            className="flex min-w-[72px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-red-600 hover:bg-gray-100"
          >
            <LogOut className="w-5 h-5" />
            <span className="text-[10px] font-semibold leading-4">Logout</span>
          </button>
        </div>
      </nav>
    </>
  );
}
