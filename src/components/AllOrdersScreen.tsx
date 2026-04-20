import React, { useEffect, useMemo, useState } from 'react';
import { format, isWithinInterval, parseISO, parse, startOfDay, endOfDay, isValid } from 'date-fns';
import { api } from '../services/api';
import { Order, User } from '../types';
import { Pagination } from './Pagination';
import {
  FileText,
  Package,
  Pencil,
  Layers,
  Printer,
  Truck,
  DollarSign,
  Clock,
  Users
} from 'lucide-react';

interface AllOrdersScreenProps {
  onDownload: (order: Order) => void;
}

const statusMap: Record<number, { label: string; color: string; badge: string }> = {
  1: { label: 'New Order', color: 'text-sky-700 bg-sky-50', badge: 'bg-sky-100 text-sky-700' },
  2: { label: 'On Time', color: 'text-emerald-700 bg-emerald-50', badge: 'bg-emerald-100 text-emerald-700' },
  3: { label: 'Exceeded Deadline', color: 'text-orange-700 bg-orange-50', badge: 'bg-orange-100 text-orange-700' },
  4: { label: 'Overdue', color: 'text-rose-700 bg-rose-50', badge: 'bg-rose-100 text-rose-700' },
  5: { label: 'Before Time', color: 'text-slate-700 bg-slate-50', badge: 'bg-slate-100 text-slate-700' },
  6: { label: 'Due Soon', color: 'text-amber-700 bg-amber-50', badge: 'bg-amber-100 text-amber-700' },
  7: { label: 'Cancel', color: 'text-rose-700 bg-rose-50', badge: 'bg-rose-100 text-rose-700' }
};

const stageMap: Record<number, { label: string; icon: React.ElementType }> = {
  1: { label: 'To be picked', icon: Package },
  2: { label: 'Design Phase', icon: Pencil },
  3: { label: 'Acquiring Material', icon: Layers },
  5: { label: 'Printing', icon: Printer },
  6: { label: 'Delivery', icon: Truck },
  7: { label: 'Payment / Billing', icon: DollarSign }
};

