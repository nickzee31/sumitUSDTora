export type UserRole = "customer" | "admin";

export type NetworkId = "TRC20" | "BEP20" | "ERC20" | "POL";

export type PaymentMethod = "UPI" | "BANK";

export type OrderStatus =
  | "pending_payment"
  | "payment_submitted"
  | "fund_confirmed"
  | "completed"
  | "rejected"
  | "cancelled";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  created_at: string;
}

export interface PaymentConfig {
  upi_enabled: boolean;
  upi_id: string;
  upi_merchant_name: string;
  upi_qr_url: string;
  bank_enabled: boolean;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_ifsc: string;
  bank_account_type: string;
}

export interface SupportQuickMessage {
  id: string;
  label: string;
  message: string;
}

export interface SupportConfig {
  whatsapp_number: string;
  title: string;
  subtitle: string;
  quick_messages: SupportQuickMessage[];
}

export interface OrderRow {
  id: string;
  order_code: string;
  user_id: string;
  inr_amount: number;
  rate_inr: number;
  usdt_amount: number;
  network: NetworkId;
  wallet_address: string;
  payment_method: PaymentMethod;
  payment_reference: string | null;
  payment_note: string | null;
  payment_submitted_at: string | null;
  status: OrderStatus;
  fund_confirmed_by: string | null;
  fund_confirmed_at: string | null;
  tx_hash: string | null;
  usdt_sent_by: string | null;
  usdt_sent_at: string | null;
  admin_note: string | null;
  rejected_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderWithCustomer extends OrderRow {
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
}

export interface AdminCustomerRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  created_at: string;
  total_orders: number;
  completed_orders: number;
  total_inr_spent: number;
  total_usdt_bought: number;
  last_order_at: string | null;
}

export interface AuditLogRow {
  id: string;
  actor_user_id: string | null;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details_json: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface RateHistoryRow {
  id: string;
  rate_inr: number;
  changed_by?: string | null;
  created_at: string;
}

// Minimal Cloudflare D1 interface so Worker code compiles cleanly without requiring @cloudflare/workers-types globally
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = unknown>(): Promise<{ success: boolean; results?: T[]; meta?: Record<string, unknown> }>;
  all<T = Record<string, unknown>>(): Promise<{ success: boolean; results: T[]; meta?: Record<string, unknown> }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<Array<{ success: boolean; results?: T[] }>>;
  exec(query: string): Promise<unknown>;
}

export interface WorkerEnv {
  DB?: D1Database;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_NAME?: string;
  ADMIN_PHONE?: string;
  ENABLE_DEMO_ACCOUNTS?: string;
  DEMO_LOCKED?: string;
  APP_NAME?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
}
