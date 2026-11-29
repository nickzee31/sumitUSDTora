import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  IndianRupee,
  Landmark,
  MessageCircle,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { meta, PageHero } from "@/components/site/Layout";
import { TurnstileWidget } from "@/components/site/TurnstileWidget";
import { inr } from "@/components/site/sections";
import {
  completeOrderApi,
  confirmOrderFundApi,
  loginApi,
  rejectOrderApi,
  updatePaymentConfigApi,
  updateRateApi,
  updateSupportConfigApi,
  useAdminAuditLogs,
  useAdminCustomers,
  useAdminOrders,
  useAdminRateHistory,
  useCurrentUser,
  useInvalidateAppQueries,
  usePublicSettings,
} from "@/lib/api";
import { statusMeta } from "./orders.index";
import type { AdminCustomerRow, OrderWithCustomer, PaymentConfig, SupportConfig } from "@/server/types";

export const Route = createFileRoute("/admin")({
  head: () => meta("Admin Panel — SumitUSDTora", "Manage USDT orders, manual fund confirmations, rate, payment methods, and 30-day audit logs."),
  component: AdminPage,
});

const ADMIN_WORK_IN_PROGRESS = false;

function AdminLoginCard({ currentCustomerEmail }: { currentCustomerEmail?: string | undefined }) {
  const invalidateAll = useInvalidateAppQueries();
  const { data: settings } = usePublicSettings();
  const turnstileSiteKey = settings?.turnstileSiteKey || import.meta.env["VITE_TURNSTILE_SITE_KEY"] || null;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [loading, setLoading] = useState(false);

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (turnstileSiteKey && !turnstileToken) {
      toast.error("Please complete the human verification check.");
      return;
    }
    setLoading(true);
    try {
      const res = await loginApi({ email, password, ...(turnstileToken ? { turnstileToken } : {}) });
      if (res.user.role !== "admin") {
        toast.error("This account does not have admin access.");
        return;
      }
      invalidateAll();
      toast.success("Signed in to Admin Panel");
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      toast.error(err instanceof Error ? err.message : "Admin sign in failed", {
        duration: Infinity,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-5 py-16 md:py-24">
      <div className="rounded-3xl border border-border bg-card/85 p-8 shadow-card backdrop-blur-xl">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/15 text-primary">
          <ShieldAlert className="size-7" />
        </div>
        <h1 className="mt-5 text-center text-3xl font-extrabold tracking-tight">Admin Sign In</h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Restricted to SumitUSDTora administrators.
        </p>

        {currentCustomerEmail && (
          <p className="mt-3 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-center text-xs text-muted-foreground">
            Currently signed in as <span className="font-mono text-foreground">{currentCustomerEmail}</span> (customer). Sign in with an admin account below.
          </p>
        )}

        <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="admin-email">Admin Email</Label>
            <Input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@govindausdt.com"
              required
              className="h-12 rounded-xl"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="admin-password">Password</Label>
            <Input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
              className="h-12 rounded-xl"
            />
          </div>
          <TurnstileWidget
            siteKey={turnstileSiteKey}
            resetKey={turnstileResetKey}
            onTokenChange={setTurnstileToken}
          />
          <Button
            type="submit"
            disabled={loading || (Boolean(turnstileSiteKey) && !turnstileToken)}
            className="h-12 w-full rounded-xl text-base font-bold"
          >
            {loading ? "Signing in…" : "Sign in to Admin"}
          </Button>
        </form>

        <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-border bg-secondary/50 p-3 text-xs">
          <span className="text-muted-foreground">Demo Admin:</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl text-xs"
            onClick={() => {
              setEmail("admin@govindausdt.com");
              setPassword("GovindaDemo@2026");
            }}
          >
            Fill Demo Admin
          </Button>
        </div>
      </div>
    </div>
  );
}

function AdminPage() {
  const { data: user, isLoading: authLoading } = useCurrentUser();

  if (ADMIN_WORK_IN_PROGRESS) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <div className="rounded-3xl border border-border bg-card/85 p-8 shadow-card backdrop-blur-xl">
          <ClipboardList className="mx-auto size-10 text-primary" />
          <h1 className="mt-4 text-2xl font-extrabold">Work in Progress</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The Admin Panel is currently under maintenance / work in progress. Please check back shortly.
          </p>
          <Button asChild className="mt-6 rounded-xl">
            <Link to="/">Back to Home</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-20 text-center text-muted-foreground">
        Checking admin session…
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return <AdminLoginCard currentCustomerEmail={user?.email} />;
  }

  return (
    <>
      <PageHero
        eyebrow={`Admin · ${user.email}`}
        title="Admin Panel"
        sub="Confirm customer INR funds, send USDT manually, manage rates & payment details, and review 30-day audit logs."
      />

      <div className="mx-auto max-w-6xl px-5 pb-20">
        <Tabs defaultValue="orders" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-6 h-auto rounded-2xl p-1">
            <TabsTrigger value="orders" className="rounded-xl py-2.5">Orders</TabsTrigger>
            <TabsTrigger value="customers" className="rounded-xl py-2.5">Customers</TabsTrigger>
            <TabsTrigger value="rate" className="rounded-xl py-2.5">USDT / INR Rate</TabsTrigger>
            <TabsTrigger value="payments" className="rounded-xl py-2.5">UPI & Bank</TabsTrigger>
            <TabsTrigger value="support" className="rounded-xl py-2.5">WhatsApp Support</TabsTrigger>
            <TabsTrigger value="audit" className="rounded-xl py-2.5">Audit Logs (30d)</TabsTrigger>
          </TabsList>

          <TabsContent value="orders">
            <AdminOrdersTab />
          </TabsContent>
          <TabsContent value="customers">
            <AdminCustomersTab />
          </TabsContent>
          <TabsContent value="rate">
            <AdminRateTab />
          </TabsContent>
          <TabsContent value="payments">
            <AdminPaymentsTab />
          </TabsContent>
          <TabsContent value="support">
            <AdminSupportTab />
          </TabsContent>
          <TabsContent value="audit">
            <AdminAuditTab />
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}

function AdminOrdersTab() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const { data, isLoading } = useAdminOrders({ status: statusFilter, search }, true);
  const invalidateAll = useInvalidateAppQueries();

  const [txHashes, setTxHashes] = useState<Record<string, string>>({});
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleConfirmFund = async (order: OrderWithCustomer) => {
    setBusyId(order.id);
    try {
      await confirmOrderFundApi(order.order_code, adminNotes[order.id]);
      invalidateAll();
      toast.success(`Funds confirmed for ${order.order_code}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to confirm funds");
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = async (order: OrderWithCustomer) => {
    const txHash = (txHashes[order.id] ?? "").trim();
    if (txHash.length < 10) {
      toast.error("Enter a valid USDT transaction hash (min 10 chars)");
      return;
    }
    setBusyId(order.id);
    try {
      await completeOrderApi(order.order_code, txHash, adminNotes[order.id]);
      invalidateAll();
      toast.success(`Order ${order.order_code} marked as USDT Sent`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to complete order");
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (order: OrderWithCustomer) => {
    const reason = (rejectReasons[order.id] ?? "").trim();
    if (reason.length < 3) {
      toast.error("Enter a rejection reason");
      return;
    }
    setBusyId(order.id);
    try {
      await rejectOrderApi(order.order_code, reason);
      invalidateAll();
      toast.success(`Order ${order.order_code} rejected`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reject order");
    } finally {
      setBusyId(null);
    }
  };

  const orders = data?.orders ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {["all", "pending_payment", "payment_submitted", "fund_confirmed", "completed", "rejected"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                statusFilter === s
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {s === "all" ? "All" : s.replace("_", " ")}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order, email, UTR, wallet…"
            className="pl-9 rounded-xl"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-3xl border border-border bg-card/80 p-10 text-center text-muted-foreground">
          Loading orders…
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-border bg-card/80 p-10 text-center text-muted-foreground">
          No matching orders found.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const metaInfo = statusMeta(order.status);
            const busy = busyId === order.id;

            return (
              <div key={order.id} className="rounded-3xl border border-border bg-card/85 p-5 backdrop-blur">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-bold text-primary">{order.order_code}</span>
                      <Badge variant={metaInfo.variant}>{metaInfo.label}</Badge>
                      <span className="rounded-full border border-border px-2 py-0.5 font-mono text-xs">
                        {order.network}
                      </span>
                      <span className="rounded-full border border-border px-2 py-0.5 font-mono text-xs">
                        {order.payment_method}
                      </span>
                    </div>
                    <p className="text-sm text-foreground">
                      {order.customer_name} · <span className="text-muted-foreground">{order.customer_email}</span> ·{" "}
                      <span className="font-mono text-xs text-muted-foreground">{order.customer_phone}</span>
                    </p>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      Wallet: {order.wallet_address}
                    </p>
                    {order.payment_reference && (
                      <p className="text-xs">
                        Customer UTR / Ref:{" "}
                        <span className="font-mono font-bold text-accent">{order.payment_reference}</span>
                        {order.payment_note ? ` (${order.payment_note})` : ""}
                      </p>
                    )}
                    {order.tx_hash && (
                      <p className="break-all text-xs">
                        Sent TX Hash: <span className="font-mono text-primary">{order.tx_hash}</span>
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xl font-bold text-primary">{order.usdt_amount.toFixed(2)} USDT</p>
                    <p className="text-sm font-semibold">{inr(order.inr_amount)}</p>
                    <p className="text-xs text-muted-foreground">
                      @ {inr(order.rate_inr)}/USDT · {new Date(order.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Admin action bar */}
                {order.status !== "completed" && order.status !== "rejected" && (
                  <div className="mt-4 grid gap-3 border-t border-border pt-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Input
                        value={adminNotes[order.id] ?? ""}
                        onChange={(e) => setAdminNotes((prev) => ({ ...prev, [order.id]: e.target.value }))}
                        placeholder="Optional admin note"
                        className="h-9 rounded-xl text-xs"
                      />
                      {(order.status === "pending_payment" || order.status === "payment_submitted") && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() => handleConfirmFund(order)}
                          className="w-full rounded-xl gap-1.5"
                        >
                          <CheckCircle2 className="size-3.5" /> Confirm Fund Received
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Input
                        value={txHashes[order.id] ?? ""}
                        onChange={(e) => setTxHashes((prev) => ({ ...prev, [order.id]: e.target.value }))}
                        placeholder="USDT TX Hash (after sending)"
                        className="h-9 rounded-xl font-mono text-xs"
                        disabled={order.status !== "fund_confirmed"}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busy || order.status !== "fund_confirmed"}
                        onClick={() => handleComplete(order)}
                        className="w-full rounded-xl gap-1.5"
                      >
                        <Send className="size-3.5" /> Mark USDT Sent
                      </Button>
                    </div>

                    <div className="space-y-2">
                      <Input
                        value={rejectReasons[order.id] ?? ""}
                        onChange={(e) => setRejectReasons((prev) => ({ ...prev, [order.id]: e.target.value }))}
                        placeholder="Rejection reason"
                        className="h-9 rounded-xl text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={busy}
                        onClick={() => handleReject(order)}
                        className="w-full rounded-xl gap-1.5"
                      >
                        <XCircle className="size-3.5" /> Reject Order
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CustomerOrdersList({ userId }: { userId: string }) {
  const { data, isLoading } = useAdminOrders({ status: "all", search: "", userId }, true);
  const orders = data?.orders ?? [];

  if (isLoading) {
    return <p className="py-3 text-xs text-muted-foreground">Loading customer orders…</p>;
  }
  if (orders.length === 0) {
    return <p className="py-3 text-xs text-muted-foreground">This customer has not placed any orders yet.</p>;
  }

  return (
    <div className="mt-3 space-y-2 border-t border-border pt-3">
      {orders.map((order) => {
        const metaInfo = statusMeta(order.status);
        return (
          <div
            key={order.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background/60 px-3.5 py-2.5 text-xs"
          >
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/orders/$orderCode"
                  params={{ orderCode: order.order_code }}
                  className="font-mono font-bold text-primary hover:underline"
                >
                  {order.order_code}
                </Link>
                <Badge variant={metaInfo.variant}>{metaInfo.label}</Badge>
                <span className="font-mono text-muted-foreground">{order.network}</span>
                <span className="font-mono text-muted-foreground">{order.payment_method}</span>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">
                Wallet: {order.wallet_address}
                {order.payment_reference ? ` · UTR: ${order.payment_reference}` : ""}
                {order.tx_hash ? ` · TX: ${order.tx_hash}` : ""}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono font-bold text-foreground">{order.usdt_amount.toFixed(2)} USDT</p>
              <p className="text-[11px] text-muted-foreground">
                {inr(order.inr_amount)} · {new Date(order.created_at).toLocaleString()}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AdminCustomersTab() {
  const [search, setSearch] = useState("");
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const { data, isLoading } = useAdminCustomers(search, true);
  const customers = data?.customers ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Users className="size-5 text-primary" />
          <h3 className="text-lg font-bold">Customers</h3>
          <Badge variant="secondary">{data?.total ?? 0} registered</Badge>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone…"
            className="pl-9 rounded-xl"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-3xl border border-border bg-card/80 p-10 text-center text-muted-foreground">
          Loading customers…
        </div>
      ) : customers.length === 0 ? (
        <div className="rounded-3xl border border-border bg-card/80 p-10 text-center text-muted-foreground">
          No customers found.
        </div>
      ) : (
        <div className="space-y-3">
          {customers.map((c: AdminCustomerRow) => {
            const isOpen = expandedUserId === c.id;
            return (
              <div key={c.id} className="rounded-3xl border border-border bg-card/85 p-5 backdrop-blur">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-foreground">{c.name}</span>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {c.total_orders} {c.total_orders === 1 ? "order" : "orders"}
                      </Badge>
                      {c.completed_orders > 0 && (
                        <Badge variant="default" className="font-mono text-[11px]">
                          {c.completed_orders} completed
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {c.email} · <span className="font-mono">{c.phone}</span> · Joined{" "}
                      {new Date(c.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right text-xs">
                      <p className="font-mono text-sm font-bold text-primary">
                        {Number(c.total_usdt_bought).toFixed(2)} USDT
                      </p>
                      <p className="text-muted-foreground">{inr(Number(c.total_inr_spent))} settled</p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-xl gap-1.5"
                      onClick={() => setExpandedUserId(isOpen ? null : c.id)}
                    >
                      {isOpen ? (
                        <>
                          Hide Orders <ChevronUp className="size-3.5" />
                        </>
                      ) : (
                        <>
                          View Orders <ChevronDown className="size-3.5" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {isOpen && <CustomerOrdersList userId={c.id} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AdminRateTab() {
  const { data: settings } = usePublicSettings();
  const { data: adminRateHistory } = useAdminRateHistory();
  const invalidateAll = useInvalidateAppQueries();
  const [rateInput, setRateInput] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings?.rateInr !== undefined && !rateInput) {
      setRateInput(String(settings.rateInr));
    }
  }, [settings?.rateInr, rateInput]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const num = Number(rateInput);
    setSaving(true);
    try {
      await updateRateApi(num);
      invalidateAll();
      toast.success(`USDT rate updated to ${inr(num)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update rate");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form onSubmit={handleSave} className="space-y-4 rounded-3xl border border-border bg-card/85 p-6">
        <div className="flex items-center gap-2 text-lg font-bold">
          <IndianRupee className="size-5 text-primary" /> Edit USDT Value per INR
        </div>
        <p className="text-sm text-muted-foreground">
          Current live rate: <span className="font-mono font-bold text-primary">{inr(settings?.rateInr ?? 97)}</span> per 1 USDT.
        </p>
        <div className="space-y-2">
          <Label htmlFor="rateInr">New INR price for 1 USDT</Label>
          <Input
            id="rateInr"
            type="number"
            step="0.01"
            min="1"
            value={rateInput}
            onChange={(e) => setRateInput(e.target.value)}
            className="h-12 rounded-xl font-mono text-lg"
            required
          />
        </div>
        <Button type="submit" disabled={saving} className="h-11 rounded-xl font-bold">
          {saving ? "Updating…" : "Update Live Rate"}
        </Button>
      </form>

      <div className="rounded-3xl border border-border bg-card/85 p-6">
        <h3 className="text-base font-bold">Recent Rate Changes</h3>
        <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
          {(adminRateHistory?.rateHistory ?? settings?.rateHistory ?? []).map((item) => (
            <div key={item.id} className="flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-2 text-xs">
              <span className="font-mono font-bold text-primary">{inr(item.rate_inr)}</span>
              <span className="text-muted-foreground">{item.changed_by ?? "system"}</span>
              <span className="text-muted-foreground">{new Date(item.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AdminPaymentsTab() {
  const { data: settings } = usePublicSettings();
  const invalidateAll = useInvalidateAppQueries();
  const [form, setForm] = useState<PaymentConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings?.paymentConfig && !form) {
      setForm(settings.paymentConfig);
    }
  }, [settings?.paymentConfig, form]);

  if (!form) {
    return <div className="p-8 text-center text-muted-foreground">Loading payment settings…</div>;
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePaymentConfigApi(form);
      invalidateAll();
      toast.success("Payment methods updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update payment settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="grid gap-6 md:grid-cols-2">
      {/* UPI Settings */}
      <div className="space-y-4 rounded-3xl border border-border bg-card/85 p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">UPI (QR & UPI ID)</h3>
          <div className="flex items-center gap-2">
            <Label htmlFor="upi-enabled" className="text-xs">Enabled</Label>
            <Switch
              id="upi-enabled"
              checked={form.upi_enabled}
              onCheckedChange={(v) => setForm({ ...form, upi_enabled: v })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="upi_id">UPI ID</Label>
          <Input
            id="upi_id"
            value={form.upi_id}
            onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
            placeholder="merchant@upi"
            className="rounded-xl font-mono"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="upi_merchant_name">Merchant / Payee Name</Label>
          <Input
            id="upi_merchant_name"
            value={form.upi_merchant_name}
            onChange={(e) => setForm({ ...form, upi_merchant_name: e.target.value })}
            className="rounded-xl"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="upi_qr_url">Custom QR Image URL (optional)</Label>
          <Input
            id="upi_qr_url"
            value={form.upi_qr_url}
            onChange={(e) => setForm({ ...form, upi_qr_url: e.target.value })}
            placeholder="Leave blank to auto-generate QR from UPI ID"
            className="rounded-xl"
          />
        </div>
      </div>

      {/* Bank (NEFT / IMPS) Settings */}
      <div className="space-y-4 rounded-3xl border border-border bg-card/85 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Landmark className="size-5 text-primary" />
            <h3 className="text-lg font-bold">Bank (NEFT / IMPS)</h3>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="bank-enabled" className="text-xs">Enabled</Label>
            <Switch
              id="bank-enabled"
              checked={form.bank_enabled}
              onCheckedChange={(v) => setForm({ ...form, bank_enabled: v })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="bank_name">Bank Name</Label>
          <Input
            id="bank_name"
            value={form.bank_name}
            onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
            className="rounded-xl"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bank_account_name">Account Holder Name</Label>
          <Input
            id="bank_account_name"
            value={form.bank_account_name}
            onChange={(e) => setForm({ ...form, bank_account_name: e.target.value })}
            className="rounded-xl"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="bank_account_number">Account Number</Label>
            <Input
              id="bank_account_number"
              value={form.bank_account_number}
              onChange={(e) => setForm({ ...form, bank_account_number: e.target.value })}
              className="rounded-xl font-mono"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bank_ifsc">IFSC Code</Label>
            <Input
              id="bank_ifsc"
              value={form.bank_ifsc}
              onChange={(e) => setForm({ ...form, bank_ifsc: e.target.value.toUpperCase() })}
              className="rounded-xl font-mono"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="bank_account_type">Account Type</Label>
          <Input
            id="bank_account_type"
            value={form.bank_account_type}
            onChange={(e) => setForm({ ...form, bank_account_type: e.target.value })}
            placeholder="Current / Savings"
            className="rounded-xl"
          />
        </div>
      </div>

      <div className="md:col-span-2 flex justify-end">
        <Button type="submit" disabled={saving} className="h-11 rounded-xl px-8 font-bold">
          {saving ? "Saving…" : "Save Payment Details"}
        </Button>
      </div>
    </form>
  );
}

function AdminSupportTab() {
  const { data: settings } = usePublicSettings();
  const invalidateAll = useInvalidateAppQueries();
  const [form, setForm] = useState<SupportConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings?.supportConfig && !form) {
      setForm(settings.supportConfig);
    }
  }, [settings?.supportConfig, form]);

  if (!form) {
    return <div className="p-8 text-center text-muted-foreground">Loading WhatsApp support settings…</div>;
  }

  const addMessage = () => {
    setForm({
      ...form,
      quick_messages: [
        ...form.quick_messages,
        { id: `qm-${Date.now()}`, label: "", message: "" },
      ],
    });
  };

  const removeMessage = (id: string) => {
    setForm({
      ...form,
      quick_messages: form.quick_messages.filter((m) => m.id !== id),
    });
  };

  const updateMessage = (id: string, field: "label" | "message", value: string) => {
    setForm({
      ...form,
      quick_messages: form.quick_messages.map((m) => (m.id === id ? { ...m, [field]: value } : m)),
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateSupportConfigApi(form);
      setForm(res.supportConfig);
      invalidateAll();
      toast.success("WhatsApp support settings updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update support settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 rounded-3xl border border-border bg-card/85 p-6">
      <div className="flex items-center gap-2 text-lg font-bold">
        <MessageCircle className="size-5 text-primary" /> WhatsApp Floating Support Widget
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="wa-number">WhatsApp Number (with country code)</Label>
          <Input
            id="wa-number"
            value={form.whatsapp_number}
            onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
            placeholder="916001050058"
            className="rounded-xl font-mono"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="wa-title">Widget Title</Label>
          <Input
            id="wa-title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="WhatsApp support"
            className="rounded-xl"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="wa-subtitle">Widget Subtitle</Label>
          <Input
            id="wa-subtitle"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
            placeholder="SumitUSDTora customer care"
            className="rounded-xl"
            required
          />
        </div>
      </div>

      <div className="space-y-3 border-t border-border pt-5">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold">Quick Support Messages</h4>
            <p className="text-xs text-muted-foreground">
              Customers click a topic to open WhatsApp with the pre-filled message.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addMessage} className="rounded-xl gap-1.5">
            <Plus className="size-3.5" /> Add Topic
          </Button>
        </div>

        <div className="space-y-3">
          {form.quick_messages.map((item, idx) => (
            <div key={item.id} className="grid gap-3 rounded-2xl border border-border bg-secondary/40 p-3 md:grid-cols-[1fr_1.5fr_auto] md:items-end">
              <div className="space-y-1">
                <Label className="text-xs">Button Label #{idx + 1}</Label>
                <Input
                  value={item.label}
                  onChange={(e) => updateMessage(item.id, "label", e.target.value)}
                  placeholder="e.g. Order status"
                  className="h-9 rounded-xl text-xs"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Pre-filled WhatsApp Message</Label>
                <Input
                  value={item.message}
                  onChange={(e) => updateMessage(item.id, "message", e.target.value)}
                  placeholder="Hi SumitUSDTora, I need an update on my order..."
                  className="h-9 rounded-xl text-xs"
                  required
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removeMessage(item.id)}
                aria-label="Remove topic"
                className="text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="h-11 rounded-xl px-8 font-bold">
          {saving ? "Saving…" : "Save WhatsApp Settings"}
        </Button>
      </div>
    </form>
  );
}

function AdminAuditTab() {
  const [actionFilter, setActionFilter] = useState("all");
  const { data, isLoading } = useAdminAuditLogs({ action: actionFilter, entityType: "all" }, true);
  const logs = data?.logs ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="size-5 text-primary" />
          <h3 className="text-lg font-bold">Audit Logs (Last 30 Days)</h3>
          <Badge variant="secondary">{data?.total ?? 0} events</Badge>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            "all",
            "ORDER_CREATED",
            "ORDER_PAYMENT_SUBMITTED",
            "ORDER_FUND_CONFIRMED",
            "ORDER_USDT_SENT",
            "ORDER_REJECTED",
            "RATE_UPDATED",
            "PAYMENT_CONFIG_UPDATED",
          ].map((act) => (
            <button
              key={act}
              type="button"
              onClick={() => setActionFilter(act)}
              className={`rounded-full border px-2.5 py-1 font-mono text-[11px] transition ${
                actionFilter === act
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {act}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-3xl border border-border bg-card/80 p-10 text-center text-muted-foreground">
          Loading audit logs…
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-3xl border border-border bg-card/80 p-10 text-center text-muted-foreground">
          No audit events in the last 30 days.
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <div key={log.id} className="rounded-2xl border border-border bg-card/80 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono">{log.action}</Badge>
                  <span className="font-mono text-primary">{log.entity_type}:{log.entity_id ?? "-"}</span>
                  <span className="text-muted-foreground">
                    by {log.actor_email ?? "system"} ({log.actor_role ?? "system"})
                  </span>
                </div>
                <span className="text-muted-foreground">
                  {new Date(log.created_at).toLocaleString()} {log.ip_address ? `· ${log.ip_address}` : ""}
                </span>
              </div>
              {log.details_json && (
                <pre className="mt-2 overflow-x-auto rounded-xl bg-secondary/70 p-2 font-mono text-[11px] text-muted-foreground">
                  {log.details_json}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