export function AllOrdersScreen({ onDownload }: AllOrdersScreenProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [dueFilter, setDueFilter] = useState<'All' | 'Today'>('All');
  const [statusFilter, setStatusFilter] = useState<number[]>([]);

  const parseOrderDate = (value?: string): Date | null => {
    if (!value) return null;
    const isoDate = parseISO(value);
    if (isValid(isoDate)) return isoDate;

    const dmy = parse(value, 'dd-MM-yyyy', new Date());
    if (isValid(dmy)) return dmy;

    const dmySlash = parse(value, 'dd/MM/yyyy', new Date());
    if (isValid(dmySlash)) return dmySlash;

    const fallback = new Date(value);
    return isValid(fallback) ? fallback : null;
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [ordersResponse, usersResponse] = await Promise.all([
          api.getAllOrders(1, true),
          api.getUsers()
        ]);

        const normalized = (ordersResponse.data || ordersResponse).map((order: any) => ({
          ...order,
          client_id: order.client_id ?? order.client,
          client: order.client_data || {
            id: order.client_id ?? order.client,
            full_name: order.client_full_name || order.client_name || 'N/A',
            organisation: order.client_organisation || '',
            phone: order.client_phone || '',
            email: order.client_email || ''
          },
          status_id: order.status_id ?? order.overall_order_status,
          status: order.status_data,
          assigned_to: order.assigned_to,
          items: order.items ?? [],
        }));

        setOrders(normalized);
        setTotal(ordersResponse.total || normalized.length);
        setUsers(usersResponse);
        setPage(1);
      } catch (error) {
        console.error('Error loading all orders:', error);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filteredByDue = useMemo(() => {
    const now = new Date();
    return orders.filter((order) => {
      const dueDate = parseOrderDate(order.due_date);
      if (!dueDate) {
        return dueFilter === 'All';
      }
      if (dueFilter === 'Today') {
        return isWithinInterval(dueDate, { start: startOfDay(now), end: endOfDay(now) });
      }
      return true;
    });
  }, [orders, dueFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    filteredByDue.forEach((order) => {
      const id = order.status_id || 0;
      counts[id] = (counts[id] || 0) + 1;
    });
    return counts;
  }, [filteredByDue]);

  const filteredOrders = useMemo(() => {
    return filteredByDue.filter((order) => {
      if (statusFilter.length === 0) return true;
      return statusFilter.includes(order.status_id);
    });
  }, [filteredByDue, statusFilter]);

  const pageSize = 15;
  const pages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const currentPageOrders = filteredOrders.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    if (page > pages) {
      setPage(1);
    }
  }, [pages, page]);

  const handleStatusToggle = (statusId: number) => {
    setPage(1);
    setStatusFilter((prev) =>
      prev.includes(statusId) ? prev.filter((id) => id !== statusId) : [...prev, statusId]
    );
  };

  const handleDueToggle = (filter: 'All' | 'Today') => {
    setPage(1);
    setDueFilter(filter);
  };

  const getAssignedName = (order: Order) => {
    const user = users.find((u) => u.id === order.assigned_to);
    return user?.full_name || 'Unassigned';
  };

  const highlightTotal = filteredOrders.length;

  return (
    <div className="flex flex-col min-h-full space-y-6">
      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-brand-orange">All Orders</p>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900">Order pipeline by due date and status</h1>
            <p className="mt-2 text-sm text-slate-500 max-w-2xl">Filter order rows by due date, status and stage. Download an invoice PDF for any order row.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
            <div className="rounded-3xl bg-slate-50 px-5 py-4 text-sm font-semibold text-slate-900">
              Due orders: <span className="text-brand-orange">{filteredByDue.length}</span>
            </div>
            <div className="rounded-3xl bg-slate-50 px-5 py-4 text-sm font-semibold text-slate-900">
              Active results: <span className="text-brand-orange">{highlightTotal}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            {(['Today', 'All'] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => handleDueToggle(filter)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${dueFilter === filter ? 'bg-brand-orange text-white shadow' : 'border border-slate-200 bg-white text-slate-700 hover:border-brand-orange hover:text-brand-orange'}`}
              >
                {filter}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 overflow-x-auto py-1">
            {Object.entries(statusMap).map(([statusId, statusDef]) => {
              const count = statusCounts[Number(statusId)] || 0;
              return (
                <button
                  key={statusId}
                  onClick={() => handleStatusToggle(Number(statusId))}
                  className={`rounded-full border px-4 py-2 text-sm font-medium transition ${statusFilter.includes(Number(statusId)) ? 'border-brand-orange bg-brand-orange/10 text-brand-orange' : 'border-slate-200 bg-white text-slate-600 hover:border-brand-orange hover:text-brand-orange'}`}
                >
                  <span>{statusDef.label}</span>
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden flex-1 flex flex-col">
        <div className="px-6 py-5 border-b border-gray-100 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">{dueFilter === 'Today' ? 'Due today orders' : 'All orders'}</p>
            <p className="text-sm text-slate-500">Showing {currentPageOrders.length} of {filteredOrders.length} filtered orders.</p>
          </div>
          <div className="rounded-3xl bg-slate-50 px-4 py-3 text-sm text-slate-700">Page {page} of {pages}</div>
        </div>

        {/* Mobile View: High-End Pipeline Cards */}
        <div className="md:hidden flex-1 overflow-y-auto p-4 space-y-4">
          {loading ? (
            <div className="py-10 text-center text-slate-500">Loading orders...</div>
          ) : currentPageOrders.length === 0 ? (
            <div className="py-10 text-center text-slate-500">No matching orders found.</div>
          ) : (
            currentPageOrders.map((order) => {
              const stage = order.stage ? stageMap[order.stage] : undefined;
              const statusData = (order as any).status_data;
              const StageIcon = stage ? stage.icon : Layers;
              return (
                <div key={order.id} className="bg-white border border-slate-100 rounded-[2rem] p-6 space-y-5 shadow-[0_8px_30px_rgb(0,0,0,0.03)] active:scale-[0.98] transition-all">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Order ID</span>
                      <p className="text-lg font-black text-slate-900 leading-none mt-1">#{order.id}</p>
                    </div>
                    <span style={{ backgroundColor: statusData?.color + '20', color: statusData?.color }} className="px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm">{statusData?.name || 'New Order'}</span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-6 pt-2 border-t border-slate-50">
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest">Customer</p>
                      <p className="text-xs font-bold text-slate-900 mt-1 truncate">{(order as any).client_data?.organisation || (order as any).client_data?.full_name || 'Personal'}</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest">Dead-Line</p>
                      <p className="text-xs font-bold text-rose-600 mt-1">{parseOrderDate(order.due_date) ? format(parseOrderDate(order.due_date) as Date, 'dd MMM, yy') : 'N/A'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl">
                    <div className="flex-1 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center text-slate-400">
                        <StageIcon size={16} />
                      </div>
                      <span className="text-[11px] font-black uppercase tracking-tighter text-slate-600">{stage?.label || 'In Queue'}</span>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest leading-none">Total Value</p>
                      <p className="text-lg font-black text-slate-900 tracking-tighter mt-1">₹{order.amount?.toLocaleString('en-IN')}</p>
                    </div>
                  </div>

                  <button onClick={() => onDownload(order)} className="w-full flex items-center justify-center gap-3 bg-slate-900 text-white py-4 rounded-2xl text-xs font-black uppercase tracking-widest active:scale-95 transition-all shadow-xl shadow-slate-900/10">
                    <FileText size={18} /> Get Invoice PDF
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop View: Table */}
        <div className="hidden md:block overflow-x-auto flex-1">
          <table className="min-w-full text-left border-separate border-spacing-y-2">
            <thead className="text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-4">Order</th>
                <th className="px-5 py-4">Client</th>
                <th className="px-5 py-4">Due Date</th>
                <th className="px-5 py-4">Stage</th>
                <th className="px-5 py-4">Assigned</th>
                <th className="px-5 py-4">Amount</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-slate-500">Loading orders...</td>
                </tr>
              ) : currentPageOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-slate-500">No matching orders found.</td>
                </tr>
              ) : (
                currentPageOrders.map((order) => {
                  const stage = order.stage ? stageMap[order.stage] : undefined;
                  const statusData = (order as any).status_data;
                  const AssignedIcon = order.assigned_to ? Users : Clock;
                  const AssignedName = getAssignedName(order);
                  const StageIcon = stage ? stage.icon : Layers;
                  return (
                    <tr key={order.id} className="bg-slate-50/30 hover:bg-slate-100 transition-colors rounded-3xl">
                      <td className="px-5 py-4 align-top">
                        <div className="text-sm font-semibold text-slate-900">#{order.id}</div>
                        <div className="mt-1 text-xs text-slate-500">{order.title || order.service || 'Order details'}</div>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="text-sm font-medium text-slate-900">{(order as any).client_data?.full_name}</div>
                        <div className="mt-1 text-xs text-slate-500">{(order as any).client_data?.organisation} • {(order as any).client_data?.phone}</div>
                      </td>
                      <td className="px-5 py-4 align-top text-sm text-slate-700">{parseOrderDate(order.due_date) ? format(parseOrderDate(order.due_date) as Date, 'dd/MM/yyyy') : 'N/A'}</td>
                      <td className="px-5 py-4 align-top">
                        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                          <StageIcon className="w-4 h-4" />
                          {stage?.label || 'Unknown Stage'}
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-sm text-slate-700">
                          <AssignedIcon className="w-4 h-4" />
                          {AssignedName}
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top text-sm font-semibold text-slate-900">₹{order.amount?.toLocaleString('en-IN') || '0'}</td>
                      <td className="px-5 py-4 align-top">
                        <span style={{ backgroundColor: statusData?.color + '20', color: statusData?.color }} className="inline-flex rounded-full px-3 py-1 text-xs font-semibold">{statusData?.name || 'New'}</span>
                      </td>
                      <td className="px-5 py-4 align-top text-right">
                        <button
                          onClick={() => onDownload(order)}
                          className="inline-flex items-center gap-2 rounded-full bg-brand-orange px-4 py-2 text-xs font-semibold text-white hover:bg-brand-orange-hover transition-colors"
                        >
                          <FileText className="w-4 h-4" /> Invoice
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-100">
          <Pagination
            currentPage={page}
            totalPages={pages}
            totalRecords={filteredOrders.length}
            recordsPerPage={pageSize}
            onPageChange={(value) => setPage(value)}
          />
        </div>
      </div>
    </div>
  );
}
