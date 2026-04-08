import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Order, Client, OrderStatus, Service, QuantityUnit, Payment, User } from '../types';
import { X, Receipt, Settings, Plus, UserPlus, Trash2, CreditCard, Calendar as CalendarIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { api } from '../services/api';
import { format } from 'date-fns';

interface OrderDrawerProps {
  order: Order;
  onClose: () => void;
  onUpdate: (message: string) => void;
  onUpdateOrder: (order: Order) => void;
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount);
};

export function OrderDrawer({ order, onClose, onUpdate, onUpdateOrder }: OrderDrawerProps) {
  const [clients, setClients] = useState<Client[]>([]);
  const [statuses, setStatuses] = useState<OrderStatus[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [units, setUnits] = useState<QuantityUnit[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [orderServices, setOrderServices] = useState<any[]>([]);
  const [orderPayments, setOrderPayments] = useState<Payment[]>([]);
  
  const [isQuickAddClient, setIsQuickAddClient] = useState(false);
  const [newClient, setNewClient] = useState({ full_name: '', phone: '', organisation: '', email: '' });

  const [newOS, setNewOS] = useState({
    services_id: 0,
    quantity: 1,
    rate: 0,
    quantity_unit: 0,
    description: '',
    amount: 0,
    pricing_type: 1 // 1: Flat, 2: Service Based
  });

  const [newPayment, setNewPayment] = useState({
    amount: 0,
    date: format(new Date(), 'yyyy-MM-dd'),
    received_by: 0,
    description: ''
  });

  const serviceSelectRef = useRef<HTMLSelectElement>(null);
  const paymentAmountRef = useRef<HTMLInputElement>(null);

  const fetchOrderData = useCallback(async () => {
    const [os, op] = await Promise.all([
      api.getOrderServices(order.id),
      api.getOrderPayments(order.id)
    ]);
    setOrderServices(os);
    setOrderPayments(op);
  }, [order.id]);

  useEffect(() => {
    const fetchData = async () => {
      const [c, s, sv, u, us] = await Promise.all([
        api.getClients(), 
        api.getStatuses(),
        api.getServices(),
        api.getUnits(),
        api.getUsers()
      ]);
      setClients(c);
      setStatuses(s);
      setServices(sv);
      setUnits(u);
      setUsers(us);
      
      // Set default receiver if users exist
      if (us.length > 0 && newPayment.received_by === 0) {
        setNewPayment(prev => ({ ...prev, received_by: us[0].id }));
      }
    };
    fetchData();
    fetchOrderData();
  }, [fetchOrderData]);

  const handleAddOrderService = async () => {
    if (!newOS.services_id) return;
    await api.addOrderService(order.id, newOS);
    onUpdate(`Service added to order`);
    setNewOS({
      services_id: 0,
      quantity: 1,
      rate: 0,
      quantity_unit: 0,
      description: '',
      amount: 0,
      pricing_type: 1
    });
    fetchOrderData();
    serviceSelectRef.current?.focus();
  };

  const handleDeleteOrderService = async (id: number) => {
    await api.deleteOrderService(id);
    onUpdate(`Service removed`);
    fetchOrderData();
  };

  const handleAddPayment = async () => {
    if (newPayment.amount <= 0) return;
    await api.addPayment({
      order: order.id,
      ...newPayment
    });
    onUpdate(`Payment of ${formatCurrency(newPayment.amount)} recorded`);
    setNewPayment({
      ...newPayment,
      amount: 0,
      description: ''
    });
    fetchOrderData();
    paymentAmountRef.current?.focus();
  };

  const handleDeletePayment = async (id: number) => {
    await api.deletePayment(id);
    onUpdate(`Payment removed`);
    fetchOrderData();
  };

  const handleQuickAddClient = async () => {
    if (!newClient.full_name || !newClient.phone) return;
    const res = await api.addClient(newClient);
    await api.updateOrder(order.id, { client_id: res.id });
    onUpdate(`Client added and linked`);
    setIsQuickAddClient(false);
    setNewClient({ full_name: '', phone: '', organisation: '', email: '' });
  };

  const handleUpdateStatus = async (statusId: number) => {
    await api.updateOrder(order.id, { status_id: statusId });
    onUpdate(`Status updated`);
  };

  // Pricing logic for UI preview
  useEffect(() => {
    if (!newOS.services_id) return;
    
    const selectedService = services.find(s => s.id === newOS.services_id);
    let rate = newOS.rate;
    let amount = newOS.amount;
    const qty = newOS.quantity;

    if (newOS.pricing_type === 1) { // Flat
      if (!rate && selectedService?.rate) rate = selectedService.rate;
      if (rate && qty) amount = Math.round(rate * qty * 100) / 100;
    } else { // Service Based
      if (!rate && amount && qty) rate = Math.round((amount / qty) * 100) / 100;
      if (!amount && rate && qty) amount = Math.round(rate * qty * 100) / 100;
    }

    if (rate !== newOS.rate || amount !== newOS.amount) {
      setNewOS(prev => ({ ...prev, rate, amount }));
    }
  }, [newOS.services_id, newOS.pricing_type, newOS.quantity, services]);

  const totalServicesAmount = orderServices.reduce((sum, os) => sum + os.amount, 0);
  const totalPaymentsAmount = orderPayments.reduce((sum, p) => sum + p.amount, 0);
  const balance = totalServicesAmount - totalPaymentsAmount;

  return (
    <>
      <motion.div 
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose} className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40"
      />
      <motion.div 
        initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="fixed inset-y-0 right-0 w-full max-w-4xl bg-gray-50 shadow-2xl z-50 flex flex-col border-l border-gray-200"
      >
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-gray-100 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Order #{order.id}</h2>
            <p className="text-sm text-gray-500">{order.client?.organisation || order.client?.full_name || 'No Client Linked'}</p>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-8">
          {/* Client Section */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-slate-600" />
                <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">Client Details</h3>
              </div>
              <button onClick={() => setIsQuickAddClient(!isQuickAddClient)} className="text-xs font-medium text-brand-orange hover:underline">
                {isQuickAddClient ? 'Cancel' : 'Quick Add'}
              </button>
            </div>

            {isQuickAddClient ? (
              <div className="bg-white border border-brand-orange/20 rounded-lg p-4 space-y-3 shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input type="text" placeholder="Full Name*" className="text-sm border border-gray-200 rounded-md p-2" value={newClient.full_name} onChange={(e) => setNewClient({...newClient, full_name: e.target.value})} />
                  <input type="text" placeholder="Phone*" className="text-sm border border-gray-200 rounded-md p-2" value={newClient.phone} onChange={(e) => setNewClient({...newClient, phone: e.target.value})} />
                  <input type="text" placeholder="Organisation" className="text-sm border border-gray-200 rounded-md p-2" value={newClient.organisation} onChange={(e) => setNewClient({...newClient, organisation: e.target.value})} />
                  <input type="email" placeholder="Email" className="text-sm border border-gray-200 rounded-md p-2" value={newClient.email} onChange={(e) => setNewClient({...newClient, email: e.target.value})} />
                </div>
                <button onClick={handleQuickAddClient} className="w-full py-2 bg-brand-orange text-white rounded-md text-sm font-medium hover:bg-brand-orange-hover">Save & Link</button>
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                {order.client ? (
                  <div className="flex flex-col">
                    <span className="font-medium text-gray-900">{order.client.full_name}</span>
                    <span className="text-xs text-gray-500">{order.client.organisation} • {order.client.phone}</span>
                  </div>
                ) : <span className="text-sm text-gray-400 italic">No client linked</span>}
                <select className="text-xs border border-gray-200 rounded p-1.5 focus:border-brand-orange" value={order.client_id} onChange={async (e) => {
                  await api.updateOrder(order.id, { client_id: Number(e.target.value) });
                  onUpdate('Client linked');
                }}>
                  <option value={0}>Change Client...</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.full_name} ({c.organisation || 'No Org'})</option>)}
                </select>
              </div>
            )}
          </section>

          {/* Combined Entry Form Container */}
          <div className="grid grid-cols-1 gap-8">
            {/* Service Breakdown */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Receipt className="w-5 h-5 text-slate-600" />
                <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">Service Breakdown</h3>
              </div>
              
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm min-w-[700px]">
                    <thead className="bg-gray-50 border-b border-gray-200 text-gray-500">
                      <tr>
                        <th className="px-3 py-2 font-medium">Service / Description</th>
                        <th className="px-3 py-2 font-medium text-right">Qty</th>
                        <th className="px-3 py-2 font-medium text-right">Rate</th>
                        <th className="px-3 py-2 font-medium text-right">Amount</th>
                        <th className="px-3 py-2 font-medium text-center">Act</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {/* Entry Row */}
                      <tr className="bg-orange-50/50">
                        <td className="px-3 py-3">
                          <div className="space-y-2">
                            <select 
                              ref={serviceSelectRef}
                              className="w-full text-xs border border-gray-200 rounded p-1.5 focus:border-brand-orange bg-white"
                              value={newOS.services_id}
                              onChange={(e) => {
                                const sid = Number(e.target.value);
                                const s = services.find(sv => sv.id === sid);
                                setNewOS({ ...newOS, services_id: sid, quantity_unit: s?.unit || 0, rate: s?.rate || 0 });
                              }}
                            >
                              <option value={0}>Select Service...</option>
                              {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                            <input 
                              type="text" placeholder="Description..." 
                              className="w-full text-xs border border-gray-200 rounded p-1.5 focus:border-brand-orange bg-white"
                              value={newOS.description}
                              onChange={(e) => setNewOS({...newOS, description: e.target.value})}
                            />
                            <div className="flex items-center gap-2">
                              <select 
                                className="text-[10px] border border-gray-200 rounded p-1 focus:border-brand-orange bg-white"
                                value={newOS.pricing_type}
                                onChange={(e) => setNewOS({...newOS, pricing_type: Number(e.target.value)})}
                              >
                                <option value={1}>Flat Amount</option>
                                <option value={2}>Service Based</option>
                              </select>
                              <select 
                                className="text-[10px] border border-gray-200 rounded p-1 focus:border-brand-orange bg-white"
                                value={newOS.quantity_unit}
                                onChange={(e) => setNewOS({...newOS, quantity_unit: Number(e.target.value)})}
                              >
                                <option value={0}>Unit</option>
                                {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                              </select>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <input type="number" className="w-16 text-xs border border-gray-200 rounded p-1.5 text-right" value={newOS.quantity} onChange={(e) => setNewOS({...newOS, quantity: Number(e.target.value)})} />
                        </td>
                        <td className="px-3 py-3 align-top">
                          <input type="number" className="w-20 text-xs border border-gray-200 rounded p-1.5 text-right" value={newOS.rate} onChange={(e) => setNewOS({...newOS, rate: Number(e.target.value)})} />
                        </td>
                        <td className="px-3 py-3 align-top">
                          <input type="number" className="w-24 text-xs border border-gray-200 rounded p-1.5 text-right font-bold text-brand-orange" value={newOS.amount} onChange={(e) => setNewOS({...newOS, amount: Number(e.target.value)})} />
                        </td>
                        <td className="px-3 py-3 text-center align-top">
                          <button onClick={handleAddOrderService} className="p-2 bg-brand-orange text-white rounded-lg hover:bg-brand-orange-hover shadow-sm"><Plus size={16} /></button>
                        </td>
                      </tr>
                      {/* Existing Services */}
                      {orderServices.map((os) => (
                        <tr key={os.id} className="group">
                          <td className="px-3 py-3">
                            <p className="font-bold text-gray-900">{os.service_name}</p>
                            {os.description && <p className="text-xs text-gray-500 mt-0.5">{os.description}</p>}
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">
                                {os.pricing_type === 1 ? 'Flat' : 'Service'}
                              </span>
                              <span className="text-[10px] text-gray-400 font-medium">{os.unit_name}</span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right text-gray-600 font-medium">{os.quantity}</td>
                          <td className="px-3 py-3 text-right text-gray-600">₹{os.rate}</td>
                          <td className="px-3 py-3 text-right font-bold text-gray-900">₹{os.amount}</td>
                          <td className="px-3 py-3 text-center">
                            <button onClick={() => handleDeleteOrderService(os.id)} className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors opacity-0 group-hover:opacity-100">
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* Payments Received */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <CreditCard className="w-5 h-5 text-slate-600" />
                <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">Payments Received</h3>
              </div>
              
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm min-w-[700px]">
                    <thead className="bg-gray-50 border-b border-gray-200 text-gray-500">
                      <tr>
                        <th className="px-3 py-2 font-medium">Date / Receiver</th>
                        <th className="px-3 py-2 font-medium">Description</th>
                        <th className="px-3 py-2 font-medium text-right">Amount</th>
                        <th className="px-3 py-2 font-medium text-center">Act</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {/* Entry Row */}
                      <tr className="bg-emerald-50/50">
                        <td className="px-3 py-3">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <CalendarIcon size={12} className="text-gray-400" />
                              <input 
                                type="date" 
                                className="text-xs border border-gray-200 rounded p-1 focus:border-emerald-500 bg-white"
                                value={newPayment.date}
                                onChange={(e) => setNewPayment({...newPayment, date: e.target.value})}
                              />
                            </div>
                            <select 
                              className="w-full text-xs border border-gray-200 rounded p-1.5 focus:border-emerald-500 bg-white"
                              value={newPayment.received_by}
                              onChange={(e) => setNewPayment({...newPayment, received_by: Number(e.target.value)})}
                            >
                              <option value={0}>Received By...</option>
                              {users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                            </select>
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <textarea 
                            placeholder="Payment details..." 
                            className="w-full text-xs border border-gray-200 rounded p-1.5 focus:border-emerald-500 bg-white h-16 resize-none"
                            value={newPayment.description}
                            onChange={(e) => setNewPayment({...newPayment, description: e.target.value})}
                          />
                        </td>
                        <td className="px-3 py-3 align-top">
                          <input 
                            ref={paymentAmountRef}
                            type="number" 
                            className="w-24 text-xs border border-gray-200 rounded p-1.5 text-right font-bold text-emerald-600" 
                            value={newPayment.amount || ''} 
                            onChange={(e) => setNewPayment({...newPayment, amount: Number(e.target.value)})} 
                          />
                        </td>
                        <td className="px-3 py-3 text-center align-top">
                          <button onClick={handleAddPayment} className="p-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shadow-sm"><Plus size={16} /></button>
                        </td>
                      </tr>
                      {/* Existing Payments */}
                      {orderPayments.map((p) => (
                        <tr key={p.id} className="group">
                          <td className="px-3 py-3">
                            <p className="font-bold text-gray-900">{format(new Date(p.date), 'MMM d, yyyy')}</p>
                            <p className="text-[10px] text-gray-500 uppercase font-bold tracking-wider mt-0.5">By: {p.received_by_name}</p>
                          </td>
                          <td className="px-3 py-3 text-gray-600 italic text-xs">{p.description || '-'}</td>
                          <td className="px-3 py-3 text-right font-bold text-emerald-600">{formatCurrency(p.amount)}</td>
                          <td className="px-3 py-3 text-center">
                            <button onClick={() => handleDeletePayment(p.id)} className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors opacity-0 group-hover:opacity-100">
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </div>

          {/* Details Section */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Settings className="w-5 h-5 text-slate-600" />
              <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">Order Settings</h3>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 space-y-6 shadow-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Order Status</label>
                  <select 
                    className="w-full text-sm border border-gray-200 rounded-lg p-2.5 font-bold text-white shadow-sm"
                    style={{ backgroundColor: statuses.find(s => s.id === order.status_id)?.color || '#9ca3af' }}
                    value={order.status_id}
                    onChange={(e) => handleUpdateStatus(Number(e.target.value))}
                  >
                    {statuses.map(s => <option key={s.id} value={s.id} style={{ backgroundColor: '#fff', color: '#000' }}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Design Value</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
                    <input type="number" step="0.01" className="w-full text-sm border border-gray-200 rounded-lg p-2.5 pl-7" value={order.design_value || 0} onChange={async (e) => await api.updateOrder(order.id, { design_value: Number(e.target.value) })} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Due Date</label>
                  <input type="date" className="w-full text-sm border border-gray-200 rounded-lg p-2.5" value={order.due_date ? order.due_date.split('T')[0] : ''} onChange={async (e) => await api.updateOrder(order.id, { due_date: new Date(e.target.value).toISOString() })} />
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="p-6 bg-white border-t border-gray-100 shrink-0 shadow-[0_-4px_20px_rgba(0,0,0,0.03)]">
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Services</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(totalServicesAmount)}</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Paid</span>
              <span className="text-lg font-bold text-emerald-600">{formatCurrency(totalPaymentsAmount)}</span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Balance Due</span>
              <span className={`text-2xl font-black ${balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>{formatCurrency(balance)}</span>
            </div>
          </div>
          <button onClick={onClose} className="w-full py-3.5 bg-gray-900 hover:bg-black text-white rounded-2xl font-bold transition-all shadow-lg active:scale-[0.98]">Close Order Details</button>
        </div>
      </motion.div>
    </>
  );
}
