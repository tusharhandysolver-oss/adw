import React, { useState, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import { ShieldCheck, Calendar, AlertTriangle, RefreshCw, History, ArrowRight } from 'lucide-react';

function SubscriptionLogsList({ refreshTrigger }: { refreshTrigger: number }) {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/subscription/logs?page=${page}`);
      if (response.ok) {
        const res = await response.json();
        // Handle both object-with-data and direct array responses
        const logsData = Array.isArray(res) ? res : (res.data || []);
        setLogs(logsData);
        setTotalPages(res.pages || (Array.isArray(res) ? 1 : 1));
      }
    } catch (e) {
      console.error("Failed to fetch logs", e);
    } finally {
      setLoading(false);
    }
  }, [page, refreshTrigger]);

  // Reset to first page if status changes
  useEffect(() => { setPage(1); }, [refreshTrigger]);

  useEffect(() => { fetchLogs(); }, [fetchLogs, refreshTrigger]);

  if (loading && logs.length === 0) return <div className="animate-pulse h-20 bg-slate-50 rounded-2xl" />;

  return (
    <div className="mt-8 space-y-4">
      <div className="flex items-center gap-2 px-2">
        <History className="w-5 h-5 text-slate-400" />
        <h3 className="font-bold text-slate-700">Verification History Logs</h3>
      </div>
      <div className="bg-white border border-slate-200 rounded-[2rem] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-6 py-4 font-black uppercase text-slate-400 tracking-widest">Date & Time</th>
                <th className="px-6 py-4 font-black uppercase text-slate-400 tracking-widest">Type</th>
                <th className="px-6 py-4 font-black uppercase text-slate-400 tracking-widest">Performed By</th>
                <th className="px-6 py-4 font-black uppercase text-slate-400 tracking-widest">Transition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 text-slate-600 font-medium whitespace-nowrap">
                    {format(new Date(log.created_at), 'dd MMM yyyy, HH:mm')}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-lg font-bold text-[10px] uppercase tracking-tighter ${log.change_type === 'Automatic' ? 'bg-blue-50 text-blue-600' : 'bg-purple-50 text-purple-600'}`}>
                      {log.change_type}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-900 font-bold">{log.performed_by}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${log.status_before ? 'bg-emerald-500' : 'bg-red-500'}`} />
                      <ArrowRight size={12} className="text-slate-300" />
                      <span className={`w-2 h-2 rounded-full ${log.status_after ? 'bg-emerald-500' : 'bg-red-500'}`} />
                      <span className={`text-[10px] font-bold ml-1 ${log.status_after ? 'text-emerald-600' : 'text-red-600'}`}>
                        {log.status_after ? 'ON' : 'OFF'}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-400 font-medium">No verification logs found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-t border-slate-100">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1 || loading}
                onClick={() => setPage(p => p - 1)}
                className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 disabled:opacity-50 transition-all"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages || loading}
                onClick={() => setPage(p => p + 1)}
                className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 disabled:opacity-50 transition-all"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminSubscriptionScreen({ user }: { user?: any }) {
  const [subData, setSubData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshLogs, setRefreshLogs] = useState(0);

  const fetchStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/subscription/status', {
        headers: { 'Accept': 'application/json' }
      });
      
      const contentType = response.headers.get("content-type");
      if (response.ok && contentType && contentType.includes("application/json")) {
        const res = await response.json();
        setSubData(res);
      } else {
        throw new Error("Backend server is not responding with valid JSON. Ensure your server is running on port 3001.");
      }
    } catch (e: any) {
      console.error("Fetch sub status error:", e);
      setError(e.message || "Failed to connect to the verification server.");
    }
    setLoading(false);
  };

  useEffect(() => { fetchStatus(); }, []);

  const handleToggle = async () => {
    const newStatus = !subData?.is_active;
    if (newStatus && !confirm("Changing access status will update the due date. Proceed?")) return;
    
    setLoading(true);
    try {
      const response = await fetch('/api/subscription/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          is_active: newStatus,
          performed_by: user?.email || 'Admin'
        })
      });
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to update subscription");
      }
      await fetchStatus();
      setRefreshLogs(prev => prev + 1);
    } catch (e: any) {
      alert("Error: " + e.message);
      setLoading(false);
    }
  };

  if (loading && !subData) {
    return (
      <div className="flex flex-col items-center justify-center p-20 space-y-4">
        <RefreshCw className="w-10 h-10 text-brand-orange animate-spin" />
        <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Verifying Connection...</p>
      </div>
    );
  }

  if (error && !subData) {
    return (
      <div className="max-w-md mx-auto mt-20 p-10 bg-white rounded-[40px] border border-red-100 shadow-2xl text-center space-y-8">
        <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto text-red-500">
          <AlertTriangle size={40} />
        </div>
        <div className="space-y-3">
          <h3 className="text-xl font-black text-slate-900">Connection Failed</h3>
          <p className="text-sm text-slate-500 leading-relaxed">{error}</p>
        </div>
        <button 
          onClick={fetchStatus}
          className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-black transition-all active:scale-95 shadow-xl shadow-slate-200"
        >
          <RefreshCw size={18} /> Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-black text-slate-900">Application Subscription</h2>
            <p className="text-slate-500">Manage payment verification and access control.</p>
          </div>
          <button 
            onClick={fetchStatus}
            className="p-3 text-slate-400 hover:text-brand-orange hover:bg-orange-50 rounded-2xl transition-all"
          >
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center justify-between p-6 bg-slate-50 rounded-[2rem] border border-slate-100 mb-6">
          <div className="flex items-center gap-4">
            <div className={`w-3 h-3 rounded-full ${subData?.is_actually_active ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
            <span className="font-bold text-slate-700">System Status: {subData?.is_actually_active ? 'Operational' : 'Access Blocked'}</span>
          </div>
          <div className={`px-4 py-2 rounded-2xl font-black text-[10px] uppercase tracking-widest border ${subData?.is_actually_active ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-red-50 text-red-600 border-red-100'}`}>
            {subData?.is_actually_active ? 'Status: Active' : 'Status: Inactive'}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-white rounded-xl shadow-sm"><Calendar className="w-5 h-5 text-brand-orange" /></div>
              <span className="text-sm font-bold text-slate-600">Verification Dates</span>
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest">Last Payment Date</p>
                <p className="text-lg font-bold text-slate-900">{subData?.payment_date ? format(new Date(subData.payment_date), 'dd MMM yyyy') : 'N/A'}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest">Renewal Due Date</p>
                <p className={`text-lg font-bold ${subData?.is_actually_active ? 'text-slate-900' : 'text-red-600'}`}>
                  {subData?.due_date ? format(new Date(subData.due_date), 'dd MMM yyyy') : 'N/A'}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-white rounded-xl shadow-sm"><ShieldCheck className="w-5 h-5 text-brand-orange" /></div>
                <span className="text-sm font-bold text-slate-600">Access Control</span>
              </div>
              <div className="space-y-4 mb-4">
                <p className="text-xs text-slate-500">
                  When toggled OFF, or if the due date passes, all users will be blocked from logging in.
                </p>

                {subData?.updated_at && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-lg border border-slate-100">
                    <History size={12} className="text-slate-400" />
                    <span className="text-[10px] font-bold text-slate-500">
                      Last System Update: {format(new Date(subData.updated_at), 'dd MMM, HH:mm')}
                    </span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200">
                <span className="text-sm font-bold text-slate-700">Master Toggle</span>
                <button
                  onClick={handleToggle}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${subData?.is_active ? 'bg-brand-orange' : 'bg-slate-300'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${subData?.is_active ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
              
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={handleToggle}
                  className={`w-full py-4 rounded-2xl font-black uppercase tracking-widest text-sm transition-all shadow-lg ${subData?.is_active ? 'bg-red-500 text-white hover:bg-red-600 shadow-red-200' : 'bg-brand-orange text-white hover:bg-brand-orange-hover shadow-brand-orange/20'}`}
                >
                  {subData?.is_active ? 'Deactivate Access' : 'Activate Access (+1 Year)'}
                </button>
                
                {subData?.is_active && (
                  <button
                    onClick={() => { if(confirm("Force an update to the renewal date (+1 year from now)?")) handleToggle(); }}
                    className="w-full py-3 bg-white border border-slate-200 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
                  >
                    <ArrowRight size={12} /> Extend 1 Year Manually
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {!subData?.is_actually_active && subData?.is_active && (
          <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-4">
            <AlertTriangle className="text-amber-600 shrink-0" />
            <p className="text-xs text-amber-700 font-medium">
              The subscription is toggled ON, but the <strong>Due Date has already passed</strong>. The system will treat this as Inactive until you reactivate it.
            </p>
          </div>
        )}
      </div>

      <SubscriptionLogsList refreshTrigger={refreshLogs} />
    </div>
  );
}