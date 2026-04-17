import React, { useState, useEffect, useMemo } from 'react';
import { Client } from '../types';
import { Search, Phone, UserPlus } from 'lucide-react';
import { format } from 'date-fns';
import { EmptyState } from './EmptyState';
import { QuickAddClientModal } from './QuickAddClientModal';
import { Pagination } from './Pagination';
import { api } from '../services/api';

export function ClientsScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchData = async (page = 1, search = searchQuery) => {
    try {
      setLoading(true);
      const response = await api.getClients(search, page, false); 
      const data = Array.isArray(response.data) ? response.data : (Array.isArray(response) ? response : []);
      setClients(data);
      setTotalPages(response.pages || 1);
      setTotalRecords(response.total || 0);
      setCurrentPage(page);
    } catch (error) {
      console.error("Error fetching clients:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(1);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData(1, searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search clients..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange transition-all shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)]"
          />
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center gap-2 px-4 py-3 bg-brand-orange hover:bg-brand-orange-hover text-white rounded-xl font-semibold transition-colors shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] w-full sm:w-auto active:scale-95"
        >
          <UserPlus className="w-4 h-4" />
          Add New
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 flex-1 overflow-hidden flex flex-col">
        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
            </div>
          ) : clients.length === 0 ? (
            <EmptyState onClearFilters={() => setSearchQuery('')} message="No clients found." />
          ) : (
            <div className="divide-y divide-gray-100">
              {clients.map((client) => (
                <div key={client.id} className="p-6 flex items-center justify-between hover:bg-orange-50/30 transition-all group cursor-pointer">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="w-14 h-14 rounded-2xl bg-brand-orange-light flex items-center justify-center text-brand-orange font-black text-lg shrink-0 shadow-inner">
                      {(client.full_name || client.organisation || 'C').substring(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-2 gap-1 sm:gap-4">
                      <div className="min-w-0">
                        <h3 className="text-base font-black text-gray-900 truncate tracking-tight">{client.organisation || 'Personal Account'}</h3>
                        <p className="text-xs text-gray-500 font-medium truncate">{client.full_name}</p>
                      </div>
                      <div className="min-w-0 sm:text-right">
                        <p className="text-xs sm:text-sm text-gray-600 font-semibold">📞 {client.phone || '-'}</p>
                        <p className="text-[10px] sm:text-xs text-gray-400 truncate">{client.email || 'No Email'}</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <div className="text-right hidden lg:block">
                      <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest leading-none">Registered</p>
                      <p className="text-xs text-gray-900 font-bold mt-1">{client.created_at ? format(new Date(client.created_at), 'MMM d, yyyy') : '-'}</p>
                    </div>
                    <button className="p-3 bg-gray-50 text-gray-400 group-hover:text-brand-orange group-hover:bg-brand-orange-light rounded-xl transition-all active:scale-90">
                      <Phone className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalRecords={totalRecords}
          recordsPerPage={15}
          onPageChange={fetchData}
        />
      </div>

      <QuickAddClientModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={() => fetchData(1)} 
      />
    </div>
  );
}
