import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, Headset, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero, meta } from "@/components/site/Layout";

export const Route = createFileRoute("/about")({
  head: () => meta("About SumitUSDTora — Lucknow-based INR to USDT service", "Real people review every order. Zero service fees. USDT sent straight to your own wallet."),
  component: About,
});

const POINTS = [
  [Users, "Real people review every order", "Each payment is checked by our team before USDT is sent — no bots deciding your money."],
  [Eye, "Proof you can check", "Completed orders show a blockchain transaction ID you can verify yourself on a public explorer."],
  [ShieldCheck, "We never hold your crypto", "USDT goes straight to your own wallet. We never ask for your seed phrase, PIN or OTP."],
  [Headset, "Support that answers", "Talk to us on WhatsApp with your order reference whenever you need help."],
] as const;

function About() {
  return (
    <>
      <PageHero eyebrow="About us" title="Buying USDT in India, made simple and honest."
        sub="SumitUSDTora is an INR-to-USDT service based in Lucknow, Uttar Pradesh, helping Indian buyers for over 4 years. You pay by UPI, we verify your payment, and we send USDT to your own wallet on TRC20, BEP20, ERC20 or Polygon — with zero service fees." />
      <div className="mx-auto grid max-w-5xl gap-4 px-5 md:grid-cols-2">
        {POINTS.map(([I, t, d]) => (
          <div key={t} className="rounded-3xl border border-border bg-card/80 p-6 backdrop-blur">
            <I className="size-6 text-primary" />
            <h2 className="mt-4 text-xl font-bold">{t}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{d}</p>
          </div>
        ))}
      </div>
      <section className="mx-auto max-w-5xl px-5 py-16">
        <div className="rounded-3xl border border-accent/40 bg-accent/10 p-8">
          <h2 className="text-2xl font-bold">Our commitments</h2>
          <p className="mt-2 text-sm text-muted-foreground">Registered business · GSTIN <strong className="text-foreground">09BGVPS8548F1ZE</strong> · Lucknow, Uttar Pradesh</p>
          <ul className="mt-5 space-y-2">
            <li>• The rate on your quote is the rate you get.</li>
            <li>• If we cannot deliver, we refund within 24 hours — see our <Link to="/refund-policy" className="text-primary underline">refund policy</Link>.</li>
            <li>• Your personal details and payment screenshots stay private.</li>
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild><Link to="/exchange">Buy USDT now</Link></Button>
            <Button asChild variant="outline"><Link to="/guides">Read our guides</Link></Button>
          </div>
        </div>
      </section>
    </>
  );
}
