import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Order, Client, OrderStatus, Service, QuantityUnit, Payment, User, OrderService } from '../types';
import { X, Receipt, Plus, UserPlus, Trash2, CreditCard, Calendar as CalendarIcon, Search, Check, Pencil } from 'lucide-react';
import { motion } from 'motion/react';
import { api } from '../services/api';
import { format } from 'date-fns';
import { computeOrderBalance, computeOrderTotals, computeServiceValues } from '../lib/orderCalculations';

interface OrderDrawerProps {
  order?: Order;
  mode: 'edit' | 'create';
  shop_no: number;
  onClose: () => void;
  onUpdate: (message: string) => void;
  onUpdateOrder: (order: Order) => void;
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount);
};

export function OrderDrawer({ order, mode, shop_no, onClose, onUpdate, onUpdateOrder }: OrderDrawerProps) {
  const [clients, setClients] = useState<Client[]>([]);
  const [statuses, setStatuses] = useState<OrderStatus[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [units, setUnits] = useState<QuantityUnit[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [orderServices, setOrderServices] = useState<OrderService[]>([]);
  const [orderPayments, setOrderPayments] = useState<Payment[]>([]);
  
  const [isQuickAddClient, setIsQuickAddClient] = useState(false);
  const [newClient, setNewClient] = useState({ full_name: '', phone: '', organisation: '', email: '' });

  const [newOS, setNewOS] = useState({
    services_id: 0,
    quantity: 0,
    rate: 0,
    quantity_unit: 0,
    description: '',
    amount: 0,
    pricing_type: 1, // 1: Service Based, 2: Flat Amount
    team_member: '',
    design_value: 0
  });

  const [editingOSId, setEditingOSId] = useState<number | null>(null);
  const [editingOS, setEditingOS] = useState({
    services_id: 0,
    quantity: 0,
    rate: 0,
    quantity_unit: 0,
    description: '',
    amount: 0,
    pricing_type: 1,
    team_member: '',
    design_value: 0
  });

  // The DB column is `client` (not `client_id`). After enrichment in App.tsx the
  // `client` field becomes the full object, so we derive the ID from all shapes.
  const resolveClientId = (o: any): number => {
    if (!o) return 0;
    if (o.client_id && Number(o.client_id) > 0) return Number(o.client_id);
    if (o.client_data?.id) return Number(o.client_data.id);
    if (typeof o.client === 'number' && o.client > 0) return o.client;
    if (o.client?.id) return Number(o.client.id);
    return 0;
  };

  const [orderForm, setOrderForm] = useState({
    client_id: resolveClientId(order),
    status_id: order?.status_id || (order as any)?.overall_order_status || 0,
    due_date: order?.due_date ? order.due_date.split('T')[0] : format(new Date(), 'yyyy-MM-dd'),
    design_value: order?.design_value || 0,
    assigned_to: (order as any)?.assigned_to || 0,
    amount: order?.amount || 0,
    advance: order?.advance || 0,
    balance: order?.balance || 0,
    shop_no: order?.shop_no || shop_no,
    order_date: order?.order_date || new Date().toISOString()
  });

  const [savedOrder, setSavedOrder] = useState<Order | undefined>(order);
  const isCreatingOrder = useRef(false);
  const [isCreatingOrderState, setIsCreatingOrderState] = useState(false); // mirrors ref for button UI
  const [activeStep, setActiveStep] = useState<number>(1);
  const [isOrderDetailsSaved, setIsOrderDetailsSaved] = useState<boolean>(Boolean(order?.id));
  const [isServicesSaved, setIsServicesSaved] = useState<boolean>(Boolean(order?.id));

  const [draftOrderServices, setDraftOrderServices] = useState<OrderService[]>([]);
  const [draftPayments, setDraftPayments] = useState<Payment[]>([]);
  const nextLocalId = useRef(-1);
  const [isQuickAddServiceOpen, setIsQuickAddServiceOpen] = useState(false);
  const serviceSelectRef = useRef<HTMLSelectElement>(null);
  const [quickService, setQuickService] = useState<Partial<Service>>({
    name: '',
    rate: 0,
    unit: 0
  });
  const [clientFilter, setClientFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [rateSuggestion, setRateSuggestion] = useState<number | null>(null);

  // Payment CRUD state
  const [isAddingPayment, setIsAddingPayment] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [newPayment, setNewPayment] = useState({
    amount: 0,
    date: format(new Date(), 'yyyy-MM-dd'),
    received_by: 0,
    description: ''
  });

  // Searchable Client logic
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [showServiceDropdown, setShowServiceDropdown] = useState(false);
  const clientSearchRef = useRef<HTMLDivElement>(null);
  const serviceSearchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (clientSearchRef.current && !clientSearchRef.current.contains(event.target as Node)) {
        setShowClientDropdown(false);
      }
      if (serviceSearchRef.current && !serviceSearchRef.current.contains(event.target as Node)) {
        setShowServiceDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchOrderData = useCallback(async () => {
    const currentOrderId = savedOrder?.id || order?.id;
    if (!currentOrderId) return;
    try {
      const [os, op] = await Promise.all([
        api.getOrderServices(currentOrderId),
        api.getOrderPayments(currentOrderId)
      ]);
      setOrderServices(Array.isArray(os) ? os : []);
      setOrderPayments(Array.isArray(op) ? op : []);
    } catch (error) {
      console.error("Failed to fetch order data:", error);
      setOrderServices([]);
      setOrderPayments([]);
    }
  }, [order, savedOrder]);

  useEffect(() => {
    const fetchData = async () => {
      const [c, s, sv, u, us] = await Promise.all([
        api.getClients('', 1, true), 
        api.getStatuses(),
        api.getServices('', 1, true),
        api.getUnits(),
        api.getUsers()
      ]);
      setClients(Array.isArray(c?.data) ? c.data : (Array.isArray(c) ? c : []));
      setStatuses(Array.isArray(s) ? s : []);
      setServices(Array.isArray(sv?.data) ? sv.data : (Array.isArray(sv) ? sv : []));
      setUnits(Array.isArray(u) ? u : []);
      setUsers(Array.isArray(us) ? us : []);
    };
    fetchData();
    fetchOrderData();
  }, [fetchOrderData]);

  useEffect(() => {
    const resolvedClientId = resolveClientId(order);
    setOrderForm(prev => ({
      ...prev,
      client_id: resolvedClientId,
      status_id: order?.status_id || (order as any)?.overall_order_status || statuses[0]?.id || prev.status_id,
      due_date: order?.due_date ? order?.due_date.split('T')[0] : format(new Date(), 'yyyy-MM-dd'),
      design_value: order?.design_value || 0,
      assigned_to: (order as any)?.assigned_to || 0,
      amount: order?.amount || 0,
      advance: order?.advance || 0,
      balance: order?.balance || 0,
      shop_no: order?.shop_no || shop_no,
      order_date: order?.order_date || new Date().toISOString()
    }));

    if (order && clients.length > 0) {
      const c = clients.find(cl => cl.id === resolvedClientId);
      if (c) {
        setClientFilter(c.organisation || c.full_name);
      }
    }

    setSavedOrder(order);
    setIsOrderDetailsSaved(Boolean(order?.id));
    setIsServicesSaved(Boolean(order?.id));
    setActiveStep(order?.id ? 3 : 1); // For existing orders, show all steps; for new, start at step 1

    if (mode === 'create') {
      setDraftOrderServices([]);
      setDraftPayments([]);
    }
  }, [order, statuses, mode, clients]);

  const handleAddOrderService = async () => {
    if (!newOS.services_id) return;
    
    // $model logic: Sync Unit and Rate to mii_services if master is empty
    const payload = { ...newOS };
    const s = services.find(sv => sv.id === payload.services_id);
    
    // Allow updating master only if payload values are valid (>0) and master is currently null/undefined
    if (s && ((payload.quantity_unit > 0 && !s.unit) || (payload.rate > 0 && !s.rate))) {
      const updatedMaster = { ...s, unit: s.unit || payload.quantity_unit, rate: s.rate || payload.rate };
      await api.updateService(s.id, updatedMaster);
    }

    const selectedService = services.find(s => s.id === payload.services_id);
    const unitName = units.find(u => u.id === payload.quantity_unit)?.name || '';

    const effectiveId = savedOrder?.id || order?.id;
    if (effectiveId) {
      await api.addOrderService(effectiveId, payload);
      onUpdate(`Service added to order`);
      fetchOrderData();
    } else {
      setDraftOrderServices(prev => [
        ...prev,
        {
          id: nextLocalId.current--,
          created_at: new Date().toISOString(),
          orders_id: 0,
          services_id: payload.services_id,
          quantity: payload.quantity,
          rate: payload.rate,
          quantity_unit: payload.quantity_unit,
          description: payload.description,
          amount: payload.amount,
          pricing_type: payload.pricing_type,
          service_name: selectedService?.name,
          unit_name: unitName
        }
      ]);
      onUpdate(`Service added (create the order first to persist)`);
    }

    setNewOS({
      services_id: 0,
      quantity: 1,
      rate: 0,
      quantity_unit: 0,
      description: '',
      amount: 0,
      pricing_type: 1,
      team_member: '',
      design_value: 0
    });
    setRateSuggestion(null);
    setServiceFilter('');
    serviceSelectRef.current?.focus();
  };

  const handleDeleteOrderService = async (id: number) => {
    if (id < 0) {
      setDraftOrderServices(prev => prev.filter(item => item.id !== id));
      onUpdate(`Service removed`);
      return;
    }
    await api.deleteOrderService(id);
    onUpdate(`Service removed`);
    fetchOrderData();
  };

  const handleUpdateOrderService = async () => {
    if (!editingOSId) return;
    
    if (editingOSId < 0) {
      setDraftOrderServices(prev => prev.map(item =>
        item.id === editingOSId ? { ...item, ...editingOS, service_name: services.find(s => s.id === editingOS.services_id)?.name } : item
      ));
      onUpdate(`Service updated`);
    } else {
      await api.updateOrderService(editingOSId, editingOS);
      onUpdate(`Service updated`);
      fetchOrderData();
    }
    setEditingOSId(null);
  };

  const handleStartEditOS = (os: OrderService) => {
    setEditingOSId(os.id);
    setEditingOS({
      services_id: os.services_id,
      quantity: os.quantity,
      rate: os.rate,
      quantity_unit: os.quantity_unit,
      description: os.description || '',
      amount: os.amount,
      pricing_type: os.pricing_type,
      team_member: (os as any).team_member || '',
      design_value: (os as any).design_value || 0
    });
    // Sync the filter text for the searchable input
    setServiceFilter(os.service_details?.name || os.service_name || '');
  };


  const handleDeletePayment = async (id: number) => {
    if (id < 0) {
      setDraftPayments(prev => prev.filter(item => item.id !== id));
      onUpdate(`Payment removed`);
      return;
    }
    await api.deletePayment(id);
    onUpdate(`Payment removed`);
    fetchOrderData();
  };

  const handleAddPayment = async () => {
    if (!newPayment.amount || !newPayment.received_by) return;

    const paymentData = {
      order_id: savedOrder?.id || order?.id || 0,
      amount: newPayment.amount,
      date: new Date(newPayment.date).toISOString(),
      received_by: newPayment.received_by,
      description: newPayment.description
    };

    const effectivePmtId = savedOrder?.id || order?.id;
    if (effectivePmtId) {
      await api.addPayment({ ...paymentData, order_id: effectivePmtId });
      onUpdate(`Payment added`);
      fetchOrderData();
    } else {
      setDraftPayments(prev => [
        ...prev,
        {
          id: nextLocalId.current--,
          created_at: new Date().toISOString(),
          order: 0,
          amount: paymentData.amount,
          date: paymentData.date,
          received_by: paymentData.received_by,
          description: paymentData.description,
          received_by_name: users.find(u => u.id === paymentData.received_by)?.full_name
        }
      ]);
      onUpdate(`Payment added (create the order first to persist)`);
    }

    setNewPayment({
      amount: 0,
      date: format(new Date(), 'yyyy-MM-dd'),
      received_by: 0,
      description: ''
    });
    setIsAddingPayment(false);
  };

  const handleEditPayment = async () => {
    if (!editingPayment || !editingPayment.amount || !editingPayment.received_by) return;

    const paymentData = {
      amount: editingPayment.amount,
      date: new Date(editingPayment.date).toISOString(),
      received_by: editingPayment.received_by,
      description: editingPayment.description
    };

    if (editingPayment.id < 0) {
      setDraftPayments(prev => prev.map(p =>
        p.id === editingPayment.id ? { ...p, ...paymentData, received_by_name: users.find(u => u.id === paymentData.received_by)?.full_name } : p
      ));
      onUpdate(`Payment updated`);
    } else {
      await api.updatePayment(editingPayment.id, paymentData);
      onUpdate(`Payment updated`);
      fetchOrderData();
    }

    setEditingPayment(null);
  };

  const handleQuickAddClient = async () => {
    if (!newClient.organisation) return;
    try {
      const res = await api.addClient(newClient);
      setOrderForm(prev => ({ ...prev, client_id: res.id }));
      setClientFilter(newClient.organisation || newClient.full_name);
      onUpdate(`Client created and selected`);
      setIsQuickAddClient(false);
      setNewClient({ full_name: '', phone: '', organisation: '', email: '' });
    } catch (error: any) {
      console.error('Quick add client error:', error);
      onUpdate(`Failed to add client: ${error.message}`);
    }
  };

  const handleClientKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const filtered = clients.filter(c => {
        const query = clientFilter.toLowerCase();
        return [c.full_name, c.organisation, c.email, c.phone]
          .filter(Boolean)
          .some(field => field.toLowerCase().includes(query));
      });

      if (filtered.length === 0 || (filtered.length > 0 && clientFilter.trim() !== "")) {
        // If no direct match or user wants to add new
        setNewClient(prev => ({ ...prev, organisation: clientFilter }));
        setIsQuickAddClient(true);
        setShowClientDropdown(false);
      }
    }
  };

  const handleServiceKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const filtered = services.filter(s => 
        s.name.toLowerCase().includes(serviceFilter.toLowerCase())
      );

      // If no exact match or user wants to add new based on search
      if (filtered.length === 0 || (filtered.length > 0 && serviceFilter.trim() !== "")) {
        setQuickService(prev => ({ 
          ...prev, 
          name: serviceFilter 
        }));
        setIsQuickAddServiceOpen(true);
        setShowServiceDropdown(false);
      }
    }
  };

  const handleUpdateStatus = async (statusId: number) => {
    setOrderForm(prev => ({ ...prev, status_id: statusId }));
  };

  const handleCreateOrder = async () => {
    if (!orderForm.client_id) { onUpdate('Please select a client first.'); return; }
    if (!orderForm.assigned_to || orderForm.assigned_to === 0) {
      onUpdate('Please assign a team member to this order.');
      return;
    }
    // Double-guard: ref (sync) + state (UI) both block re-entry
    if (savedOrder?.id || isCreatingOrder.current) return;
    isCreatingOrder.current = true;
    setIsCreatingOrderState(true);
    try {
      // Explicit payload — never include id, never include relation aliases
      const payload = {
        client_id: orderForm.client_id,
        status_id: orderForm.status_id || statuses[0]?.id || 0,
        due_date: new Date(orderForm.due_date).toISOString(),
        design_value: orderForm.design_value,
        assigned_to: orderForm.assigned_to || null,
        amount: 0,
        advance: 0,
        balance: 0,
        shop_no: orderForm.shop_no,
        order_date: new Date().toISOString()
      };
      const res = await api.addOrder(payload);
      if (!res?.id) throw new Error('Server did not return an order ID.');
      const newOrder = { ...payload, id: res.id } as any;
      setSavedOrder(newOrder);
      setIsOrderDetailsSaved(true);
      onUpdate(`Order #${res.id} created! Add services and payments below.`);
      onUpdateOrder(newOrder);
      fetchOrderData();
    } catch (e: any) {
      const isDupeKey = e?.code === '23505' || e?.message?.includes('duplicate key');
      onUpdate(isDupeKey
        ? 'Create Order failed due to a sequence conflict. Please try again — it auto-fixes on retry.'
        : 'Failed to create order: ' + (e?.message || 'Unknown error'));
    } finally {
      isCreatingOrder.current = false;
      setIsCreatingOrderState(false);
    }
  };

  const handleSaveCompleteOrder = async () => {
    if (!orderForm.client_id) { onUpdate('Please select a client.'); return; }
    if (!orderForm.assigned_to || orderForm.assigned_to === 0) {
      onUpdate('Please assign a team member.');
      return;
    }
    try {
      const effectiveId = savedOrder?.id || order?.id;

      if (!effectiveId) {
        onUpdate('Please create the order first using the "Create Order" button.');
        return;
      }

      // Update order-level fields
      await api.updateOrder(effectiveId, {
        client_id: orderForm.client_id,
        status_id: orderForm.status_id,
        due_date: new Date(orderForm.due_date).toISOString(),
        design_value: orderForm.design_value,
        assigned_to: orderForm.assigned_to || null
      });

      // Flush any remaining draft services
      for (const service of draftOrderServices) {
        await api.addOrderService(effectiveId, {
          services_id: service.services_id,
          quantity: service.quantity,
          rate: service.rate,
          quantity_unit: service.quantity_unit,
          description: service.description,
          amount: service.amount,
          pricing_type: service.pricing_type
        });
      }
      if (draftOrderServices.length > 0) setDraftOrderServices([]);

      // Flush any remaining draft payments
      for (const payment of draftPayments) {
        await api.addPayment({
          order_id: effectiveId,
          amount: payment.amount,
          date: payment.date,
          received_by: payment.received_by,
          description: payment.description
        });
      }
      if (draftPayments.length > 0) setDraftPayments([]);

      // Recalculate totals
      const [svcs, pmts] = await Promise.all([
        api.getOrderServices(effectiveId),
        api.getOrderPayments(effectiveId)
      ]);
      const totalSvcs = computeOrderTotals(svcs);
      const totalPmts = computeOrderTotals(pmts);
      await api.updateOrder(effectiveId, {
        amount: totalSvcs,
        advance: totalPmts,
        balance: computeOrderBalance(totalSvcs, totalPmts)
      });

      onUpdate('Order saved successfully.');
      onClose();
    } catch (error) {
      console.error('Error saving order:', error);
      onUpdate('Error saving order. Please try again.');
    }
  };

  const handleSaveStep = () => {
    return handleSaveCompleteOrder();
  };

  const effectiveOrderId = savedOrder?.id || order?.id;
  const displayedOrderServices = effectiveOrderId ? orderServices : draftOrderServices;
  const displayedOrderPayments = effectiveOrderId ? orderPayments : draftPayments;

  const totalServicesAmount = computeOrderTotals(Array.isArray(displayedOrderServices) ? displayedOrderServices : []);
  const totalPaymentsAmount = computeOrderTotals(Array.isArray(displayedOrderPayments) ? displayedOrderPayments : []);
  const balance = computeOrderBalance(totalServicesAmount, totalPaymentsAmount);

  const filteredClientsList = Array.isArray(clients) ? clients.filter(c => {
    const query = clientFilter.toLowerCase();
    if (!query) return true;
    return [c.full_name, c.organisation, c.email, c.phone]
      .filter(Boolean)
      .some(field => field.toLowerCase().includes(query));
  }) : [];

  const filteredServicesList = Array.isArray(services) ? services.filter(s => {
    const query = serviceFilter.toLowerCase();
    if (!query) return true;
    return s.name.toLowerCase().includes(query);
  }) : [];

  const formatOrderService = (os: OrderService) => {
    const serviceName = os.service_details?.name || os.service_name || 'Service';
    const unitName = os.unit_details?.name || os.unit_name || units.find(u => u.id === os.quantity_unit)?.name || '';
    return { serviceName, unitName };
  };

  const getComputedServiceValues = (os: typeof newOS) =>
    computeServiceValues(os, services.find(s => s.id === os.services_id)?.rate);

  // Pricing logic for UI preview based on specific breakdown rules
  useEffect(() => {
    if (!newOS.services_id) return;
    
    const serviceMaster = services.find(s => s.id === newOS.services_id);
    const masterRate = serviceMaster?.rate || 0;
    
    const currentRate = Number(newOS.rate) || 0;
    const currentAmount = Number(newOS.amount) || 0;
    const qty = Number(newOS.quantity) || 0;

    let finalRate = currentRate;
    let finalAmount = currentAmount;

    if (Number(newOS.pricing_type) === 1) { // SERVICE BASED
      // Always recalculate amount based on Rate * Qty
      finalRate = currentRate;
      finalAmount = Number((finalRate * qty).toFixed(2));
    } else if (Number(newOS.pricing_type) === 2) { // FLAT AMOUNT
      // If rate is missing/0 and amount/qty are there, compute rate
      if (currentRate === 0 && currentAmount !== 0 && qty !== 0) {
        finalRate = Number((currentAmount / qty).toFixed(2));
      }
    }

    if (finalRate !== newOS.rate || finalAmount !== newOS.amount) {
      setNewOS(prev => ({ ...prev, rate: finalRate, amount: finalAmount }));
    }
  }, [newOS.services_id, newOS.pricing_type, newOS.quantity, newOS.rate, newOS.amount, services]);

  // Pricing logic for Editing mode
  useEffect(() => {
    if (!editingOSId) return;
    const currentRate = Number(editingOS.rate) || 0;
    const currentAmount = Number(editingOS.amount) || 0;
    const qty = Number(editingOS.quantity) || 0;

    let finalRate = currentRate;
    let finalAmount = currentAmount;

    if (Number(editingOS.pricing_type) === 1) {
      finalAmount = Number((finalRate * qty).toFixed(2));
    } else if (Number(editingOS.pricing_type) === 2) {
      if (currentRate === 0 && currentAmount !== 0 && qty !== 0) {
        finalRate = Number((currentAmount / qty).toFixed(2));
      }
    }

    if (finalRate !== editingOS.rate || finalAmount !== editingOS.amount) {
      setEditingOS(prev => ({ ...prev, rate: finalRate, amount: finalAmount }));
    }
  }, [editingOSId, editingOS.pricing_type, editingOS.quantity, editingOS.rate, editingOS.amount]);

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
            <h2 className="text-lg font-semibold text-gray-900">{mode === 'create' ? 'New Order' : `Order #${order?.id}`}</h2>
            <p className="text-sm text-gray-500">
              {Array.isArray(clients) 
                ? (clients.find(c => c.id === orderForm.client_id)?.organisation || 
                   clients.find(c => c.id === orderForm.client_id)?.full_name || 
                   'Client, services and payments')
                : 'Client, services and payments'}
            </p>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-8">
          {/* Order Details */}
          <section className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm">
            <div className="mb-5">
              <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">Order Details</h3>
              <p className="text-xs text-gray-500">Basic order information and client details.</p>
            </div>

            <div className="grid gap-4">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400">Search or Select Client</label>
                  <div className="flex items-center gap-2 relative" ref={clientSearchRef}>
                    <div className="relative flex-1">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                        <Search className="w-4 h-4" />
                      </div>
                      <input 
                        type="text"
                        placeholder="Type client name... (Press Enter to Quick Add)"
                        className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange transition-all outline-none"
                        value={clientFilter}
                        onFocus={() => setShowClientDropdown(true)}
                        onChange={(e) => {
                          setClientFilter(e.target.value);
                          setShowClientDropdown(true);
                        }}
                        onKeyDown={handleClientKeyDown}
                      />
                      
                      {showClientDropdown && (
                        <div 
                          className="absolute z-[60] left-0 right-0 mt-2 bg-white border border-gray-100 rounded-2xl shadow-2xl max-h-[300px] overflow-y-auto overflow-x-hidden py-2"
                        >
                          {filteredClientsList.length > 0 ? (
                            filteredClientsList.map(c => (
                              <button
                                key={c.id}
                                onClick={() => {
                                  setOrderForm({ ...orderForm, client_id: c.id });
                                  setClientFilter(c.organisation || c.full_name);
                                  setShowClientDropdown(false);
                                }}
                                className={`w-full text-left px-4 py-3 hover:bg-orange-50 transition-colors flex items-center justify-between group ${orderForm.client_id === c.id ? 'bg-orange-50/50' : ''}`}
                              >
                                <div>
                                  <p className="font-bold text-gray-900 text-sm group-hover:text-brand-orange transition-colors">
                                    {c.full_name}
                                  </p>
                                  <p className="text-xs text-gray-500">{c.organisation || 'Personal'} • {c.phone || 'No Phone'}</p>
                                </div>
                                {orderForm.client_id === c.id && <Check className="w-4 h-4 text-brand-orange" />}
                              </button>
                            ))
                          ) : (
                            <div className="px-4 py-6 text-center">
                              <p className="text-sm text-gray-500 mb-2">No clients found matching "{clientFilter}"</p>
                              <p className="text-xs font-bold text-brand-orange">Press Enter to Quick Add</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <button 
                      onClick={() => setIsQuickAddClient(!isQuickAddClient)}
                      className={`p-3 rounded-xl transition-all shadow-sm ${isQuickAddClient ? 'bg-brand-orange text-white' : 'bg-brand-orange-light/30 text-brand-orange hover:bg-brand-orange/10'}`}
                      title="Quick Add Client"
                      >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Status</label>
                    <select
                      aria-label="Select order status"
                      className="w-full text-sm border border-gray-200 rounded-lg p-3 bg-white"
                      value={orderForm.status_id}
                      onChange={(e) => handleUpdateStatus(Number(e.target.value))}
                    >
                      {Array.isArray(statuses) && statuses.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Due Date</label>
                    <input
                      type="date"
                      aria-label="Order due date"
                      className="w-full text-sm border border-gray-200 rounded-lg p-3 bg-white"
                      value={orderForm.due_date}
                      onChange={(e) => setOrderForm({ ...orderForm, due_date: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Design Value</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        aria-label="Order design value"
                        className="w-full text-sm border border-gray-200 rounded-lg p-3 pl-10 bg-white"
                        value={orderForm.design_value}
                        onChange={(e) => setOrderForm({ ...orderForm, design_value: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Team Member</label>
                    <select
                      aria-label="Assign team member"
                      className="w-full text-sm border border-gray-200 rounded-lg p-3 bg-white"
                      value={orderForm.assigned_to}
                      onChange={(e) => setOrderForm({ ...orderForm, assigned_to: Number(e.target.value) })}
                    >
                      <option value={0}>Select Member</option>
                      {Array.isArray(users) && users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {isQuickAddClient && (
                <div className="bg-slate-50 border border-brand-orange/20 rounded-3xl p-4 grid gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                        aria-label="Quick client organisation"
                        placeholder="Organisation Name*"
                      className="text-sm border border-gray-200 rounded-lg p-3"
                        value={newClient.organisation}
                        onChange={(e) => setNewClient({ ...newClient, organisation: e.target.value })}
                    />
                    <input
                      type="text"
                      aria-label="Quick client phone"
                      placeholder="Phone"
                      className="text-sm border border-gray-200 rounded-lg p-3"
                      value={newClient.phone}
                      onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                        aria-label="Quick client full name"
                        placeholder="Contact Person"
                      className="text-sm border border-gray-200 rounded-lg p-3"
                        value={newClient.full_name}
                        onChange={(e) => setNewClient({ ...newClient, full_name: e.target.value })}
                    />
                    <input
                      type="email"
                      aria-label="Quick client email"
                      placeholder="Email"
                      className="text-sm border border-gray-200 rounded-lg p-3"
                      value={newClient.email}
                      onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
                    />
                  </div>
                  <button
                    onClick={handleQuickAddClient}
                    aria-label="Save quick client"
                      className="w-full py-3 bg-brand-orange text-white rounded-xl text-sm font-bold hover:bg-brand-orange-hover shadow-lg"
                  >
                      Create & Select Client
                  </button>
                </div>
              )}
            </div>

            {mode === 'create' && (
              <div className="mt-5 flex items-center justify-between pt-4 border-t border-gray-100">
                {savedOrder?.id ? (
                  <div className="flex items-center gap-2 text-emerald-600 text-sm font-semibold">
                    <Check className="w-4 h-4" />
                    Order #{savedOrder.id} created — add services &amp; payments below
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    <button
                      onClick={handleCreateOrder}
                      disabled={!orderForm.client_id || !orderForm.assigned_to || isCreatingOrderState}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-brand-orange text-white rounded-2xl font-bold text-sm hover:bg-brand-orange-hover shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
                    >
                      <Plus size={16} />
                      {isCreatingOrderState ? 'Creating…' : 'Create Order'}
                    </button>
                    {(!orderForm.client_id || !orderForm.assigned_to) && (
                      <p className="text-[11px] text-amber-600 font-medium">
                        {!orderForm.client_id ? 'Select a client' : 'Select a team member'} to continue
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 gap-8">
            {/* Service Breakdown */}
            <section>
              <div className="flex flex-col lg:flex-row lg:items-start justify-between mb-4 gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">Service Breakdown</h3>
                  <p className="text-xs text-gray-500">Add services and quantities for this order.</p>
                </div>
                <button
                  onClick={editingOSId ? handleUpdateOrderService : handleAddOrderService}
                  disabled={!editingOSId && !newOS.services_id}
                  aria-label={editingOSId ? 'Update service line' : 'Create service line'}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-brand-orange text-white rounded-xl text-xs font-bold hover:bg-brand-orange-hover shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Plus size={14} />
                  {editingOSId ? 'Update' : 'Create'}
                </button>
              </div>
              
              {mode === 'create' && !effectiveOrderId && (
                <div className="mb-4 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700 font-medium">
                  Create the order above first — services will be saved directly once the order exists.
                </div>
              )}

              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm min-w-[600px]">
                    <thead className="bg-gray-50 border-b border-gray-200 text-gray-500">
                      <tr>
                        <th className="px-2 sm:px-4 py-3 font-medium w-1/2 min-w-[200px]">Service / Description</th>
                        <th className="px-2 sm:px-4 py-3 font-medium text-center w-1/6 min-w-[80px]">Qty</th>
                        <th className="px-2 sm:px-4 py-3 font-medium text-center w-1/6 min-w-[80px]">Rate</th>
                        <th className="px-2 sm:px-4 py-3 font-medium text-center w-1/6 min-w-[100px]">Amount</th>
                        <th className="px-2 sm:px-4 py-3 font-medium text-center w-1/12 min-w-[60px]">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {/* Entry Row */}
                      <tr className="bg-orange-50/50">
                        <td className="px-2 sm:px-4 py-4 w-1/2">
                          <div className="space-y-3" ref={serviceSearchRef}>
                            <div className="flex flex-col gap-2 w-full relative">
                              <div className="flex items-center gap-2">
                                <div className="relative flex-1">
                                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400">
                                    <Search className="w-3.5 h-3.5" />
                                  </div>
                                  <input
                                    type="text"
                                    placeholder="Search service... (Enter to Add)"
                                    className="w-full pl-8 pr-3 py-2 text-xs border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-brand-orange/20 focus:border-brand-orange outline-none transition-all"
                                    value={serviceFilter}
                                    onFocus={() => setShowServiceDropdown(true)}
                                    onChange={(e) => {
                                      setServiceFilter(e.target.value);
                                      setShowServiceDropdown(true);
                                    }}
                                    onKeyDown={handleServiceKeyDown}
                                  />

                                  {showServiceDropdown && (
                                    <div className="absolute z-[70] left-0 right-0 mt-1 bg-white border border-gray-100 rounded-xl shadow-2xl max-h-[250px] overflow-y-auto py-1">
                                      {filteredServicesList.length > 0 ? (
                                        filteredServicesList.map(s => (
                                          <button
                                            key={s.id}
                                            onClick={() => {
                                              setNewOS({
                                                ...newOS,
                                                services_id: s.id,
                                                quantity_unit: s.unit || 0,
                                                quantity: 0,
                                                rate: 0,
                                                amount: 0
                                              });
                                              setServiceFilter(s.name);
                                              setShowServiceDropdown(false);
                                              setRateSuggestion(null);
                                              api.getServiceLastRate(s.id).then(lastRate => {
                                                if (lastRate !== null && lastRate > 0) {
                                                  setRateSuggestion(lastRate);
                                                }
                                              });
                                            }}
                                            className={`w-full text-left px-3 py-2.5 hover:bg-orange-50 transition-colors flex items-center justify-between group ${newOS.services_id === s.id ? 'bg-orange-50/50' : ''}`}
                                          >
                                            <div>
                                              <p className="font-bold text-gray-900 text-xs group-hover:text-brand-orange">
                                                {s.name}
                                              </p>
                                              <p className="text-[10px] text-gray-500">Rate: ₹{s.rate} • {units.find(u => u.id === s.unit)?.name || 'unit'}</p>
                                            </div>
                                            {newOS.services_id === s.id && <Check className="w-3 h-3 text-brand-orange" />}
                                          </button>
                                        ))
                                      ) : (
                                        <div className="px-3 py-4 text-center">
                                          <p className="text-[11px] text-gray-500 mb-1">No services found</p>
                                          <p className="text-[10px] font-bold text-brand-orange uppercase">Press Enter to Quick Add</p>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>

                                <button
                                type="button"
                                onClick={() => setIsQuickAddServiceOpen(!isQuickAddServiceOpen)}
                                aria-label="Toggle quick add service"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-gray-200 bg-white text-brand-orange hover:bg-brand-orange/10 transition-colors"
                                title="Quick Add Service"
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                            {isQuickAddServiceOpen && (
                              <div className="bg-slate-50 border border-brand-orange/20 rounded-xl p-3 space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <input
                                    type="text"
                                    aria-label="Quick service name"
                                    placeholder="Service name"
                                    className="text-xs border border-gray-200 rounded p-2 w-full"
                                    value={quickService.name || ''}
                                    onChange={(e) => setQuickService({ ...quickService, name: e.target.value })}
                                  />
                                  <input
                                    type="number"
                                    step="0.01"
                                    aria-label="Quick service rate"
                                    placeholder="Rate"
                                    className="text-xs border border-gray-200 rounded p-2 w-full"
                                    value={quickService.rate || ''}
                                    onChange={(e) => setQuickService({ ...quickService, rate: Number(e.target.value) })}
                                  />
                                  <select
                                    aria-label="Quick service unit"
                                    className="text-xs border border-gray-200 rounded p-2 w-full"
                                    value={quickService.unit || 0}
                                    onChange={(e) => setQuickService({ ...quickService, unit: Number(e.target.value) })}
                                  >
                                    <option value={0}>Unit</option>
                                    {Array.isArray(units) && units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                                  </select>
                                </div>
                                <button
                                  type="button"
                                  aria-label="Add quick service"
                                  onClick={async () => {
                                    if (!quickService.name || !quickService.unit) return;
                                    const res = await api.addService({
                                      name: quickService.name,
                                      rate: quickService.rate || 0,
                                      unit: quickService.unit
                                    });
                                    const added = await api.getServices('', 1, true);
                                    setServices(added.data || added);
                                    setNewOS(prev => ({
                                      ...prev,
                                      services_id: res.id,
                                      quantity_unit: quickService.unit,
                                      rate: quickService.rate || 0
                                    }));
                                    setQuickService({ name: '', rate: 0, unit: 0 });
                                    setIsQuickAddServiceOpen(false);
                                  }}
                                  className="w-full py-2 bg-brand-orange text-white rounded-lg text-xs font-semibold hover:bg-brand-orange-hover"
                                >
                                  Add Service
                                </button>
                              </div>
                            )}
                            <input 
                              type="text" placeholder="Description..." 
                              aria-label="Service description"
                              className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:border-brand-orange bg-white"
                              value={newOS.description}
                              onChange={(e) => setNewOS({...newOS, description: e.target.value})}
                            />
                            <div className="flex items-center gap-2 flex-wrap">
                              <select 
                                aria-label="Service pricing type"
                                className="text-[10px] border border-gray-200 rounded p-1.5 focus:border-brand-orange bg-white"
                                value={newOS.pricing_type}
                                onChange={(e) => setNewOS({...newOS, pricing_type: Number(e.target.value)})}
                              >
                                <option value={1}>Service Based</option>
                                <option value={2}>Flat Amount</option>
                              </select>
                              <select 
                                aria-label="Service quantity unit"
                                className="text-[10px] border border-gray-200 rounded p-1.5 focus:border-brand-orange bg-white"
                                value={newOS.quantity_unit}
                                onChange={(e) => setNewOS({...newOS, quantity_unit: Number(e.target.value)})}
                              >
                                <option value={0}>Unit</option>
                                {Array.isArray(units) && units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                              </select>
                            </div>
                          </div>
                        </div>
                        </td>
                        <td className="px-2 sm:px-4 py-4 text-center w-1/6">
                          <input 
                            type="number" 
                            aria-label="Service quantity"
                            className="w-full text-xs border border-gray-200 rounded-lg p-2 text-center" 
                            value={newOS.quantity} 
                            onChange={(e) => setNewOS({...newOS, quantity: Number(e.target.value)})} 
                          />
                        </td>
                        <td className="px-2 sm:px-4 py-4 text-center w-1/6">
                          <input
                            type="number"
                            step="any"
                            aria-label="Service rate"
                            className="w-full text-xs border border-gray-200 rounded-lg p-2 text-center"
                            value={newOS.rate || ''}
                            onChange={(e) => setNewOS({...newOS, rate: Number(e.target.value)})}
                          />
                          {rateSuggestion !== null && newOS.services_id > 0 && (
                            <p className="text-[9px] text-brand-orange mt-0.5">Last: ₹{rateSuggestion}</p>
                          )}
                        </td>
                        <td className="px-2 sm:px-4 py-4 text-center w-1/6">
                          <input 
                            type="number" 
                            step="0.01" 
                            aria-label="Service amount"
                            className="w-full text-xs border border-gray-200 rounded-lg p-2 text-center font-bold text-brand-orange" 
                            readOnly={newOS.pricing_type === 1}
                            value={newOS.amount} 
                            onChange={(e) => setNewOS({...newOS, amount: Number(e.target.value)})} 
                          />
                        </td>
                        <td className="px-2 sm:px-4 py-4 text-center w-1/12">
                          <button 
                            onClick={handleAddOrderService} 
                            aria-label="Add service line"
                            className="p-2 bg-brand-orange text-white rounded-lg hover:bg-brand-orange-hover shadow-sm"
                          >
                            <Plus size={16} />
                          </button>
                        </td>
                      </tr>
                      {/* Existing Services */}
                      {displayedOrderServices.map((os) => {
                        if (editingOSId === os.id) {
                          return (
                            <tr key={os.id} className="bg-blue-50/30">
                              <td className="px-2 sm:px-4 py-4">
                                <div className="space-y-2">
                                  <select 
                                    className="w-full text-xs border border-gray-200 rounded p-2"
                                    value={editingOS.services_id}
                                    onChange={(e) => setEditingOS({...editingOS, services_id: Number(e.target.value)})}
                                  >
                                    {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                  </select>
                                  <input 
                                    type="text" 
                                    className="w-full text-xs border border-gray-200 rounded p-2"
                                    value={editingOS.description}
                                    onChange={(e) => setEditingOS({...editingOS, description: e.target.value})}
                                  />
                                </div>
                              </td>
                              <td className="px-2 sm:px-4 py-4">
                                <input 
                                  type="number" 
                                  className="w-full text-xs border border-gray-200 rounded p-2 text-center"
                                  value={editingOS.quantity}
                                  onChange={(e) => setEditingOS({...editingOS, quantity: Number(e.target.value)})}
                                />
                              </td>
                              <td className="px-2 sm:px-4 py-4">
                                <input 
                                  type="number" 
                                  className="w-full text-xs border border-gray-200 rounded p-2 text-center"
                                  value={editingOS.rate}
                                  onChange={(e) => setEditingOS({...editingOS, rate: Number(e.target.value)})}
                                />
                              </td>
                              <td className="px-2 sm:px-4 py-4">
                                <input 
                                  type="number" 
                                  className="w-full text-xs border border-gray-200 rounded p-2 text-center font-bold"
                                  value={editingOS.amount}
                                  onChange={(e) => setEditingOS({...editingOS, amount: Number(e.target.value)})}
                                />
                              </td>
                              <td className="px-2 sm:px-4 py-4 text-center">
                                <div className="flex gap-1 justify-center">
                                  <button onClick={handleUpdateOrderService} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"><Check size={14}/></button>
                                  <button onClick={() => setEditingOSId(null)} className="p-1 text-gray-400 hover:bg-gray-100 rounded"><X size={14}/></button>
                                </div>
                              </td>
                            </tr>
                          );
                        }
                        const { serviceName, unitName } = formatOrderService(os);
                        return (
                          <tr key={os.id} className="group">
                            <td className="px-2 sm:px-4 py-4 w-1/2">
                              <p className="font-bold text-gray-900">{serviceName}</p>
                              {os.description && <p className="text-xs text-gray-500 mt-1">{os.description}</p>}
                              <div className="flex flex-wrap items-center gap-2 mt-2">
                                <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-1 rounded uppercase font-bold tracking-wider">
                                  {os.pricing_type === 1 ? 'Service' : 'Flat'}
                                </span>
                                {unitName && <span className="text-[10px] text-gray-400 font-medium">{unitName}</span>}
                              </div>
                            </td>
                            <td className="px-2 sm:px-4 py-4 text-center w-1/6 text-gray-600 font-medium">{os.quantity}</td>
                            <td className="px-2 sm:px-4 py-4 text-center w-1/6 text-gray-600">₹{(os.rate || 0).toLocaleString('en-IN')}</td>
                            <td className="px-2 sm:px-4 py-4 text-center w-1/6 font-bold text-gray-900">₹{(os.amount || 0).toLocaleString('en-IN')}</td>
                            <td className="px-2 sm:px-4 py-4 text-center w-1/12">
                              <div className="flex gap-1 justify-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => handleStartEditOS(os)} 
                                  className="p-1.5 text-gray-400 hover:text-brand-orange hover:bg-orange-50 rounded transition-colors"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button 
                                  onClick={() => handleDeleteOrderService(os.id)} 
                                  className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

            </section>

            {/* Payments Received */}
            <section>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">Payments Received</h3>
                  <p className="text-xs text-gray-500">Track all payments made for this order.</p>
                </div>
                <button
                  onClick={() => setIsAddingPayment(true)}
                  aria-label="Add payment"
                  className="inline-flex items-center justify-center rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  <Plus size={14} className="mr-1" />
                  Add Payment
                </button>
              </div>
              
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm min-w-[500px]">
                    <thead className="bg-gray-50 border-b border-gray-200 text-gray-500">
                      <tr>
                        <th className="px-2 sm:px-4 py-3 font-medium w-1/4 min-w-[120px]">Date / Receiver</th>
                        <th className="px-2 sm:px-4 py-3 font-medium w-1/3 min-w-[150px]">Description</th>
                        <th className="px-2 sm:px-4 py-3 font-medium text-center w-1/6 min-w-[100px]">Amount</th>
                        <th className="px-2 sm:px-4 py-3 font-medium text-center w-1/6 min-w-[80px]">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {/* Add Payment Row */}
                      {isAddingPayment && (
                        <tr className="bg-emerald-50/50">
                          <td className="px-2 sm:px-4 py-4 w-1/4">
                            <div className="space-y-2">
                              <input
                                type="date"
                                aria-label="Payment date"
                                className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:border-emerald-600 bg-white"
                                value={newPayment.date}
                                onChange={(e) => setNewPayment({ ...newPayment, date: e.target.value })}
                              />
                              <select
                                aria-label="Payment receiver"
                                className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:border-emerald-600 bg-white"
                                value={newPayment.received_by}
                                onChange={(e) => setNewPayment({ ...newPayment, received_by: Number(e.target.value) })}
                              >
                                <option value={0}>Select Receiver</option>
                                {Array.isArray(users) && users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                              </select>
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 py-4 w-1/3">
                            <input
                              type="text"
                              aria-label="Payment description"
                              placeholder="Payment description..."
                              className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:border-emerald-600 bg-white"
                              value={newPayment.description}
                              onChange={(e) => setNewPayment({ ...newPayment, description: e.target.value })}
                            />
                          </td>
                          <td className="px-2 sm:px-4 py-4 text-center w-1/6">
                            <div className="relative">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₹</span>
                              <input
                                type="number"
                                step="0.01"
                                aria-label="Payment amount"
                                className="w-full text-xs border border-gray-200 rounded-lg p-2 pl-6 text-center font-bold text-emerald-600 focus:border-emerald-600 bg-white"
                                value={newPayment.amount}
                                onChange={(e) => setNewPayment({ ...newPayment, amount: Number(e.target.value) })}
                              />
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 py-4 text-center w-1/6">
                            <div className="flex gap-1 justify-center">
                              <button 
                                onClick={handleAddPayment}
                                aria-label="Save payment"
                                className="p-1.5 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                              >
                                <Plus size={14} />
                              </button>
                              <button 
                                onClick={() => {
                                  setIsAddingPayment(false);
                                  setNewPayment({
                                    amount: 0,
                                    date: format(new Date(), 'yyyy-MM-dd'),
                                    received_by: 0,
                                    description: ''
                                  });
                                }}
                                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}

                      {/* Edit Payment Row */}
                      {editingPayment && (
                        <tr className="bg-blue-50/50">
                          <td className="px-2 sm:px-4 py-4 w-1/4">
                            <div className="space-y-2">
                              <input
                                type="date"
                                className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:border-blue-600 bg-white"
                                value={editingPayment.date.split('T')[0]}
                                onChange={(e) => setEditingPayment({ ...editingPayment, date: e.target.value })}
                              />
                              <select
                                className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:border-blue-600 bg-white"
                                value={editingPayment.received_by}
                                onChange={(e) => setEditingPayment({ ...editingPayment, received_by: Number(e.target.value) })}
                              >
                                <option value={0}>Select Receiver</option>
                                {Array.isArray(users) && users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                              </select>
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 py-4 w-1/3">
                            <input
                              type="text"
                              placeholder="Payment description..."
                              className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:border-blue-600 bg-white"
                              value={editingPayment.description || ''}
                              onChange={(e) => setEditingPayment({ ...editingPayment, description: e.target.value })}
                            />
                          </td>
                          <td className="px-2 sm:px-4 py-4 text-center w-1/6">
                            <div className="relative">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₹</span>
                              <input
                                type="number"
                                step="0.01"
                                className="w-full text-xs border border-gray-200 rounded-lg p-2 pl-6 text-center font-bold text-blue-600 focus:border-blue-600 bg-white"
                                value={editingPayment.amount}
                                onChange={(e) => setEditingPayment({ ...editingPayment, amount: Number(e.target.value) })}
                              />
                            </div>
                          </td>
                          <td className="px-2 sm:px-4 py-4 text-center w-1/6">
                            <div className="flex gap-1 justify-center">
                              <button 
                                onClick={handleEditPayment}
                                className="p-1.5 bg-blue-600 text-white rounded hover:bg-blue-700"
                              >
                                <Receipt size={14} />
                              </button>
                              <button 
                                onClick={() => setEditingPayment(null)}
                                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}

                      {/* Existing Payments */}
                      {displayedOrderPayments.length > 0 ? (
                        displayedOrderPayments.map((p) => (
                          <tr key={p.id} className="group">
                            <td className="px-2 sm:px-4 py-4 w-1/4">
                              <p className="font-bold text-gray-900">{format(new Date(p.date), 'MMM d, yyyy')}</p>
                              <p className="text-[10px] text-gray-500 uppercase font-bold tracking-wider mt-1">By: {p.received_by_name}</p>
                            </td>
                            <td className="px-2 sm:px-4 py-4 w-1/3 text-gray-600 italic text-xs">{p.description || '-'}</td>
                            <td className="px-2 sm:px-4 py-4 text-center w-1/6 font-bold text-emerald-600">{formatCurrency(p.amount)}</td>
                            <td className="px-2 sm:px-4 py-4 text-center w-1/6">
                              <div className="flex gap-1 justify-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => setEditingPayment(p)}
                                  className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded"
                                >
                                  <Receipt size={14} />
                                </button>
                                <button 
                                  onClick={() => handleDeletePayment(p.id)} 
                                  className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="px-6 py-10 text-center text-sm text-gray-500">
                            No payments have been recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </div>

        </div>

        <div className="sticky bottom-0 p-6 bg-white border-t border-gray-100 shadow-[0_-4px_20px_rgba(0,0,0,0.03)]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Services</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(totalServicesAmount)}</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Paid</span>
              <span className="text-lg font-bold text-emerald-600">{formatCurrency(totalPaymentsAmount)}</span>
            </div>
            <div className="flex flex-col items-end md:items-end">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Balance Due</span>
              <span className={`text-2xl font-black ${balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>{formatCurrency(balance)}</span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {mode === 'create' && !effectiveOrderId ? (
              <button
                onClick={handleCreateOrder}
                disabled={!orderForm.client_id || !orderForm.assigned_to || isCreatingOrderState}
                aria-label="Create order"
                className="w-full py-3.5 rounded-2xl font-bold transition-all shadow-lg bg-brand-orange text-white hover:bg-brand-orange-hover active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCreatingOrderState ? 'Creating…' : 'Create Order'}
              </button>
            ) : (
              <button
                onClick={handleSaveCompleteOrder}
                aria-label="Save order"
                className="w-full py-3.5 rounded-2xl font-bold transition-all shadow-lg bg-brand-orange text-white hover:bg-brand-orange-hover active:scale-[0.98]"
              >
                Save &amp; Close
              </button>
            )}
            <button
              onClick={onClose}
              className="w-full py-3.5 bg-gray-100 text-gray-700 rounded-2xl font-bold transition-all hover:bg-gray-200 active:scale-[0.98]"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}
