/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Sidebar, Screen } from './components/Sidebar';
import { Header } from './components/Header';
import { KPIRibbon } from './components/KPIRibbon';
import { FilterBar } from './components/FilterBar';
import { OrderTable } from './components/OrderTable';
import { OrderDrawer } from './components/OrderDrawer';
import { ToastContainer, ToastMessage } from './components/Toast';
import { PaymentsScreen } from './components/PaymentsScreen';
import { ClientsScreen } from './components/ClientsScreen';
import { ReportsScreen } from './components/ReportsScreen';
import { ItemsScreen } from './components/ItemsScreen';
import { Dashboard } from './components/Dashboard';
import { Order, OrderStatus, Client, Payment } from './types';
import { AnimatePresence } from 'motion/react';
import { api } from './services/api';
import { generateOrderPDF } from './lib/pdfService';
import { startOfDay, endOfDay, subDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval, parseISO } from 'date-fns';

export type TimeFilter = 'All' | 'Today' | 'Yesterday' | 'This Week' | 'Last Week' | 'This Month' | 'Last Month';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('dashboard');
  const [orders, setOrders] = useState<Order[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [statuses, setStatuses] = useState<OrderStatus[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<number[]>([]);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('All');
  const [dateRange, setDateRange] = useState<{ from: string; to: string }>({ from: '', to: '' });
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const fetchData = useCallback(async () => {
    try {
      const [o, c, s, p] = await Promise.all([
        api.getOrders(),
        api.getClients(),
        api.getStatuses(),
        api.getPayments()
      ]);
      setOrders(o);
      setClients(c);
      setStatuses(s);
      setPayments(p);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const enrichedOrders = useMemo(() => {
    return orders.map(order => ({
      ...order,
      client: clients.find(c => c.id === order.client_id),
      status: statuses.find(s => s.id === order.status_id)
    }));
  }, [orders, clients, statuses]);

  const enrichedPayments = useMemo(() => {
    return payments.map(payment => ({
      ...payment,
      order_details: orders.find(o => o.id === payment.order),
      client: clients.find(c => c.id === payment.client_id)
    }));
  }, [payments, orders, clients]);

  const filteredOrders = useMemo(() => {
    return enrichedOrders.filter((order) => {
      const client = order.client;
      const matchesSearch =
        order.id.toString().toLowerCase().includes(searchQuery.toLowerCase()) ||
        client?.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client?.organisation?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client?.phone.includes(searchQuery);
      
      const matchesStatus = statusFilter.length === 0 || statusFilter.includes(order.status_id);

      let matchesShop = true;
      if (currentScreen === 'orders') {
        matchesShop = order.shop_no === 1;
      } else if (currentScreen === 'shop_emerald') {
        matchesShop = order.shop_no === 2;
      }

      let matchesTime = true;
      const orderDate = parseISO(order.order_date);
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

      return matchesSearch && matchesStatus && matchesTime && matchesDateRange && matchesShop;
    });
  }, [enrichedOrders, searchQuery, statusFilter, timeFilter, dateRange, currentScreen]);

  const handleEditOrder = (order: Order) => {
    setSelectedOrder(order);
    setIsDrawerOpen(true);
  };

  const handleUpdateOrder = async (updatedOrder: Order) => {
    try {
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

  const handleDownloadPDF = (order: Order) => {
    generateOrderPDF(order);
    showToast(`Invoice generated for ${order.id}`);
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
            <KPIRibbon orders={enrichedOrders.filter(o => o.shop_no === shop_no)} />
            <div className="bg-white rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 flex flex-col h-[calc(100vh-16rem)] overflow-hidden">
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
              />
              <div className="flex-1 overflow-auto">
                <OrderTable 
                  orders={filteredOrders} 
                  clients={clients}
                  statuses={statuses}
                  onEdit={handleEditOrder} 
                  onDownload={handleDownloadPDF}
                  onSuccess={(msg) => {
                    showToast(msg);
                    fetchData();
                  }}
                  onRefreshClients={fetchData}
                  shop_no={shop_no}
                />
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
        return <ClientsScreen onRefresh={fetchData} />;
      case 'reports':
        return <ReportsScreen orders={enrichedOrders} />;
      case 'items':
        return <ItemsScreen />;
      default:
        return null;
    }
  };

  const getPageTitle = () => {
    switch (currentScreen) {
      case 'dashboard': return 'Dashboard';
      case 'orders': return 'Orders';
      case 'payments': return 'Payments Received';
      case 'clients': return 'Client Directory';
      case 'reports': return 'Executive Summary';
      case 'items': return 'Items & Services';
      case 'shop_emerald': return 'Shop Emerald Plaza';
      default: return 'Dashboard';
    }
  };

  return (
    <div className="flex h-screen bg-gray-50/50 overflow-hidden font-sans text-gray-900 selection:bg-brand-orange-light selection:text-brand-orange-hover">
      <Sidebar currentScreen={currentScreen} setCurrentScreen={setCurrentScreen} />
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <Header title={getPageTitle()} />
        <main className="flex-1 overflow-y-auto p-8 space-y-8">
          {renderScreen()}
        </main>
      </div>
      <AnimatePresence>
        {isDrawerOpen && selectedOrder && (
          <OrderDrawer 
            order={selectedOrder} 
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
