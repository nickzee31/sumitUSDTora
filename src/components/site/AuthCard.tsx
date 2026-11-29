import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import mark from "@/assets/govinda-mark.png.asset.json";
import { TurnstileWidget } from "@/components/site/TurnstileWidget";
import { loginApi, registerApi, useInvalidateAppQueries, usePublicSettings } from "@/lib/api";

export const DEMO_CUSTOMER = {
  email: "demo@govindausdt.com",
  password: "DemoUser@2026",
};

export function AuthCard({ mode }: { mode: "signin" | "signup" }) {
  const signup = mode === "signup";
  const navigate = useNavigate();
  const invalidateAll = useInvalidateAppQueries();
  const { data: settings } = usePublicSettings();
  const turnstileSiteKey = settings?.turnstileSiteKey || import.meta.env["VITE_TURNSTILE_SITE_KEY"] || null;

  const [name, setName] = useState("");
  const [email, setEmail] = useState(signup ? "" : DEMO_CUSTOMER.email);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState(signup ? "" : DEMO_CUSTOMER.password);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (turnstileSiteKey && !turnstileToken) {
      toast.error("Please complete the human verification check.");
      return;
    }
    setLoading(true);
    try {
      const res = signup
        ? await registerApi({ name, email, phone, password, ...(turnstileToken ? { turnstileToken } : {}) })
        : await loginApi({ email, password, ...(turnstileToken ? { turnstileToken } : {}) });

      invalidateAll();
      toast.success(signup ? "Account created" : "Signed in", {
        description: `Welcome${res.user.name ? `, ${res.user.name}` : ""}!`,
      });
      if (res.user.role === "admin") {
        await navigate({ to: "/admin" });
      } else {
        await navigate({ to: "/orders" });
      }
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      toast.error(err instanceof Error ? err.message : "Authentication failed", {
        duration: Infinity,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-5 py-16 md:py-24">
      <div className="rounded-3xl border border-border bg-card/85 p-8 shadow-card backdrop-blur-xl">
        <img src={mark.url} alt="SumitUSDTora" className="mx-auto size-14" />
        <h1 className="mt-5 text-center text-3xl font-extrabold tracking-tight">
          {signup ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          {signup ? "Start buying USDT with UPI or Bank transfer." : "Sign in to place and track your orders."}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {signup && (
            <div className="space-y-2">
              <Label htmlFor="name">Full name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Rajesh Sharma"
                required
                className="h-12 rounded-xl"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="h-12 rounded-xl"
            />
          </div>
          {signup && (
            <div className="space-y-2">
              <Label htmlFor="phone">Mobile number</Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                required
                className="h-12 rounded-xl"
              />
            </div>
          )}
          <div className="space-y-2">
            <div className="flex justify-between">
              <Label htmlFor="password">Password</Label>
            </div>
            <Input
              id="password"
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
            {loading ? "Please wait…" : signup ? "Create account" : "Sign in"}
          </Button>
        </form>

        {!signup && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-border bg-secondary/50 p-3 text-xs">
            <span className="text-muted-foreground">Demo Customer:</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl text-xs"
              onClick={() => {
                setEmail(DEMO_CUSTOMER.email);
                setPassword(DEMO_CUSTOMER.password);
              }}
            >
              Fill Demo Customer
            </Button>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {signup ? "Already have an account? " : "New to SumitUSDTora? "}
          <Link to={signup ? "/auth" : "/signup"} className="font-semibold text-primary">
            {signup ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </div>
    </div>
  );
}
