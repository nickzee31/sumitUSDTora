import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Landmark,
  QrCode,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { meta } from "@/components/site/Layout";
import { inr } from "@/components/site/sections";
import {
  submitOrderPaymentApi,
  useCurrentUser,
  useInvalidateAppQueries,
  useOrderDetail,
  usePublicSettings,
} from "@/lib/api";
import { statusMeta } from "./orders.index";
import type { NetworkId } from "@/server/types";

export const Route = createFileRoute("/orders/$orderCode")({
  head: () => meta("Track Order — SumitUSDTora", "Live order status, payment instructions, and USDT transaction hash."),
  component: OrderDetailPage,
});

function explorerUrl(network: NetworkId, txHash: string): string {
  switch (network) {
    case "TRC20":
      return `https://tronscan.org/#/transaction/${txHash}`;
    case "BEP20":
      return `https://bscscan.com/tx/${txHash}`;
    case "ERC20":
      return `https://etherscan.io/tx/${txHash}`;
    case "POL":
      return `https://polygonscan.com/tx/${txHash}`;
  }
}

function CopyButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    toast.success(label ? `${label} copied` : "Copied to clipboard");
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
    >
      {copied ? <Check className="size-3 text-primary" /> : <Copy className="size-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function OrderDetailPage() {
  const { orderCode } = Route.useParams();
  const { data: user, isLoading: authLoading } = useCurrentUser();
  const { data, isLoading, error } = useOrderDetail(orderCode, Boolean(user));
  const { data: settings } = usePublicSettings();
  const invalidateAll = useInvalidateAppQueries();

  const [utr, setUtr] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (authLoading || isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-20 text-center text-muted-foreground">
        Loading order {orderCode}…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <div className="rounded-3xl border border-border bg-card/85 p-8 shadow-card">
          <h1 className="text-2xl font-bold">Sign in required</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to view and track order <span className="font-mono text-foreground">{orderCode}</span>.
          </p>
          <Button asChild className="mt-6">
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (error || !data?.order) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <div className="rounded-3xl border border-border bg-card/85 p-8">
          <h1 className="text-xl font-bold">Order not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {error instanceof Error ? error.message : "We could not find that order."}
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link to="/orders">Back to My Orders</Link>
          </Button>
        </div>
      </div>
    );
  }

  const order = data.order;
  const metaInfo = statusMeta(order.status);
  const paymentConfig = settings?.paymentConfig;

  const upiUri = paymentConfig
    ? `upi://pay?pa=${encodeURIComponent(paymentConfig.upi_id)}&pn=${encodeURIComponent(
        paymentConfig.upi_merchant_name || "SumitUSDTora",
      )}&am=${order.inr_amount}&cu=INR&tn=${encodeURIComponent(order.order_code)}`
    : "";

  const qrImageSrc = paymentConfig?.upi_qr_url
    ? paymentConfig.upi_qr_url
    : upiUri
      ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiUri)}`
      : "";

  const handleSubmitPayment = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await submitOrderPaymentApi(order.order_code, {
        paymentReference: utr,
        ...(note.trim() ? { paymentNote: note.trim() } : {}),
      });
      invalidateAll();
      toast.success("Payment reference submitted", {
        description: "Our team will manually verify your funds shortly.",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit payment");
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    { key: "created", label: "Order Created", done: true, time: order.created_at },
    {
      key: "submitted",
      label: "Payment Submitted",
      done: ["payment_submitted", "fund_confirmed", "completed"].includes(order.status),
      time: order.payment_submitted_at,
    },
    {
      key: "confirmed",
      label: "Fund Confirmed (Admin)",
      done: ["fund_confirmed", "completed"].includes(order.status),
      time: order.fund_confirmed_at,
    },
    {
      key: "completed",
      label: "USDT Sent",
      done: order.status === "completed",
      time: order.usdt_sent_at,
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-5 py-12 pb-20">
      <Link to="/orders" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to My Orders
      </Link>

      <div className="mt-5 rounded-3xl border border-border bg-card/85 p-6 shadow-card backdrop-blur-xl md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Order Tracking</p>
            <div className="mt-1 flex items-center gap-3">
              <h1 className="font-mono text-2xl font-extrabold text-primary">{order.order_code}</h1>
              <Badge variant={metaInfo.variant}>{metaInfo.label}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Created {new Date(order.created_at).toLocaleString()} · Auto-refreshes every 8s
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-2xl font-bold">{order.usdt_amount.toFixed(2)} USDT</p>
            <p className="text-sm text-muted-foreground">
              {inr(order.inr_amount)} @ {inr(order.rate_inr)}/USDT
            </p>
          </div>
        </div>

        {/* Status Timeline */}
        {order.status === "rejected" || order.status === "cancelled" ? (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4">
            <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
            <div>
              <p className="font-semibold text-destructive">
                Order {order.status === "rejected" ? "Rejected" : "Cancelled"}
              </p>
              {order.rejected_reason && (
                <p className="mt-1 text-sm text-muted-foreground">Reason: {order.rejected_reason}</p>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-4">
            {steps.map((s, idx) => (
              <div
                key={s.key}
                className={`rounded-2xl border p-3.5 ${
                  s.done ? "border-primary/50 bg-primary/10" : "border-border bg-secondary/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted-foreground">0{idx + 1}</span>
                  {s.done ? (
                    <CheckCircle2 className="size-4 text-primary" />
                  ) : (
                    <Clock className="size-4 text-muted-foreground" />
                  )}
                </div>
                <p className={`mt-2 text-sm font-semibold ${s.done ? "text-foreground" : "text-muted-foreground"}`}>
                  {s.label}
                </p>
                {s.time && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {new Date(s.time).toLocaleTimeString()}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Order Details Summary */}
        <div className="mt-6 grid gap-4 rounded-2xl bg-secondary/60 p-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Destination Network & Wallet</p>
            <p className="mt-1 font-mono text-sm font-semibold">{order.network}</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="break-all font-mono text-xs text-muted-foreground">{order.wallet_address}</p>
              <CopyButton value={order.wallet_address} label="Wallet address" />
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Payment Method</p>
            <p className="mt-1 font-mono text-sm font-semibold">
              {order.payment_method === "UPI" ? "UPI / QR" : "Bank Transfer (NEFT / IMPS)"}
            </p>
            {order.payment_reference && (
              <p className="mt-1 text-xs text-muted-foreground">
                UTR / Ref: <span className="font-mono font-semibold text-foreground">{order.payment_reference}</span>
              </p>
            )}
          </div>
        </div>

        {/* Completed TX Hash */}
        {order.status === "completed" && order.tx_hash && (
          <div className="mt-6 rounded-2xl border border-primary/40 bg-primary/10 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-primary">USDT Sent Successfully!</p>
                <p className="mt-1 break-all font-mono text-xs text-foreground">{order.tx_hash}</p>
              </div>
              <div className="flex items-center gap-2">
                <CopyButton value={order.tx_hash} label="Transaction hash" />
                <a
                  href={explorerUrl(order.network, order.tx_hash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                >
                  View on Explorer <ExternalLink className="size-3" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Payment Instructions + UTR Submission Form when pending_payment */}
        {order.status === "pending_payment" && paymentConfig && (
          <div className="mt-6 grid gap-6 border-t border-border pt-6 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-background/60 p-5">
              {order.payment_method === "UPI" ? (
                <>
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <QrCode className="size-4 text-primary" /> Pay {inr(order.inr_amount)} via UPI
                  </div>
                  {qrImageSrc && (
                    <div className="mt-4 flex justify-center">
                      <img
                        src={qrImageSrc}
                        alt="UPI Payment QR Code"
                        className="size-48 rounded-2xl border border-border bg-white p-2 object-contain"
                      />
                    </div>
                  )}
                  <div className="mt-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2">
                      <div>
                        <p className="text-xs text-muted-foreground">UPI ID</p>
                        <p className="font-mono font-semibold">{paymentConfig.upi_id}</p>
                      </div>
                      <CopyButton value={paymentConfig.upi_id} label="UPI ID" />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Payee: {paymentConfig.upi_merchant_name} · Amount: {inr(order.inr_amount)}
                    </p>
                    <Button asChild variant="outline" size="sm" className="w-full rounded-xl">
                      <a href={upiUri}>Open UPI App</a>
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Landmark className="size-4 text-primary" /> Pay {inr(order.inr_amount)} via NEFT / IMPS
                  </div>
                  <div className="mt-4 space-y-2.5 text-sm">
                    <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2">
                      <div>
                        <p className="text-xs text-muted-foreground">Account Name</p>
                        <p className="font-semibold">{paymentConfig.bank_account_name}</p>
                      </div>
                      <CopyButton value={paymentConfig.bank_account_name} label="Account name" />
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2">
                      <div>
                        <p className="text-xs text-muted-foreground">Account Number</p>
                        <p className="font-mono font-semibold">{paymentConfig.bank_account_number}</p>
                      </div>
                      <CopyButton value={paymentConfig.bank_account_number} label="Account number" />
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2">
                      <div>
                        <p className="text-xs text-muted-foreground">IFSC Code</p>
                        <p className="font-mono font-semibold">{paymentConfig.bank_ifsc}</p>
                      </div>
                      <CopyButton value={paymentConfig.bank_ifsc} label="IFSC" />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {paymentConfig.bank_name} · {paymentConfig.bank_account_type} Account · Use NEFT or IMPS
                    </p>
                  </div>
                </>
              )}
            </div>

            <form onSubmit={handleSubmitPayment} className="space-y-4 rounded-2xl border border-border bg-background/60 p-5">
              <div>
                <h2 className="text-base font-bold">Submit Payment Reference</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  After transferring {inr(order.inr_amount)}, enter your 12-digit UTR / IMPS / UPI reference number.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="utr">UTR / Transaction Reference *</Label>
                <Input
                  id="utr"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  placeholder="e.g. 432198765432"
                  minLength={4}
                  required
                  className="h-11 rounded-xl font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="note">Note (optional)</Label>
                <Input
                  id="note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Sender name or bank"
                  className="h-11 rounded-xl"
                />
              </div>
              <Button type="submit" disabled={submitting} className="h-11 w-full rounded-xl font-bold">
                {submitting ? "Submitting…" : "I Have Paid — Submit UTR"}
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
