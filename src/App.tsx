/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { auth, onAuthStateChanged, signOut } from './lib/firebase';
import { LoginScreen } from './components/LoginScreen';
import { Sidebar, Screen } from './components/Sidebar'; // Sidebar.tsx expected to handle admin_billing visibility
import { Header } from './components/Header';
import { KPIRibbon } from './components/KPIRibbon';
import { FilterBar } from './components/FilterBar';
import { OrderTable } from './components/OrderTable';
import { OrderDrawer } from './components/OrderDrawer';
import { Pagination } from './components/Pagination';
import { ToastContainer, ToastMessage } from './components/Toast';
import { PaymentsScreen } from './components/PaymentsScreen';
import { ClientsScreen } from './components/ClientsScreen';
import { ReportsScreen } from './components/ReportsScreen';
import { AllOrdersScreen } from './components/AllOrdersScreen';
import { ItemsScreen } from './components/ItemsScreen';
import { Dashboard } from './components/Dashboard';
import { AdminSubscriptionScreen } from './components/AdminSubscriptionScreen';
import { Order, OrderStatus, Client, Payment, User } from './types';
import { AnimatePresence } from 'motion/react';
import { api } from './services/api';
import { generateOrderPDF } from './lib/pdfService';
import { startOfDay, endOfDay, subDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval, parseISO } from 'date-fns';
import { CreditCard, LogOut, MessageSquare } from 'lucide-react';

