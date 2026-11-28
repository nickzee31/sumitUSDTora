import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Clock, Landmark, MessageCircle, QrCode, ShieldCheck, Smartphone, Wallet, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { createOrderApi, useCurrentUser, useInvalidateAppQueries, usePublicSettings } from "@/lib/api";
import type { NetworkId, PaymentMethod } from "@/server/types";

export const RATE = 97;
export const WHATSAPP = "916001050058";
const PRESETS = [5000, 10000, 25000, 50000, 100000];
export const NETWORKS = [
  { id: "TRC20", name: "TRON", time: "~1–3 min", note: "Widely supported, proven track record", addr: "Starts with T" },
  { id: "BEP20", name: "BNB Smart Chain", time: "~1–2 min", note: "Low-cost everyday transfers", addr: "Starts with 0x" },
  { id: "ERC20", name: "Ethereum", time: "~2–10 min", note: "Most established, for larger amounts", addr: "Starts with 0x" },
  { id: "POL", name: "Polygon", time: "~1–3 min", note: "Very low-cost and fast", addr: "Starts with 0x" },
] as const;

export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

function validAddress(net: string, a: string) {
  if (!a) return null;
  if (net === "TRC20") return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(a);
  return /^0x[a-fA-F0-9]{40}$/.test(a);
}

export function Hero() {
  return (
    <section className="relative">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:py-24 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">INR → USDT · via UPI</p>
          <h1 className="mt-4 text-5xl font-extrabold leading-[1.02] tracking-tight md:text-7xl">
            Rupees in.<br /><span className="text-primary">USDT out.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted-foreground">
            Pay from any UPI app and get USDT straight to your own wallet. One flat rate, zero fees, and a real person checking every payment.
          </p>
          <ul className="mt-8 grid max-w-lg gap-3 sm:grid-cols-2">
            {[
              [Smartphone, "Pay with any UPI app"],
              [Zap, "Zero fees on every order"],
              [Wallet, "Your wallet, your keys"],
              [ShieldCheck, "Human-reviewed payments"],
            ].map(([Icon, t]) => {
              const I = Icon as typeof Zap;
              return (
                <li key={t as string} className="flex items-center gap-3 text-sm">
                  <I className="h-5 w-5 text-primary" /> {t as string}
                </li>
              );
            })}
          </ul>
        </div>
        <BuyCard />
      </div>
    </section>
  );
}

