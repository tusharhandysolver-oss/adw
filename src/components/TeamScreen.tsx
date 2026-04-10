import React, { useEffect, useState } from 'react';
import { User } from '../types';
import { User as UserIcon, Mail, Calendar, ShieldCheck, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { EmptyState } from './EmptyState';

export function TeamScreen() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/users');
      if (!response.ok) throw new Error('Failed to fetch users');
      const data = await response.json();
      setUsers(data);
      setError(null);
    } catch (err) {
      console.error("Error fetching users:", err);
      setError("Could not connect to MySQL database. Please check your configuration.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  if (loading && users.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-brand-orange border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">Team Directory</h2>
          <p className="text-gray-500 text-sm mt-1">Manage access and view user activity from MySQL database.</p>
        </div>
        <button 
          onClick={fetchUsers}
          className="p-2 text-gray-400 hover:text-brand-orange hover:bg-brand-orange-light rounded-xl transition-all"
          title="Refresh Data"
        >
          <RefreshCw className={loading ? "w-5 h-5 animate-spin" : "w-5 h-5"} />
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-100 p-4 rounded-2xl flex items-start gap-3 text-red-600">
          <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">Database Connection Error</p>
            <p className="text-xs mt-0.5 opacity-90">{error}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {users.map((user) => (
          <div key={user.id} className="bg-white p-6 rounded-3xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-gray-100 hover:border-brand-orange/20 transition-all group">
            <div className="flex items-center gap-4 mb-6">
              <img 
                src={user.photo_url || 'https://i.pravatar.cc/150?u=admin'} 
                alt={user.name} 
                className="w-14 h-14 rounded-2xl object-cover ring-4 ring-gray-50 group-hover:ring-brand-orange-light transition-all"
              />
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-gray-900 truncate">{user.name}</h3>
                <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-1">
                  <Mail className="w-3 h-3" />
                  <span className="truncate">{user.email}</span>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-gray-50">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Last Login
                </span>
                <span className="font-medium text-gray-700">
                  {format(new Date(user.last_login), 'MMM d, h:mm a')}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400 flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5" /> User ID
                </span>
                <span className="font-mono text-[10px] text-gray-500 bg-gray-50 px-1.5 py-0.5 rounded">
                  {user.id.substring(0, 8)}...
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {!loading && users.length === 0 && (
        <EmptyState onClearFilters={() => {}} message="No users found in the database yet." />
      )}
    </div>
  );
}
