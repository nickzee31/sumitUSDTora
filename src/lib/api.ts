import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminCustomerRow,
  AuditLogRow,
  NetworkId,
  OrderRow,
  OrderWithCustomer,
  PaymentConfig,
  PaymentMethod,
  PublicUser,
  RateHistoryRow,
  SupportConfig,
} from "@/server/types";

export type PublicSettingsResponse = {
  rateInr: number;
  paymentConfig: PaymentConfig;
  rateHistory: RateHistoryRow[];
  supportConfig: SupportConfig;
  turnstileSiteKey: string | null;
};

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new Error(`Unexpected server response (${res.status})`);
  }
  if (!res.ok) {
    throw new Error(typeof data["error"] === "string" ? data["error"] : `Request failed (${res.status})`);
  }
  return data as T;
}

export function useCurrentUser() {
  return useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me", { credentials: "include" });
      if (res.status === 401) return null;
      if (!res.ok) return null;
      const data = (await res.json()) as { user: PublicUser };
      return data.user;
    },
    staleTime: 30_000,
    retry: false,
  });
}

export function usePublicSettings() {
  return useQuery({
    queryKey: ["settings", "public"],
    queryFn: () => apiFetch<PublicSettingsResponse>("/api/settings/public"),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

export async function loginApi(input: { email: string; password: string; turnstileToken?: string }) {
  return apiFetch<{ user: PublicUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function registerApi(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
  turnstileToken?: string;
}) {
  return apiFetch<{ user: PublicUser }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function logoutApi() {
  return apiFetch<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
}

export async function createOrderApi(input: {
  inrAmount: number;
  network: NetworkId;
  walletAddress: string;
  paymentMethod: PaymentMethod;
}) {
  return apiFetch<{ order: OrderRow }>("/api/orders", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function submitOrderPaymentApi(
  idOrCode: string,
  input: { paymentReference: string; paymentNote?: string },
) {
  return apiFetch<{ order: OrderRow }>(`/api/orders/${encodeURIComponent(idOrCode)}/submit-payment`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function useCustomerOrders(enabled = true) {
  return useQuery({
    queryKey: ["orders", "mine"],
    queryFn: () => apiFetch<{ orders: OrderRow[] }>("/api/orders"),
    enabled,
    refetchInterval: 10_000,
  });
}

export function useOrderDetail(idOrCode: string, enabled = true) {
  return useQuery({
    queryKey: ["orders", "detail", idOrCode],
    queryFn: () => apiFetch<{ order: OrderWithCustomer }>(`/api/orders/${encodeURIComponent(idOrCode)}`),
    enabled: enabled && Boolean(idOrCode),
    refetchInterval: 8_000,
  });
}

export function useAdminCustomers(search: string, enabled = true) {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  const qs = params.toString();

  return useQuery({
    queryKey: ["admin", "customers", search],
    queryFn: () =>
      apiFetch<{ customers: AdminCustomerRow[]; total: number }>(`/api/admin/customers${qs ? `?${qs}` : ""}`),
    enabled,
    refetchInterval: 15_000,
  });
}

export function useAdminOrders(filters: { status: string; search: string; userId?: string }, enabled = true) {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== "all") params.set("status", filters.status);
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.userId) params.set("userId", filters.userId);
  const qs = params.toString();

  return useQuery({
    queryKey: ["admin", "orders", filters.status, filters.search, filters.userId ?? ""],
    queryFn: () =>
      apiFetch<{ orders: OrderWithCustomer[]; total: number }>(`/api/admin/orders${qs ? `?${qs}` : ""}`),
    enabled,
    refetchInterval: 10_000,
  });
}

export async function confirmOrderFundApi(idOrCode: string, adminNote?: string) {
  return apiFetch<{ order: OrderWithCustomer }>(`/api/admin/orders/${encodeURIComponent(idOrCode)}/confirm-fund`, {
    method: "POST",
    body: JSON.stringify({ adminNote }),
  });
}

export async function completeOrderApi(idOrCode: string, txHash: string, adminNote?: string) {
  return apiFetch<{ order: OrderWithCustomer }>(`/api/admin/orders/${encodeURIComponent(idOrCode)}/complete`, {
    method: "POST",
    body: JSON.stringify({ txHash, adminNote }),
  });
}

export async function rejectOrderApi(idOrCode: string, reason: string) {
  return apiFetch<{ order: OrderWithCustomer }>(`/api/admin/orders/${encodeURIComponent(idOrCode)}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export async function updateRateApi(rateInr: number) {
  return apiFetch<{ rateInr: number }>("/api/admin/settings/rate", {
    method: "PUT",
    body: JSON.stringify({ rateInr }),
  });
}

export function useAdminRateHistory(enabled = true) {
  return useQuery({
    queryKey: ["admin", "rate-history"],
    queryFn: () => apiFetch<{ rateHistory: RateHistoryRow[] }>("/api/admin/settings/rate-history"),
    enabled,
  });
}

export async function updatePaymentConfigApi(config: Partial<PaymentConfig>) {
  return apiFetch<{ paymentConfig: PaymentConfig }>("/api/admin/settings/payment", {
    method: "PUT",
    body: JSON.stringify(config),
  });
}

export async function updateSupportConfigApi(config: Partial<SupportConfig>) {
  return apiFetch<{ supportConfig: SupportConfig }>("/api/admin/settings/support", {
    method: "PUT",
    body: JSON.stringify(config),
  });
}

export function useAdminAuditLogs(filters: { action: string; entityType: string }, enabled = true) {
  const params = new URLSearchParams();
  if (filters.action && filters.action !== "all") params.set("action", filters.action);
  if (filters.entityType && filters.entityType !== "all") params.set("entityType", filters.entityType);
  params.set("limit", "100");
  const qs = params.toString();

  return useQuery({
    queryKey: ["admin", "audit-logs", filters.action, filters.entityType],
    queryFn: () => apiFetch<{ logs: AuditLogRow[]; total: number }>(`/api/admin/audit-logs?${qs}`),
    enabled,
  });
}

export function useInvalidateAppQueries() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["auth"] });
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: ["admin"] });
    void qc.invalidateQueries({ queryKey: ["settings"] });
  };
}
