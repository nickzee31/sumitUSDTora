import { useEffect, useState } from "react";
import { Crown, Star, TrendingDown } from "lucide-react";
import { RATE, inr } from "./sections";

const STATS = [
  { label: "Orders completed", value: "32,680+" },
  { label: "USDT delivered", value: "2.8M+", usdt: true },
  { label: "Customer rating", value: "4.7", star: true },
  { label: "Happy customers", value: "7,559" },
];

const NET_STYLE: Record<string, string> = {
  TRC20: "bg-destructive/20 text-destructive",
  BEP20: "bg-accent/20 text-accent",
  ERC20: "bg-chart-3/25 text-chart-3",
  POL: "bg-chart-4/25 text-chart-4",
};
const NETS = Object.keys(NET_STYLE);

type Trade = { id: number; amount: number; user: string; net: string; mins: number };

const SEED: Trade[] = [
  { id: 1, amount: 595, user: "649•••93", net: "TRC20", mins: 2 },
  { id: 2, amount: 1326, user: "494•••25", net: "BEP20", mins: 8 },
  { id: 3, amount: 1436, user: "280•••61", net: "BEP20", mins: 15 },
  { id: 4, amount: 322, user: "216•••70", net: "ERC20", mins: 15 },
  { id: 5, amount: 1195, user: "748•••67", net: "POL", mins: 15 },
  { id: 6, amount: 5.15, user: "881•••96", net: "TRC20", mins: 480 },
];

const ago = (m: number) => (m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`);

export function Community() {
  const [trades, setTrades] = useState(SEED);
  useEffect(() => {
    const t = setInterval(() => {
      setTrades((prev) => {
        const r = Math.random;
        const next: Trade = {
          id: Date.now(),
          amount: Math.round(100 + r() * 1400),
          user: `${100 + Math.floor(r() * 900)}•••${10 + Math.floor(r() * 90)}`,
          net: NETS[Math.floor(r() * NETS.length)] ?? "TRC20",
          mins: 0,
        };
        return [next, ...prev.map((p) => ({ ...p, mins: p.mins + 1 }))].slice(0, 6);
      });
    }, 20000);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">The SumitUSDTora community</p>
      <h2 className="mt-3 text-4xl font-extrabold tracking-tight md:text-5xl">Every exchange is personal.</h2>

      <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STATS.map((s) => (
          <div key={s.label} className="rounded-2xl border border-border border-l-primary border-l-2 bg-card/80 p-5 backdrop-blur">
            <p className="text-sm text-muted-foreground">{s.label}</p>
            <p className="mt-2 flex items-center gap-2 text-3xl font-extrabold tracking-tight md:text-4xl">
              {s.usdt && <span className="grid size-7 place-items-center rounded-full bg-primary text-sm text-primary-foreground">₮</span>}
              {s.value}
              {s.star && <Star className="size-6 fill-accent text-accent" />}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Business-reported totals, plus completed activity on this site.</p>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="rounded-3xl border border-border bg-card/80 p-6 backdrop-blur">
          <h3 className="flex items-center gap-2 text-xl font-bold">
            <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" /><span className="relative inline-flex size-2.5 rounded-full bg-primary" /></span>
            Recent trades
          </h3>
          <ul className="mt-4 divide-y divide-border">
            {trades.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-3 animate-in fade-in slide-in-from-top-2 duration-500">
                <span className={`grid size-9 shrink-0 place-items-center rounded-full font-mono text-[10px] font-semibold ${NET_STYLE[t.net]}`}>{t.net.slice(0, 3)}</span>
                <span className="font-mono font-semibold">{t.amount.toFixed(2)} USDT</span>
                <span className="hidden text-sm text-muted-foreground sm:inline">· User {t.user}</span>
                <span className="ml-auto text-sm text-muted-foreground">{t.net} · {ago(t.mins)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Feed includes illustrative activity.</p>
        </div>

        <div className="rounded-3xl border border-border bg-card/80 p-6 backdrop-blur">
          <h3 className="flex items-center gap-2 text-xl font-bold"><TrendingDown className="size-5 text-primary" /> Zero fees, every order</h3>
          <p className="mt-3 text-muted-foreground">No service fee and no platform fee. You get the full USDT at the displayed rate of {inr(RATE)}.</p>
          <div className="mt-6 flex gap-3 rounded-2xl bg-primary/10 p-5">
            <Crown className="size-5 shrink-0 text-accent" />
            <div>
              <p className="font-bold">Loyal customer tier</p>
              <p className="text-sm text-muted-foreground">After 5 completed orders: 6 orders per day (instead of 3).</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