export function BuyCard() {
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const { data: settings } = usePublicSettings();
  const invalidateAll = useInvalidateAppQueries();

  const liveRate = settings?.rateInr ?? RATE;
  const upiEnabled = settings?.paymentConfig.upi_enabled ?? true;
  const bankEnabled = settings?.paymentConfig.bank_enabled ?? true;

  const [amount, setAmount] = useState(10000);
  const [net, setNet] = useState<NetworkId>("TRC20");
  const [addr, setAddr] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [submitting, setSubmitting] = useState(false);
  const [secs, setSecs] = useState(30);

  useEffect(() => {
    const t = setInterval(() => setSecs((s) => (s <= 1 ? 30 : s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (paymentMethod === "UPI" && !upiEnabled && bankEnabled) {
      setPaymentMethod("BANK");
    } else if (paymentMethod === "BANK" && !bankEnabled && upiEnabled) {
      setPaymentMethod("UPI");
    }
  }, [upiEnabled, bankEnabled, paymentMethod]);

  const usdt = useMemo(() => (amount > 0 ? amount / liveRate : 0), [amount, liveRate]);
  const ok = validAddress(net, addr.trim());
  const network = NETWORKS.find((n) => n.id === net)!;
  const tooLow = amount < 500;
  const isAdmin = user?.role === "admin";

  const handlePlaceOrder = async () => {
    if (!ok || tooLow || isAdmin) return;
    if (!user) {
      toast.info("Please sign in to place an order", {
        description: "Your order will be tracked live in your account.",
      });
      await navigate({ to: "/auth" });
      return;
    }

    setSubmitting(true);
    try {
      const { order } = await createOrderApi({
        inrAmount: amount,
        network: net,
        walletAddress: addr.trim(),
        paymentMethod,
      });
      invalidateAll();
      toast.success(`Order ${order.order_code} created`, {
        description: "Complete your payment and submit the UTR reference.",
      });
      await navigate({ to: "/orders/$orderCode", params: { orderCode: order.order_code } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create order");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="buy" className="scroll-mt-24 rounded-3xl border border-border bg-card/85 p-6 shadow-card backdrop-blur-xl md:p-8">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Buy USDT</h2>
        <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 font-mono text-xs text-muted-foreground">
          <Clock className="h-3 w-3" /> Rate refresh 00:{String(secs).padStart(2, "0")}
        </span>
      </div>

      <label className="mt-6 block text-sm text-muted-foreground">You pay</label>
      <div className="mt-2 flex items-center rounded-2xl border border-input bg-background px-4">
        <span className="text-2xl font-bold text-muted-foreground">₹</span>
        <Input
          type="number" inputMode="numeric" min={0} value={amount || ""}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="h-16 border-0 bg-transparent text-3xl font-bold shadow-none focus-visible:ring-0 md:text-3xl"
          aria-label="Amount in INR"
        />
        <span className="font-mono text-sm text-muted-foreground">INR</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p} type="button" onClick={() => setAmount(p)}
            className={`rounded-full border px-3 py-1 text-sm transition ${amount === p ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>
            {inr(p)}
          </button>
        ))}
      </div>

      <div className="mt-5 rounded-2xl bg-secondary p-4">
        <div className="text-sm text-muted-foreground">You receive</div>
        <div className="mt-1 font-mono text-3xl font-semibold text-primary">{usdt.toFixed(2)} <span className="text-base">USDT</span></div>
        <div className="mt-3 flex justify-between text-xs text-muted-foreground">
          <span>1 USDT = {inr(liveRate)}</span><span>Fees ₹0</span>
        </div>
      </div>

      <div className="mt-5 text-sm text-muted-foreground">Payment method</div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {upiEnabled && (
          <button
            type="button"
            onClick={() => setPaymentMethod("UPI")}
            className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
              paymentMethod === "UPI" ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <QrCode className="size-4" /> UPI / QR
          </button>
        )}
        {bankEnabled && (
          <button
            type="button"
            onClick={() => setPaymentMethod("BANK")}
            className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
              paymentMethod === "BANK" ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <Landmark className="size-4" /> Bank (NEFT/IMPS)
          </button>
        )}
      </div>

      <div className="mt-5 text-sm text-muted-foreground">Network</div>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {NETWORKS.map((n) => (
          <button key={n.id} type="button" onClick={() => setNet(n.id)}
            className={`rounded-xl border py-2 font-mono text-xs transition ${net === n.id ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>
            {n.id}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{network.name} · {network.time} settlement · {network.addr}</p>

      <Input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder={`Your ${net} wallet address`}
        className="mt-4 h-12 rounded-xl font-mono text-sm" aria-label="Wallet address" />
      {ok === false && <p className="mt-2 text-xs text-destructive">This doesn't look like a valid {net} address.</p>}
      {ok && <p className="mt-2 flex items-center gap-1 text-xs text-primary"><Check className="h-3 w-3" /> Address format looks right</p>}

      <Button
        type="button"
        disabled={!ok || tooLow || submitting || isAdmin}
        onClick={handlePlaceOrder}
        size="lg"
        className="mt-5 h-14 w-full rounded-2xl text-base font-bold"
      >
        {isAdmin ? (
          <span>Admin accounts cannot place orders</span>
        ) : submitting ? (
          <span>Creating order…</span>
        ) : ok && !tooLow ? (
          <span className="flex items-center gap-2">
            {user ? `Place order (${paymentMethod})` : "Sign in & place order"} <ArrowRight className="size-4" />
          </span>
        ) : (
          <span>{tooLow ? "Minimum ₹500" : "Enter your wallet address"}</span>
        )}
      </Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Pay via {paymentMethod === "UPI" ? "UPI QR / ID" : "NEFT / IMPS"} · Track live order status
      </p>
    </div>
  );
}

export function Steps() {
  const steps = [
    ["Enter amount", "Choose how much INR to spend and see exactly how much USDT you'll get."],
    ["Pick network & wallet", "Select TRC20, BEP20, ERC20 or Polygon and paste your own address."],
    ["Pay by UPI", "Our team sends payment details and checks your UPI payment personally."],
    ["Receive USDT", "USDT lands in your wallet, usually within minutes."],
  ] as const;
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">How it works</p>
      <h2 className="mt-3 text-4xl font-extrabold tracking-tight md:text-5xl">Four steps. No surprises.</h2>
      <ol className="mt-10 grid gap-4 md:grid-cols-4">
        {steps.map(([t, d], i) => (
          <li key={t} className="rounded-2xl border border-border bg-card/80 p-6 backdrop-blur">
            <span className="font-mono text-sm text-accent">0{i + 1}</span>
            <h3 className="mt-3 text-lg font-bold">{t}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{d}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Networks() {
  return (
    <section id="networks" className="scroll-mt-20 border-y border-border bg-card/50 backdrop-blur">
      <div className="mx-auto max-w-6xl px-5 py-20">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Your wallet. Your network.</p>
        <h2 className="mt-3 text-4xl font-extrabold tracking-tight md:text-5xl">Match the network, every time.</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {NETWORKS.map((n) => (
            <div key={n.id} className="rounded-2xl border border-border bg-background p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm text-primary">{n.id}</span>
                <span className="text-xs text-muted-foreground">{n.time}</span>
              </div>
              <h3 className="mt-4 text-xl font-bold">{n.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{n.note}</p>
              <p className="mt-4 font-mono text-xs text-muted-foreground">{n.addr}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 rounded-2xl border border-accent/40 bg-accent/10 p-5 text-sm">
          <strong className="text-accent">Before you paste an address:</strong>{" "}
          use a wallet you control and make sure it supports the network you picked — crypto transfers cannot be reversed.
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  const qs = [
    ["What rate will I get?", `A flat ${inr(RATE)} per USDT with no service or platform fees. What you see is what you receive.`],
    ["Which networks can I use?", "TRC20 (TRON), BEP20 (BNB Smart Chain), ERC20 (Ethereum) and Polygon (POL)."],
    ["How fast is settlement?", "Usually 1–10 minutes after our team confirms your UPI payment, depending on the network."],
    ["Is there an order limit?", "3 orders per day. Once you've completed 5 orders, you can place 6 per day."],
    ["What if I send to the wrong address?", "Blockchain transfers are final, so please double-check your address and network. Message us before paying if you're unsure."],
  ] as const;
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-20">
      <h2 className="text-4xl font-extrabold tracking-tight md:text-5xl">Straight answers.</h2>
      <Accordion type="single" collapsible className="mt-8">
        {qs.map(([q, a]) => (
          <AccordionItem key={q} value={q}>
            <AccordionTrigger className="text-left text-lg">{q}</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

export function Support() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20">
      <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-primary p-8 text-primary-foreground md:flex-row md:items-center md:p-12">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">Talk to a real person.</h2>
          <p className="mt-2 opacity-80">Payment question or order update — our team replies on WhatsApp.</p>
        </div>
        <Button asChild size="lg" variant="secondary" className="h-14 rounded-2xl px-6 text-base">
          <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp +91 60010 50058</a>
        </Button>
      </div>
    </section>
  );
}
