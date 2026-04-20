import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { Client } from '../types';
import { Search, Plus, MoreHorizontal, Phone, Mail, Building2, User, Edit2, Trash2, ExternalLink } from 'lucide-react';
import { Pagination } from './Pagination';
import { format } from 'date-fns';
import { cn } from '../lib/utils';

export function ClientsScreen() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getClients(search, page);
      setClients(res.data);
      setTotal(res.total);
      setPages(res.pages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const timer = setTimeout(() => fetchClients(), 300);
    return () => clearTimeout(timer);
  }, [fetchClients]);

  return (
    <div className="flex flex-col h-full space-y-4 md:space-y-6">
      {/* Mobile Header / Desktop Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div className="relative flex-1 max-w-md group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-brand-orange transition-colors" />
          <input
            type="text"
            placeholder="Search by name, phone or company..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-sm focus:ring-4 focus:ring-brand-orange/10 focus:border-brand-orange transition-all outline-none"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <button className="flex items-center justify-center gap-2 px-6 py-2.5 bg-brand-orange text-white rounded-2xl text-sm font-bold hover:bg-brand-orange-hover shadow-lg shadow-brand-orange/20 transition-all active:scale-95">
          <Plus className="w-4 h-4" />
          <span>Add Client</span>
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-hidden flex flex-col min-h-0">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-40 bg-slate-100 animate-pulse rounded-[2rem]" />
            ))}
          </div>
        ) : clients.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-4">
            <div className="p-6 bg-slate-50 rounded-full">
              <User size={48} className="opacity-20" />
            </div>
            <p className="text-sm font-medium">No clients found matching your search</p>
          </div>
        ) : (
          <>
            {/* Desktop View: Table */}
            <div className="hidden md:block overflow-auto bg-white border border-slate-100 rounded-[2rem] shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50/50 sticky top-0 z-10">
                  <tr className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                    <th className="px-6 py-4">Client / Organisation</th>
                    <th className="px-6 py-4">Contact Info</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Created</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {clients.map((client) => (
                    <tr key={client.id} className="group hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-brand-orange/10 flex items-center justify-center text-brand-orange font-bold text-sm">
                            {client.full_name.charAt(0)}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900 leading-none">{client.full_name}</p>
                            <p className="text-xs text-slate-500 mt-1">{client.organisation || 'Personal'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 text-xs text-slate-600">
                            <Phone size={12} className="text-slate-400" /> {client.phone}
                          </div>
                          {client.email && (
                            <div className="flex items-center gap-1.5 text-xs text-slate-400">
                              <Mail size={12} /> {client.email}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-widest rounded-full">Active</span>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        {format(new Date(client.created_at), 'MMM d, yyyy')}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button className="p-2 text-slate-400 hover:text-brand-orange hover:bg-orange-50 rounded-xl transition-all"><Edit2 size={16} /></button>
                          <button className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile View: High-End Cards */}
            <div className="md:hidden space-y-4 overflow-y-auto pb-20">
              {clients.map((client) => (
                <div key={client.id} className="bg-white border border-slate-100 rounded-[2rem] p-6 shadow-sm space-y-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-[1.25rem] bg-slate-900 text-white flex items-center justify-center font-bold text-lg">
                        {client.full_name.charAt(0)}
                      </div>
                      <div>
                        <p className="text-base font-black text-slate-900 tracking-tight leading-none">{client.full_name}</p>
                        <div className="flex items-center gap-1.5 text-slate-500 mt-2">
                          <Building2 size={14} />
                          <span className="text-xs font-bold uppercase tracking-wider">{client.organisation || 'Individual'}</span>
                        </div>
                      </div>
                    </div>
                    <button className="p-2 text-slate-400"><MoreHorizontal size={20} /></button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <a 
                      href={`tel:${client.phone}`}
                      className="flex items-center justify-center gap-2 py-3 bg-slate-50 text-slate-700 rounded-2xl text-xs font-black uppercase tracking-widest border border-slate-100"
                    >
                      <Phone size={14} className="text-brand-orange" /> Call
                    </a>
                    <button className="flex items-center justify-center gap-2 py-3 bg-brand-orange text-white rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg shadow-brand-orange/10">
                      <ExternalLink size={14} /> View
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Pagination Container */}
      <div className="shrink-0 pt-4 border-t border-slate-100">
        <Pagination
          currentPage={page}
          totalPages={pages}
          totalRecords={total}
          recordsPerPage={15}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}