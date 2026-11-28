import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHero, meta } from "@/components/site/Layout";

export const Route = createFileRoute("/refund-policy")({
  head: () => meta("Refund & dispute policy — SumitUSDTora", "If we cannot deliver your USDT after receiving payment, we refund your full INR amount within 24 hours."),
  component: Refunds,
});

const SECTIONS = [
  ["When you get a refund", "You are refunded in full if your payment is received but we cannot complete the order — for example, if we decline the order during review or cannot send USDT."],
  ["How refunds are paid", "Refunds go back to the same UPI account or bank account the payment came from. We do not refund to third-party accounts."],
  ["When a refund is not possible", "Once USDT has been sent to the wallet address and network you entered, the blockchain transfer cannot be reversed. Please double-check your address and network before you submit an order."],
  ["Payment not matched", "If we cannot find your payment, your order shows a reason. Send us your order reference and the payment screenshot on WhatsApp so we can trace it with you."],
  ["Raising a dispute", "Message our WhatsApp support with your order reference, UTR number and a short description. We reply as quickly as we can and keep you updated until it is resolved."],
] as const;

function Refunds() {
  return (
    <>
      <PageHero eyebrow="Policy" title="Refund & dispute policy" />
      <div className="mx-auto max-w-3xl px-5 pb-20">
        <div className="rounded-3xl border border-primary/50 bg-primary/10 p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">Our promise</p>
          <p className="mt-2 text-lg">If we cannot deliver your USDT after receiving your payment, we refund your full INR amount within <strong>24 hours</strong>.</p>
        </div>
        <div className="mt-6 space-y-4">
          {SECTIONS.map(([t, d], i) => (
            <section key={t} className="rounded-2xl border border-border bg-card/80 p-6 backdrop-blur">
              <h2 className="text-lg font-bold"><span className="mr-2 font-mono text-accent">{i + 1}.</span>{t}</h2>
              <p className="mt-2 text-muted-foreground">{d}</p>
            </section>
          ))}
          <p className="text-sm text-muted-foreground">See our <Link to="/faq" className="text-primary underline">FAQ</Link> for more details.</p>
        </div>
      </div>
    </>
  );
}
