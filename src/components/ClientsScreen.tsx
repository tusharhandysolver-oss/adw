import React, { useState, useEffect, useMemo } from 'react';
import { Client } from '../types';
import { Search, Phone, UserPlus } from 'lucide-react';
import { format } from 'date-fns';
import { EmptyState } from './EmptyState';
import { QuickAddClientModal } from './QuickAddClientModal';
import { api } from '../services/api';

export function ClientsScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchData = async () => {
    try {
      const data = await api.getClients();
      setClients(data);
    } catch (error) {
      console.error("Error fetching clients:", error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredClients = useMemo(() => {
    return clients.filter(client => 
      client.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      client.organisation?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      client.phone.includes(searchQuery)
    );
  }, [clients, searchQuery]);

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="flex items-center justify-between shrink-0">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search clients by name, org or phone..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange transition-all shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)]"
          />
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-brand-orange hover:bg-brand-orange-hover text-white rounded-xl font-medium transition-colors shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)]"
        >
          <UserPlus className="w-4 h-4" />
          Add New Client
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 flex-1 overflow-auto">
        {filteredClients.length === 0 ? (
          <EmptyState onClearFilters={() => setSearchQuery('')} message="No clients found matching your search." />
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredClients.map((client) => (
              <div key={client.id} className="p-6 flex items-center justify-between hover:bg-gray-50/50 transition-colors group">
                <div className="flex items-center gap-6">
                  <div className="w-12 h-12 rounded-full bg-brand-orange-light flex items-center justify-center text-brand-orange font-bold text-lg shrink-0">
                    {client.full_name.substring(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">{client.organisation || client.full_name}</h3>
                    <div className="flex items-center gap-2 text-sm text-gray-500 mt-1">
                      <span>{client.full_name} (Contact Person)</span>
                      <span>•</span>
                      <span>{client.phone}</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-12">
                  <div className="text-right">
                    <p className="text-xs text-gray-400 uppercase tracking-wider font-medium mb-1">Created At</p>
                    <p className="text-sm text-gray-900 font-medium">{client.created_at ? format(new Date(client.created_at), 'MMM d, yyyy') : '-'}</p>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button 
                      className="p-2.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors relative group/btn"
                      title="Call Client"
                    >
                      <Phone className="w-5 h-5" />
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 invisible group-hover/btn:opacity-100 group-hover/btn:visible transition-all whitespace-nowrap z-10">
                        Call
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <QuickAddClientModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={() => fetchData()} 
      />
    </div>
  );
}
