import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Clock, Search, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { meta, PageHero } from "@/components/site/Layout";
import { inr } from "@/components/site/sections";
import { useCurrentUser, useCustomerOrders } from "@/lib/api";
import type { OrderStatus } from "@/server/types";

export const Route = createFileRoute("/orders/")({
  head: () => meta("My Orders — SumitUSDTora", "Track your INR to USDT orders and payment verification status."),
  component: OrdersIndexPage,
});

export function statusMeta(status: OrderStatus) {
  switch (status) {
    case "pending_payment":
      return { label: "Awaiting Payment", variant: "outline" as const, icon: Clock };
    case "payment_submitted":
      return { label: "Payment Submitted", variant: "secondary" as const, icon: Clock };
    case "fund_confirmed":
      return { label: "Funds Confirmed", variant: "default" as const, icon: CheckCircle2 };
    case "completed":
      return { label: "USDT Sent", variant: "default" as const, icon: CheckCircle2 };
    case "rejected":
      return { label: "Rejected", variant: "destructive" as const, icon: XCircle };
    case "cancelled":
      return { label: "Cancelled", variant: "destructive" as const, icon: XCircle };
  }
}

function OrdersIndexPage() {
  const navigate = useNavigate();
  const { data: user, isLoading: authLoading } = useCurrentUser();
  const { data, isLoading: ordersLoading } = useCustomerOrders(Boolean(user));
  const [lookupCode, setLookupCode] = useState("");

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    const code = lookupCode.trim();
    if (!code) return;
    void navigate({ to: "/orders/$orderCode", params: { orderCode: code } });
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-20 text-center text-muted-foreground">
        Loading account…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <div className="rounded-3xl border border-border bg-card/85 p-8 shadow-card backdrop-blur-xl">
          <h1 className="text-2xl font-extrabold">Sign in to view your orders</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Track live payment confirmation and USDT delivery status.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild><Link to="/auth">Sign in</Link></Button>
            <Button asChild variant="outline"><Link to="/signup">Create account</Link></Button>
          </div>
        </div>
      </div>
    );
  }

  const orders = data?.orders ?? [];

  return (
    <>
      <PageHero
        eyebrow={`Signed in as ${user.email}`}
        title="Your Orders"
        sub="Live status updates from payment submission to USDT delivery."
      />

      <div className="mx-auto max-w-5xl space-y-6 px-5 pb-20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form onSubmit={handleLookup} className="flex flex-1 max-w-md gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="Track by order code (e.g. GVD-...)"
                className="pl-9 rounded-xl"
              />
            </div>
            <Button type="submit" variant="secondary" className="rounded-xl">
              Track
            </Button>
          </form>
          <Button asChild className="rounded-xl">
            <Link to="/exchange">New USDT Order <ArrowRight className="size-4" /></Link>
          </Button>
        </div>

        {ordersLoading ? (
          <div className="rounded-3xl border border-border bg-card/80 p-10 text-center text-muted-foreground">
            Loading orders…
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-3xl border border-border bg-card/80 p-10 text-center">
            <p className="text-lg font-semibold">No orders yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Place your first INR to USDT order to see it here.
            </p>
            <Button asChild className="mt-5 rounded-xl">
              <Link to="/exchange">Buy USDT</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const metaInfo = statusMeta(order.status);
              return (
                <Link
                  key={order.id}
                  to="/orders/$orderCode"
                  params={{ orderCode: order.order_code }}
                  className="block rounded-2xl border border-border bg-card/80 p-5 transition hover:border-primary/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-primary">{order.order_code}</span>
                        <Badge variant={metaInfo.variant}>{metaInfo.label}</Badge>
                        <span className="rounded-full border border-border px-2 py-0.5 font-mono text-xs text-muted-foreground">
                          {order.network}
                        </span>
                        <span className="rounded-full border border-border px-2 py-0.5 font-mono text-xs text-muted-foreground">
                          {order.payment_method}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {new Date(order.created_at).toLocaleString()} · Wallet:{" "}
                        <span className="font-mono">{order.wallet_address.slice(0, 10)}…{order.wallet_address.slice(-6)}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-lg font-bold text-foreground">
                        {order.usdt_amount.toFixed(2)} USDT
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Paid {inr(order.inr_amount)} @ {inr(order.rate_inr)}/USDT
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
