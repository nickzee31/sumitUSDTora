import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LogOut, Menu, MessageCircle, Shield, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import mark from "@/assets/govinda-mark.png.asset.json";
import { logoutApi, useCurrentUser, useInvalidateAppQueries } from "@/lib/api";
import { WHATSAPP } from "./sections";

const TABS = [
  { to: "/", label: "Buy USDT" },
  { to: "/exchange", label: "Live exchange" },
  { to: "/guides", label: "Guides" },
  { to: "/about", label: "About" },
  { to: "/faq", label: "FAQ" },
  { to: "/refund-policy", label: "Refunds" },
] as const;

export function Logo() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="SumitUSDTora home">
      <img src={mark.url} alt="" width={40} height={40} className="size-9 object-contain" />
      <span className="whitespace-nowrap text-lg font-extrabold tracking-tight">
        Sumit<span className="text-primary">USDTora</span>
      </span>
    </Link>
  );
}

export function AnimatedBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="bg-grid absolute inset-0" />
      <div className="orb orb-a" />
      <div className="orb orb-b" />
      <div className="orb orb-c" />
      {Array.from({ length: 14 }).map((_, i) => (
        <span key={i} className="coin" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 1.7) % 18}s`, animationDuration: `${14 + (i % 5) * 3}s` }}>₮</span>
      ))}
    </div>
  );
}

const STRIP_NETS = ["TRC20", "BEP20", "ERC20", "POL"];
function randomTrade() {
  const r = Math.random;
  return {
    user: `${100 + Math.floor(r() * 900)}•••${10 + Math.floor(r() * 90)}`,
    amount: (Math.round(20 + r() * 1500) + (r() < 0.2 ? 0.15 : 0)).toFixed(2),
    net: STRIP_NETS[Math.floor(r() * STRIP_NETS.length)] ?? "TRC20",
  };
}

function TradeStrip() {
  const [trade, setTrade] = useState({ user: "284•••79", amount: "120.00", net: "ERC20" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => { setTrade(randomTrade()); setTick((n) => n + 1); }, 5000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="border-t border-border bg-secondary/60" aria-live="polite">
      <div key={tick} className="mx-auto flex h-10 max-w-7xl items-center justify-center gap-1.5 px-3 text-xs whitespace-nowrap sm:gap-2 sm:px-5 sm:text-sm animate-in fade-in slide-in-from-bottom-2 duration-500">
        <span className="size-2 shrink-0 rounded-full bg-primary" />
        <span className="truncate text-muted-foreground">User {trade.user} bought</span>
        <span className="grid size-4 shrink-0 place-items-center rounded-full bg-primary text-[10px] text-primary-foreground">₮</span>
        <span className="shrink-0 font-mono font-semibold text-primary">{trade.amount} USDT</span>
        <span className="shrink-0 rounded-full border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:px-2 sm:text-xs">{trade.net}</span>
      </div>
    </div>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const { data: user } = useCurrentUser();
  const invalidateAll = useInvalidateAppQueries();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logoutApi();
      invalidateAll();
      toast.success("Signed out");
      setOpen(false);
      await navigate({ to: "/" });
    } catch {
      toast.error("Failed to sign out");
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-3 px-5">
        <Logo />
        <nav className="hidden items-center gap-1 text-sm font-medium lg:flex">
          {TABS.map((t) => (
            <Link key={t.to} to={t.to} activeOptions={{ exact: true }}
              className="rounded-full px-3.5 py-2 text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "bg-secondary text-foreground" }}>
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 sm:flex">
          {user ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/orders">My Orders</Link>
              </Button>
              {user.role === "admin" && (
                <Button asChild variant="outline" size="sm" className="gap-1.5 border-primary/40 text-primary">
                  <Link to="/admin"><Shield className="size-3.5" /> Admin</Link>
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={handleLogout} className="gap-1.5 text-muted-foreground">
                <LogOut className="size-3.5" /> Sign out
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost"><Link to="/auth">Sign in</Link></Button>
              <Button asChild><Link to="/signup">Get started</Link></Button>
            </>
          )}
        </div>
        <button className="lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav className="border-t border-border px-5 py-4 lg:hidden">
          {TABS.map((t) => (
            <Link key={t.to} to={t.to} onClick={() => setOpen(false)} activeOptions={{ exact: true }}
              className="block rounded-lg px-3 py-2.5 text-muted-foreground" activeProps={{ className: "bg-secondary text-foreground" }}>
              {t.label}
            </Link>
          ))}
          <div className="mt-3 grid grid-cols-2 gap-2">
            {user ? (
              <>
                <Button asChild variant="outline"><Link to="/orders" onClick={() => setOpen(false)}>My Orders</Link></Button>
                {user.role === "admin" && (
                  <Button asChild><Link to="/admin" onClick={() => setOpen(false)}>Admin Panel</Link></Button>
                )}
                <Button
                  variant="ghost"
                  onClick={handleLogout}
                  className={user.role === "admin" ? "col-span-2 gap-1.5" : "gap-1.5"}
                >
                  <LogOut className="size-3.5" /> Sign out
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="outline"><Link to="/auth" onClick={() => setOpen(false)}>Sign in</Link></Button>
                <Button asChild><Link to="/signup" onClick={() => setOpen(false)}>Get started</Link></Button>
              </>
            )}
          </div>
        </nav>
      )}
      <TradeStrip />
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border bg-background/60 backdrop-blur">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-muted-foreground">INR-to-USDT service based in Lucknow, Uttar Pradesh. GSTIN 09BGVPS8548F1ZE.</p>
        </div>
        <div className="grid gap-2 text-sm">
          {TABS.map((t) => <Link key={t.to} to={t.to} className="text-muted-foreground hover:text-foreground">{t.label}</Link>)}
        </div>
        <div className="text-sm text-muted-foreground">
          <p>Crypto transfers cannot be reversed. Always double-check your wallet address and network.</p>
          <p className="mt-4">© {new Date().getFullYear()} SumitUSDTora</p>
        </div>
      </div>
    </footer>
  );
}

export function PageHero({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <section className="mx-auto max-w-4xl px-5 pt-16 pb-10 text-center md:pt-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
      <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">{title}</h1>
      {sub && <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">{sub}</p>}
    </section>
  );
}

export function meta(title: string, description: string) {
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
