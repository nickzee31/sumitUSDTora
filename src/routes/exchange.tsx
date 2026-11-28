import { createFileRoute } from "@tanstack/react-router";
import { BuyCard, RATE, inr } from "@/components/site/sections";
import { PageHero, meta } from "@/components/site/Layout";
import { usePublicSettings } from "@/lib/api";

export const Route = createFileRoute("/exchange")({
  head: () => meta("Live exchange — INR to USDT | SumitUSDTora", "Instant INR to USDT quotes with team-reviewed payments and a transparent rate history."),
  component: Exchange,
});

function Exchange() {
  const { data: settings } = usePublicSettings();
  const rateInr = settings?.rateInr ?? RATE;
  const history = settings?.rateHistory ?? [];

  return (
    <>
      <PageHero eyebrow="SumitUSDTora · Exchange" title="INR to USDT" sub="Instant quotes. Team-reviewed payments." />
      <div className="mx-auto grid max-w-6xl gap-6 px-5 pb-20 lg:grid-cols-[1.1fr_1fr]">
        <BuyCard />
        <div className="rounded-3xl border border-border bg-card/80 p-6 backdrop-blur md:p-8">
          <p className="text-sm text-muted-foreground">SumitUSDTora live rate</p>
          <p className="mt-2 font-mono text-5xl font-semibold text-primary">
            {inr(rateInr)} <span className="text-base text-muted-foreground">per USDT</span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {history.length > 0 ? `${history.length} recorded rate updates` : "Live rate"}
          </p>

          <div className="mt-6 rounded-2xl border border-border bg-secondary/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recent rate updates</p>
            <div className="mt-3 space-y-2 max-h-48 overflow-y-auto pr-1">
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">1 USDT = {inr(rateInr)}</p>
              ) : (
                history.slice(0, 8).map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-foreground">{inr(item.rate_inr)} / USDT</span>
                    <span className="text-muted-foreground">{new Date(item.created_at).toLocaleString()}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <ul className="mt-6 space-y-2 text-sm text-muted-foreground">
            <li>Shows every change to our rate. The rate on your order is locked when created.</li>
            <li>USDT is sent manually after payment verification by our admin team.</li>
          </ul>
        </div>
      </div>
    </>
  );
}
