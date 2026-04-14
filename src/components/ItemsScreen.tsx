import React, { useState, useEffect, useMemo } from 'react';
import { Search, Edit2, Check, Plus, Trash2, X } from 'lucide-react';
import { EmptyState } from './EmptyState';
import { Pagination } from './Pagination';
import { Service, QuantityUnit } from '../types';
import { api } from '../services/api';
import { motion, AnimatePresence } from 'motion/react';

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
};

export function ItemsScreen() {
  const [items, setItems] = useState<Service[]>([]);
  const [units, setUnits] = useState<QuantityUnit[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editItem, setEditItem] = useState<Partial<Service>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  
  const [newItem, setNewItem] = useState<Partial<Service>>({
    name: '',
    rate: 0,
    unit: 1
  });

  const fetchData = async (page = 1) => {
    try {
      setIsLoading(true);
      const [s, u] = await Promise.all([api.getServices('', page), api.getUnits()]);
      const services = Array.isArray(s?.data) ? s.data : (Array.isArray(s) ? s : []);
      const unitsData = Array.isArray(u) ? u : [];
      setItems(services);
      setUnits(unitsData);
      setCurrentPage(s.page || page);
      setTotalPages(s.pages || 1);
      setTotalRecords(s.total || services.length);
      if (unitsData.length > 0 && !newItem.unit) {
        setNewItem(prev => ({ ...prev, unit: unitsData[0].id }));
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredItems = useMemo(() => {
    if (!Array.isArray(items)) return [];
    return items.filter(item => 
      (item.name || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [items, searchQuery]);

  const handleQuickSave = async () => {
    if (!newItem.name || newItem.rate === undefined || !newItem.unit) return;
    try {
      await api.addService(newItem);
      setNewItem({ name: '', rate: 0, unit: units[0]?.id || 1 });
      fetchData();
    } catch (error) {
      console.error("Error adding item:", error);
    }
  };

  const handleEditClick = (item: Service) => {
    setEditingId(item.id);
    setEditItem(item);
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editItem.name || editItem.rate === undefined || !editItem.unit) return;
    try {
      await api.updateService(editingId, editItem);
      setEditingId(null);
      fetchData();
    } catch (error) {
      console.error("Error updating item:", error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this item?')) return;
    try {
      await api.deleteService(id);
      fetchData();
    } catch (error) {
      console.error("Error deleting item:", error);
    }
  };

  return (
    <div className="flex flex-col h-full space-y-6 overflow-hidden">
      <div className="flex items-center justify-between shrink-0">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search items by name..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange transition-all shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)]"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 flex-1 overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead className="bg-gray-50/50 border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500 font-medium sticky top-0 z-10">
              <tr>
                <th className="px-6 py-4">Item Name</th>
                <th className="px-6 py-4 text-right">Rate (₹)</th>
                <th className="px-6 py-4">Unit</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {/* Quick Entry Row */}
              <tr className="bg-brand-orange-light/20">
                <td className="px-6 py-3">
                  <input 
                    type="text"
                    placeholder="Enter item name..."
                    className="w-full text-sm bg-white border border-brand-orange/20 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange"
                    value={newItem.name}
                    onChange={(e) => setNewItem({...newItem, name: e.target.value})}
                  />
                </td>
                <td className="px-6 py-3">
                  <input 
                    type="number"
                    placeholder="0"
                    className="w-full text-sm bg-white border border-brand-orange/20 rounded-lg px-3 py-2 text-right focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange"
                    value={newItem.rate}
                    onChange={(e) => setNewItem({...newItem, rate: Number(e.target.value)})}
                  />
                </td>
                <td className="px-6 py-3">
                  <select 
                    className="w-full text-sm bg-white border border-brand-orange/20 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange"
                    value={newItem.unit}
                    onChange={(e) => setNewItem({...newItem, unit: Number(e.target.value)})}
                  >
                    {units.map(u => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </td>
                <td className="px-6 py-3 text-right">
                  <button 
                    onClick={handleQuickSave}
                    disabled={!newItem.name}
                    className="p-2 bg-brand-orange text-white rounded-lg hover:bg-brand-orange-hover transition-colors disabled:opacity-50 shadow-sm"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </td>
              </tr>

              {/* Existing Items */}
              {filteredItems.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    {editingId === item.id ? (
                      <input 
                        type="text"
                        className="w-full text-sm border border-brand-orange rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-orange/20"
                        value={editItem.name}
                        onChange={(e) => setEditItem({...editItem, name: e.target.value})}
                      />
                    ) : (
                      <span className="font-medium text-gray-900">{item.name}</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {editingId === item.id ? (
                      <input 
                        type="number"
                        className="w-32 text-sm border border-brand-orange rounded-lg px-3 py-1.5 text-right focus:outline-none focus:ring-2 focus:ring-brand-orange/20"
                        value={editItem.rate}
                        onChange={(e) => setEditItem({...editItem, rate: Number(e.target.value)})}
                      />
                    ) : (
                      <span className="text-gray-900">{formatCurrency(item.rate)}</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {editingId === item.id ? (
                      <select 
                        className="w-full text-sm border border-brand-orange rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-orange/20"
                        value={editItem.unit}
                        onChange={(e) => setEditItem({...editItem, unit: Number(e.target.value)})}
                      >
                        {units.map(u => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-gray-500 text-sm">
                        per {units.find(u => u.id === item.unit)?.name || 'unit'}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {editingId === item.id ? (
                        <>
                          <button 
                            onClick={handleSaveEdit}
                            className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-colors"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => setEditingId(null)}
                            className="p-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button 
                            onClick={() => handleEditClick(item)}
                            className="p-1.5 text-gray-400 hover:text-brand-orange hover:bg-brand-orange-light rounded-lg transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredItems.length === 0 && items.length > 0 && (
            <EmptyState onClearFilters={() => setSearchQuery('')} message="No items found matching your search." />
          )}
          {items.length === 0 && (
            <div className="p-12 text-center text-gray-500">
              No items found. Add your first item using the row above.
            </div>
          )}
        </div>
        <div className="border-t border-gray-100 px-4 py-4 sm:px-6">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalRecords={totalRecords}
            recordsPerPage={15}
            onPageChange={(page) => fetchData(page)}
          />
        </div>
      </div>
    </div>
  );
}
