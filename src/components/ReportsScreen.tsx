import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { format } from 'date-fns';
import { Trash2 } from 'lucide-react';
import { Pagination } from './Pagination';

interface ReportRow {
  id: number;
  client_full_name?: string;
  client_name?: string;
  client_email?: string;
  client_phone?: string;
  organisation?: string;
  items: string[];
  amount: number;
  balance: number;
  due_date: string;
  design_value: number;
  overall_order_status: number;
  status_name?: string;
  status_color?: string;
}

interface StatusCount {
  status_id: number;
  status_name: string;
  status_color: string;
  count: number;
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
};

export function ReportsScreen() {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusCounts, setStatusCounts] = useState<StatusCount[]>([]);
  const [selectedStatusId, setSelectedStatusId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchReport = async (pageNumber = 1) => {
    setIsLoading(true);
    try {
      const statusQuery = selectedStatusId ? `&status_id=${selectedStatusId}` : '';
      const response = await api.getOverallReport(pageNumber, statusQuery);
      const data = response.data || response;
      const normalized = (data || []).map((row: any) => {
        let items: string[] = [];
        if (Array.isArray(row.items)) {
          items = row.items;
        } else if (typeof row.items === 'string') {
          items = row.items.includes('||')
            ? row.items.split('||').filter(Boolean)
            : row.items.split(',').map((value: string) => value.trim()).filter(Boolean);
        } else if (Array.isArray(row.services)) {
          items = row.services;
        }

        return {
          ...row,
          items,
          status_name: row.status_name || '',
          status_color: row.status_color || '#d1d5db'
        };
      });
      setRows(normalized);
      setPage(response.page || pageNumber);
      setPages(response.pages || 1);
      setTotal(response.total || (normalized.length || 0));
      setStatusCounts(response.statusCounts || []);
    } catch (error) {
      console.error('Error loading overall report:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReport(page);
  }, [page, selectedStatusId]);

  const totalAmount = useMemo(() => rows.reduce((sum, row) => sum + (row.amount || 0), 0), [rows]);
  const totalBalance = useMemo(() => rows.reduce((sum, row) => sum + (row.balance || 0), 0), [rows]);

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this order?')) return;
    try {
      await api.deleteOrder(id);
      fetchReport(page);
    } catch (error) {
      console.error('Error deleting order:', error);
    }
  };

  return (
    <div className="flex flex-col h-full space-y-6 overflow-hidden">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Overall Report</h1>
          <p className="text-sm text-gray-500">Paginated order report with status filters from master tables.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="rounded-2xl bg-slate-50 px-4 py-3 shadow-sm text-sm text-slate-700">
            Total records: <span className="font-semibold">{total}</span>
          </div>
          <div className="rounded-2xl bg-slate-50 px-4 py-3 shadow-sm text-sm text-slate-700">
            Page: <span className="font-semibold">{page} / {pages}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setSelectedStatusId(null);
              setPage(1);
            }}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${selectedStatusId === null ? 'border-black bg-black text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-black'}`}
          >
            All ({total})
          </button>
          {statusCounts.map((status) => (
            <button
              key={status.status_id}
              onClick={() => {
                setSelectedStatusId(selectedStatusId === status.status_id ? null : status.status_id);
                setPage(1);
              }}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition shadow-sm ${selectedStatusId === status.status_id ? 'border-brand-orange bg-brand-orange text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-brand-orange'}`}
            >
              <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: status.status_color || '#6b7280' }} />
              {status.status_name} ({status.count})
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex-1 flex flex-col">
        <div className="p-4 border-b border-gray-100 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm text-gray-500">Showing {rows.length} records on this page</p>
            <p className="text-sm font-semibold text-gray-900">Amount: {formatCurrency(totalAmount)} • Balance: {formatCurrency(totalBalance)}</p>
          </div>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="min-w-full text-left border-collapse">
            <thead className="bg-gray-50 border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500 font-semibold">
              <tr>
                <th className="px-5 py-4">Order ID</th>
                <th className="px-5 py-4">Organisation</th>
                <th className="px-5 py-4">Items</th>
                <th className="px-5 py-4">Amount</th>
                <th className="px-5 py-4">Balance</th>
                <th className="px-5 py-4">Due Date</th>
                <th className="px-5 py-4">Design Value</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-gray-500">Loading data...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-gray-500">No records found.</td>
                </tr>
              ) : rows.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-4 font-medium text-gray-900">#{row.id}</td>
                  <td className="px-5 py-4 text-sm text-gray-700">{row.organisation || row.client_full_name || row.client_name || 'N/A'}</td>
                  <td className="px-5 py-4 text-sm text-gray-700">{row.items.length > 0 ? row.items.join(', ') : '—'}</td>
                  <td className="px-5 py-4 text-sm text-gray-900">{formatCurrency(row.amount)}</td>
                  <td className="px-5 py-4 text-sm font-semibold text-red-600">{formatCurrency(row.balance)}</td>
                  <td className="px-5 py-4 text-sm text-gray-700">{row.due_date ? format(new Date(row.due_date), 'dd/MM/yyyy') : 'N/A'}</td>
                  <td className="px-5 py-4 text-sm text-gray-700">{formatCurrency(row.design_value || 0)}</td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: row.status_color || '#e5e7eb', color: row.status_color ? '#ffffff' : '#374151' }}>
                      {row.status_name || 'Unknown'}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      onClick={() => handleDelete(row.id)}
                      className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-100">
          <Pagination
            currentPage={page}
            totalPages={pages}
            totalRecords={total}
            recordsPerPage={15}
            onPageChange={(newPage) => setPage(newPage)}
          />
        </div>
      </div>
    </div>
  );
}
