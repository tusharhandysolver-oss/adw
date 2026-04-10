export interface QuantityUnit {
  id: number;
  name: string;
}

export interface Service {
  id: number;
  created_at: string;
  updated_at: string;
  created_by?: number;
  updated_by?: number;
  name: string;
  rate: number;
  unit: number; // ID of QuantityUnit
  // UI convenience
  unit_details?: QuantityUnit;
}

export interface Client {
  id: number;
  created_at: string;
  updated_at: string;
  created_by?: number;
  updated_by?: number;
  email?: string;
  phone: string;
  full_name: string; // Alias: Contact Person
  organisation?: string;
}

export interface OrderStatus {
  id: number;
  name: string;
  color: string;
}

export interface OrderItem {
  item: string;
  narration: string;
  rate: number;
  quantity: number;
  unit: string;
  amount: number;
}

export interface Payment {
  id: number;
  created_at: string;
  updated_at?: string;
  created_by?: number;
  updated_by?: number;
  order: number;
  amount: number;
  date: string;
  received_by: number;
  description?: string;
  received_by_name?: string;
}

export interface User {
  id: number;
  username: string;
  full_name: string;
}

export interface OrderService {
  id: number;
  created_at: string;
  updated_at?: string;
  created_by?: number;
  updated_by?: number;
  orders_id: number;
  services_id: number;
  quantity: number;
  rate: number;
  quantity_unit: number;
  description?: string;
  amount: number;
  pricing_type: number; // 1: Flat Amount, 2: Service Based
  // UI convenience
  service_details?: Service;
  unit_details?: QuantityUnit;
  service_name?: string;
  unit_name?: string;
}

export interface Order {
  id: number;
  order_date: string;
  client_id: number;
  amount: number;
  advance: number;
  balance: number;
  due_date: string;
  due_date_time?: string;
  design_value: number; // Float
  status_id: number;
  shop_no: number;
  stage?: number;
  assigned_to?: number;
  completed?: number;
  completed_at?: string;
  title?: string;
  service?: string;
  description?: string;
  contact_person?: string;
  paid?: number;
  assigned_at?: string;
  items: OrderItem[];
  // For UI convenience, we might want to join these
  client?: Client;
  status?: OrderStatus;
  assigned_user?: User;
  client_full_name?: string;
  client_phone?: string;
  email?: string;
  client_name?: string;
  client_organisation?: string;
}

export interface Payment {
  id: number;
  order: number; // Matches SQL column name
  client_id: number;
  amount: number;
  date: string;
  received_by: number;
  description?: string;
  // UI convenience
  order_details?: Order; // Renamed to avoid collision with 'order' field
  client?: Client;
}