export type TimeFilter = 'All' | 'Today' | 'Yesterday' | 'This Week' | 'Last Week' | 'This Month' | 'Last Month';
const ADMIN_EMAIL = 'tushar.handysolver@gmail.com';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentScreen, setCurrentScreen] = useState<Screen>('dashboard');
  const [orders, setOrders] = useState<Order[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [statuses, setStatuses] = useState<OrderStatus[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [orderPage, setOrderPage] = useState(1);
  const [orderPages, setOrderPages] = useState(1);
  const [orderTotal, setOrderTotal] = useState(0);
  const [emeraldPage, setEmeraldPage] = useState(1);
  const [emeraldPages, setEmeraldPages] = useState(1);
  const [emeraldTotal, setEmeraldTotal] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<number[]>([]);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('All');
  const [dateRange, setDateRange] = useState<{ from: string; to: string }>({ from: '', to: '' });
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [drawerMode, setDrawerMode] = useState<'edit' | 'create'>('edit');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [shopStats, setShopStats] = useState({ totalBilled: 0, totalAdvance: 0, totalBalance: 0 });
  const [kpiFilter, setKpiFilter] = useState<'all' | 'pending' | 'advance'>('all');
  const [statusCounts, setStatusCounts] = useState<any[]>([]);
  const [appUsers, setAppUsers] = useState<User[]>([]);
  const [teamMemberFilter, setTeamMemberFilter] = useState<number>(0);
  const [isSubActive, setIsSubActive] = useState(true);
  const [checkingSub, setCheckingSub] = useState(true);
  const [subData, setSubData] = useState<any>(null);

  const isAdmin = useMemo(() => user?.email === ADMIN_EMAIL, [user]);

  const checkSubscription = useCallback(async () => {
    try {
      const res = await api.getSubscriptionStatus();
      setSubData(res);
      setIsSubActive(res.is_actually_active);
    } catch (e) {
      console.error("Subscription check failed:", e);
      if (isAdmin) setIsSubActive(true);
    } finally {
      setCheckingSub(false);
    }
  }, [isAdmin]);

  // FIX: Define fetchShopStats before it is used to avoid ReferenceError
  const fetchShopStats = useCallback(async (shop_no: number) => {
    try {
      const stats = await api.getShopStats(shop_no);
      setShopStats(stats);
    } catch (error) {
      console.error('Error fetching shop stats:', error);
      setShopStats({ totalBilled: 0, totalAdvance: 0, totalBalance: 0 });
    }
  }, []);

  const fetchOrdersPage = useCallback(async (shop_no: number | undefined, page = 1, search = '', statusFilters: number[] = []) => {
    try {
      const res = await api.getOrders(shop_no, page, search, statusFilters);
      const pageOrders = res.data || res;
      setOrders(pageOrders);
      if (res.statusCounts) setStatusCounts(res.statusCounts);
      if (shop_no === 2) {
        setEmeraldPage(page);
        setEmeraldPages(res.pages || 1);
        setEmeraldTotal(res.total || (pageOrders.length || 0));
      } else {
        setOrderPage(page);
        setOrderPages(res.pages || 1);
        setOrderTotal(res.total || (pageOrders.length || 0));
      }
      fetchShopStats(shop_no || 1);
    } catch (error) {
      console.error('Error fetching orders page:', error);
    }
  }, [fetchShopStats]);

  // Firebase authentication
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        api.getOrders(),
        api.getClients('', 1, true),
        api.getStatuses(),
        api.getPayments(),
        api.getUsers()
      ]);

      const getValue = (index: number, name: string) => {
        const res = results[index];
        if (res.status === 'fulfilled') {
          return res.value;
        } else {
          console.error(`❌ Error fetching ${name}:`, res.reason);
          // Hum toast show kar sakte hain debug ke liye
          if (typeof showToast === 'function') showToast(`Failed to fetch ${name}`);
          return { data: [], total: 0 };
        }
      };

      const o = getValue(0, 'Orders');
      const c = getValue(1, 'Clients');
      const s = getValue(2, 'Statuses');
      const p = getValue(3, 'Payments');
      const u = getValue(4, 'Users');

      setOrders(Array.isArray(o.data) ? o.data : (Array.isArray(o) ? o : []));
      setClients(Array.isArray(c.data) ? c.data : (Array.isArray(c) ? c : []));
      setStatuses(Array.isArray(s) ? s : []);
      setPayments(Array.isArray(p.data) ? p.data : (Array.isArray(p) ? p : []));
      setAppUsers(Array.isArray(u) ? u : []);
      setOrderPage(o.page || 1);
      setOrderPages(o.pages || 1);
      setOrderTotal(o.total || (o.data ? o.data.length : o.length || 0));
      
      if (o.statusCounts) setStatusCounts(o.statusCounts);
      if (o.stats) setShopStats(o.stats);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  }, []);


  const syncCurrentUser = useCallback(async () => {
    if (!user) return;
    const authUser = user as any;
    
    // Prioritize name from user_metadata (set during signup) or displayName (from social providers)
    // DO NOT derive name from email split logic.
    const fullName = authUser.user_metadata?.full_name || authUser.displayName;
    
    if (!fullName) return; // Don't sync if no manual name is available

    try {
      await api.syncUser({
        username: authUser.email || authUser.uid || 'anonymous',
        full_name: fullName
      });
    } catch (error) {
      console.error('Error syncing user:', error);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      syncCurrentUser();
      fetchData();
      checkSubscription();
    }
  }, [fetchData, user, syncCurrentUser, checkSubscription]);

  // Fetch when screen/page changes (preserves current search)
  useEffect(() => {
    if (!user) return;
    if (currentScreen === 'orders') {
      fetchOrdersPage(1, orderPage, searchQuery, statusFilter);
    } else if (currentScreen === 'shop_emerald') {
      fetchOrdersPage(2, emeraldPage, searchQuery, statusFilter);
    }
  }, [currentScreen, user, fetchOrdersPage, orderPage, emeraldPage]);

  // When search or status filter changes, always reset to page 1 and refetch
  useEffect(() => {
    if (!user) return;
    setOrderPage(1);
    setEmeraldPage(1);
    if (currentScreen === 'orders') {
      fetchOrdersPage(1, 1, searchQuery, statusFilter);
    } else if (currentScreen === 'shop_emerald') {
      fetchOrdersPage(2, 1, searchQuery, statusFilter);
    }
  }, [searchQuery, statusFilter]);

  const computedStatusCounts = useMemo(() => {
    return statuses.map(status => ({
      id: status.id,
      name: status.name,
      color: status.color,
      count: orders.filter(o => Number((o as any).overall_order_status || o.status_id) === status.id).length
    }));
  }, [statuses, orders]);

  const enrichedOrders = useMemo(() => {
    if (!Array.isArray(orders)) return [];
    return (orders as Order[]).map((order: any) => {
      // Favor joined data, fallback to denormalized fields, then search in global state
      const clientObj = order.client_data || order.client || {
        full_name: order.client_full_name || order.client_name || 'N/A',
        phone: order.client_phone || '',
        email: order.client_email || order.email || '',
        organisation: order.client_organisation || ''
      };
      
      if (typeof clientObj === 'number') {
        return { ...order, client: clients.find(c => c.id === clientObj), status: statuses.find(s => s.id === (order.status_id || order.overall_order_status)) };
      }

      const statusObj = order.status_data || order.status || statuses.find(s => s.id === (order.status_id || order.overall_order_status));

      return {
        ...order,
        client: clientObj,
        status: statusObj
      };
    });
  }, [orders, clients, statuses]);
 
  const enrichedPayments = useMemo(() => {
    if (!Array.isArray(payments)) return [];
    return (payments as any[]).map((payment: any) => ({
      ...payment,
      order_details: orders.find(o => o.id === payment.order_id) || payment.order_details,
      client: clients.find(c => c.id === payment.client_id) || 
              payment.client || 
              payment.order_details?.client_data
    }));
  }, [payments, orders, clients]);

  const filteredOrders = useMemo(() => {
    return enrichedOrders.filter((order) => {
      // Search and Status are now handled by the server (api.getOrders).
      // We remove the local matchesSearch and matchesStatus check so we don't 
      // accidentally filter out records returned by the server.

      let matchesShop = true;
      if (currentScreen === 'orders') {
        // Agar shop_no missing hai toh usey Shop 1 hi maanein
        const sNo = order.shop_no ? Number(order.shop_no) : 1;
        matchesShop = sNo === 1;
      } else if (currentScreen === 'shop_emerald') {
        matchesShop = Number(order.shop_no) === 2;
      } else if (currentScreen === 'all_orders') {
        matchesShop = true;
      }

      let matchesTime = true;
      const orderDate = order.order_date ? parseISO(order.order_date) : new Date(0);
      const now = new Date();

      if (timeFilter !== 'All') {
        let interval = { start: new Date(0), end: new Date() };
        switch (timeFilter) {
          case 'Today':
            interval = { start: startOfDay(now), end: endOfDay(now) };
            break;
          case 'Yesterday':
            const yesterday = subDays(now, 1);
            interval = { start: startOfDay(yesterday), end: endOfDay(yesterday) };
            break;
          case 'This Week':
            interval = { start: startOfWeek(now), end: endOfWeek(now) };
            break;
          case 'Last Week':
            const lastWeek = subDays(now, 7);
            interval = { start: startOfWeek(lastWeek), end: endOfWeek(lastWeek) };
            break;
          case 'This Month':
            interval = { start: startOfMonth(now), end: endOfMonth(now) };
            break;
          case 'Last Month':
            const lastMonth = subDays(now, 30);
            interval = { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) };
            break;
        }
        matchesTime = isWithinInterval(orderDate, interval);
      }

      let matchesDateRange = true;
      if (dateRange.from && dateRange.to) {
        matchesDateRange = isWithinInterval(orderDate, {
          start: startOfDay(parseISO(dateRange.from)),
          end: endOfDay(parseISO(dateRange.to))
        });
      }

      let matchesKPI = true;
      if (kpiFilter === 'pending') matchesKPI = Number(order.balance || 0) > 0;
      else if (kpiFilter === 'advance') matchesKPI = Number(order.advance || 0) > 0;

      const matchesTeamMember = teamMemberFilter === 0 || Number((order as any).assigned_to) === teamMemberFilter;

      return matchesTime && matchesDateRange && matchesShop && matchesKPI && matchesTeamMember;
    });
  }, [enrichedOrders, searchQuery, statusFilter, timeFilter, dateRange, currentScreen, kpiFilter, teamMemberFilter]);

  const handleEditOrder = (order: Order) => {
    setDrawerMode('edit');
    setSelectedOrder(order);
    setIsDrawerOpen(true);
  };

  const handleCreateOrder = () => {
    setDrawerMode('create');
    setSelectedOrder(null);
    setIsDrawerOpen(true);
  };

  const handleDeleteOrder = async (id: number) => {
    if (!confirm(`Are you sure you want to delete Order #${id}? This will permanently remove all associated services and payment records.`)) return;
    try {
      await api.deleteOrder(id);
      showToast(`Order #${id} deleted successfully.`);
      fetchData();
    } catch (error) {
      console.error("Error deleting order:", error);
      showToast("Failed to delete order. Please try again.");
    }
  };

  const handleUpdateOrder = async (updatedOrder: Order) => {
    try {
      // Sync client data before saving
      const clientData = clients.find(c => c.id === updatedOrder.client_id);
      if (clientData) {
        updatedOrder.client_full_name = clientData.full_name || '';
        updatedOrder.client_phone = clientData.phone || '';
        updatedOrder.email = clientData.email || '';
      }

      // Calculate balance: amount - advance
      updatedOrder.balance = Math.max(0, (updatedOrder.amount || 0) - (updatedOrder.advance || 0));

      await api.updateOrder(updatedOrder.id, updatedOrder);
      fetchData();
    } catch (error) {
      console.error("Error updating order:", error);
    }
  };

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false);
    setTimeout(() => setSelectedOrder(null), 300); // Wait for animation
  };

  const showToast = (message: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message }]);
  };

  const handleDismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setOrders([]);
      setClients([]);
      setStatuses([]);
      setPayments([]);
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  const handleDownloadPDF = async (order: Order) => {
    try {
      const orderServices = await api.getOrderServices(order.id);
      generateOrderPDF(order, orderServices);
      showToast(`Invoice generated for ${order.id}`);
    } catch (error) {
      console.error('Error generating invoice PDF:', error);
      showToast('Failed to generate invoice PDF.');
    }
  };

  const renderScreen = () => {
    switch (currentScreen) {
      case 'dashboard':
        return <Dashboard />;
      case 'orders':
      case 'shop_emerald':
        const shop_no = currentScreen === 'orders' ? 1 : 2;
        return (
          <>
            <KPIRibbon stats={shopStats} activeFilter={kpiFilter} onFilterChange={setKpiFilter} />
            <div className="bg-white rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 flex flex-col flex-1 min-h-0 overflow-hidden">
              <FilterBar
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                timeFilter={timeFilter}
                setTimeFilter={setTimeFilter}
                dateRange={dateRange}
                setDateRange={setDateRange}
                statuses={statuses}
                statusCounts={computedStatusCounts}
                orders={enrichedOrders.filter(o => o.shop_no === shop_no)}
                users={appUsers}
                teamMemberFilter={teamMemberFilter}
                setTeamMemberFilter={setTeamMemberFilter}
              />
              <div className="flex-1 overflow-auto">
                <OrderTable 
                  orders={filteredOrders} 
                  clients={clients}
                  statuses={statuses}
                  onEdit={handleEditOrder} 
                  onCreate={handleCreateOrder}
                  onDownload={handleDownloadPDF}
                  onDelete={handleDeleteOrder}
                  onSuccess={(msg) => {
                    showToast(msg);
                    fetchData();
                  }}
                  onRefreshClients={fetchData}
                  shop_no={shop_no}
                />
                <div className="px-4 pb-4 sm:px-6">
                  <Pagination
                    currentPage={shop_no === 2 ? emeraldPage : orderPage}
                    totalPages={shop_no === 2 ? emeraldPages : orderPages}
                    totalRecords={shop_no === 2 ? emeraldTotal : orderTotal}
                    recordsPerPage={15}
                    onPageChange={(page) => fetchOrdersPage(shop_no, page, searchQuery, statusFilter)}
                  />
                </div>
              </div>
            </div>
          </>
        );
      case 'payments':
        return (
          <PaymentsScreen 
            orders={enrichedOrders} 
            payments={enrichedPayments}
            clients={clients}
            onSuccess={(msg) => {
              showToast(msg);
              fetchData();
            }}
          />
        );
      case 'clients':
        return <ClientsScreen />;
      case 'all_orders':
        return <AllOrdersScreen onDownload={handleDownloadPDF} />;
      case 'reports':
        return <ReportsScreen />;
      case 'items':
        return <ItemsScreen />;
      case 'admin_billing' as any:
        return <AdminSubscriptionScreen user={user} />;
      default:
        return null;
    }
  };

  const getPageTitle = () => {
    switch (currentScreen) {
      case 'dashboard': return 'Dashboard';
      case 'orders': return 'Orders';
      case 'all_orders': return 'All Orders';
      case 'payments': return 'Payments Received';
      case 'clients': return 'Client Directory';
      case 'reports': return 'Executive Summary';
      case 'items': return 'Items & Services';
      case 'shop_emerald': return 'Shop Emerald Plaza';
      case 'admin_billing' as any: return 'Payment Verification (Admin Only)';
      default: return 'Dashboard';
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLoginSuccess={() => setLoading(false)} />;
  }

  // Trap: If subscription is invalid and NOT the admin, show block screen
  if (!checkingSub && !isSubActive && !isAdmin && user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md bg-white rounded-[40px] shadow-2xl p-10 text-center space-y-8 border border-red-100 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-red-500" />
          <div className="flex justify-center">
            <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center animate-pulse">
              <CreditCard className="w-12 h-12 text-red-500" />
            </div>
          </div>
          <div className="space-y-4">
            <h2 className="text-3xl font-black text-gray-900 tracking-tight">Annual Subscription Overdue</h2>
            <p className="text-gray-500 leading-relaxed">
              Your access to ADW management tools has been suspended. Please settle your annual dues to reactivate your account.
            </p>
          </div>

          {subData && (
            <div className="bg-slate-50 rounded-2xl p-4 text-left border border-slate-100">
              <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-2">Subscription History</p>
              <div className="flex justify-between items-center text-xs font-bold text-slate-600">
                <span>Last Active Until:</span>
                <span className="text-red-500">
                  {subData.due_date ? format(new Date(subData.due_date), 'dd MMM yyyy') : 'N/A'}
                </span>
              </div>
              <div className="h-px bg-slate-200 my-2" />
              <p className="text-[10px] text-slate-400 italic">Please contact your administrator to renew access.</p>
            </div>
          )}

          <div className="space-y-3">
            <a
              href="mailto:tushar.handysolver@gmail.com"
              className="flex items-center justify-center gap-2 w-full py-4 bg-brand-orange text-white rounded-2xl font-bold hover:bg-brand-orange-hover transition-all shadow-lg shadow-brand-orange/20"
            >
              <MessageSquare className="w-5 h-5" /> Contact Support
            </a>
            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 w-full py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all"
            >
              <LogOut className="w-5 h-5" /> Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50/50 overflow-hidden font-sans text-gray-900 selection:bg-brand-orange-light selection:text-brand-orange-hover" style={{ scrollbarGutter: 'stable' }}>
      <Sidebar
        currentScreen={currentScreen}
        setCurrentScreen={setCurrentScreen}
        onLogout={handleLogout}
        isAdmin={isAdmin}
        className="flex-none h-full"
        email={user?.email}
        name={user?.displayName}
      />
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden relative">
        <Header title={getPageTitle()} user={user} />
        <main className="relative flex-1 overflow-y-auto p-4 sm:p-8 space-y-8 pb-28 md:pb-8">
          {renderScreen()}
        </main>
      </div>
      <AnimatePresence>
        {isDrawerOpen && (
          <OrderDrawer 
            order={selectedOrder || undefined} 
            mode={drawerMode}
            shop_no={currentScreen === 'shop_emerald' ? 2 : 1}
            onClose={handleCloseDrawer} 
            onUpdate={(msg) => {
              showToast(msg);
              fetchData();
            }}
            onUpdateOrder={handleUpdateOrder}
          />
        )}
      </AnimatePresence>
      <ToastContainer toasts={toasts} onDismiss={handleDismissToast} />
    </div>
  );
}
