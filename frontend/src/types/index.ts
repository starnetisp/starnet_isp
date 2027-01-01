export interface User {
  id: number;
  username: string;
  name: string;
  role: string;
  is_active: boolean;
  email?: string;
  phone?: string;
}

export interface Permission {
  id: number;
  resource: string;
  action: string;
  display_name: string;
  description?: string;
}

export interface RoleSimple {
  id: number;
  name: string;
  display_name: string;
}

export interface Role {
  id: number;
  name: string;
  display_name: string;
  description?: string;
  is_system: boolean;
  created_at: string;
  permissions: Permission[];
  user_count: number;
}

export interface IAMUser {
  id: number;
  username: string;
  name: string;
  email?: string;
  phone?: string;
  role: string;
  is_active: boolean;
  is_suspended: boolean;
  last_login?: string;
  created_at: string;
  iam_roles: RoleSimple[];
}

export interface LoginLog {
  id: number;
  user_id?: number;
  username: string;
  success: boolean;
  ip_address?: string;
  user_agent?: string;
  failure_reason?: string;
  created_at: string;
}

export interface Package {
  id: number;
  name: string;
  speed: string;
  monthly_fee: number;
  description?: string;
  is_active: boolean;
  created_at: string;
}

export interface Customer {
  id: number;
  customer_id: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
  area?: string;
  package_id?: number;
  package?: Package;
  connection_type: string;
  monthly_fee: number;
  default_discount?: number;
  credit_balance?: number;
  status: 'active' | 'inactive' | 'suspended';
  joined_date?: string;
  notes?: string;
  created_at: string;
}

export interface PaymentInfo {
  id: number;
  amount: number;
  payment_date: string;
  payment_method: string;
  transaction_id?: string;
  received_by?: string;
}

export interface CustomerBasic {
  id: number;
  customer_id: string;
  name: string;
  phone: string;
  address: string;
  area?: string;
  email?: string;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  customer_id: number;
  customer?: CustomerBasic;
  amount: number;
  discount: number;
  late_fee: number;
  final_amount: number;
  paid_amount: number;
  issue_date: string;
  due_date: string;
  paid_date?: string;
  month_year: string;
  status: 'unpaid' | 'paid' | 'overdue' | 'partial' | 'cancelled';
  notes?: string;
  payment?: PaymentInfo;
  created_at: string;
}

export interface Payment {
  id: number;
  invoice_id: number;
  customer_id: number;
  amount: number;
  payment_date: string;
  payment_method: 'cash' | 'bkash' | 'nagad' | 'bank';
  transaction_id?: string;
  received_by?: string;
  notes?: string;
  invoice_number?: string;
  customer_name?: string;
  customer_ref?: string;
  created_at: string;
}

export interface DashboardStats {
  total_customers: number;
  active_customers: number;
  inactive_customers: number;
  suspended_customers: number;
  monthly_revenue: number;
  total_revenue: number;
  unpaid_invoices: number;
  overdue_invoices: number;
  overdue_customers: number;
  paid_invoices_total: number;
  paid_this_month: number;
  pending_amount: number;
  today_collection: number;
  total_income: number;
  total_expense: number;
  net_profit: number;
}

export interface ActivityLog {
  id: number;
  action: string;
  entity?: string;
  entity_id?: number;
  description?: string;
  user_name?: string;
  created_at: string;
}

export interface ApiListResponse<T> {
  total: number;
  items: T[];
}

export interface PaymentSummary {
  id: number;
  amount: number;
  payment_date: string;
  payment_method: string;
  transaction_id?: string;
  received_by?: string;
}

export interface InvoiceSummary {
  id: number;
  invoice_number: string;
  customer_id: number;
  month_year: string;
  amount: number;
  discount: number;
  late_fee: number;
  final_amount: number;
  paid_amount: number;
  status: string;
  issue_date: string;
  due_date: string;
  paid_date?: string;
  notes?: string;
  created_at: string;
}

export interface SMSLog {
  id: number;
  recipient: string;
  message: string;
  sms_type: string;
  status: 'pending' | 'sent' | 'failed';
  customer_id?: number;
  invoice_id?: number;
  sent_by_name?: string;
  error_message?: string;
  created_at: string;
}

export interface SMSTemplate {
  id: number;
  name: string;
  sms_type: string;
  message_en: string;
  message_bn?: string;
  is_active: boolean;
  created_at: string;
}


export interface CollectionAssignment {
  id: number;
  collector_id: number;
  collector_name?: string;
  invoice_id: number;
  invoice_number?: string;
  invoice_amount?: number;
  customer_id: number;
  customer_name?: string;
  customer_phone?: string;
  customer_area?: string;
  customer_ref?: string;
  assigned_by_name?: string;
  assigned_date: string;
  due_date?: string;
  status: 'pending' | 'visited' | 'collected' | 'failed';
  collected_amount?: number;
  collection_date?: string;
  notes?: string;
  created_at: string;
}

export interface CustomerDetail {
  customer: Customer;
  updated_at?: string | null;
  total_paid: number;
  current_due: number;
  recent_payments: PaymentSummary[];
  recent_invoices: InvoiceSummary[];
}
