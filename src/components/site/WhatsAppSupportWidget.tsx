import { useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { usePublicSettings } from "@/lib/api";
import type { SupportConfig } from "@/server/types";

const FALLBACK_SUPPORT: SupportConfig = {
  whatsapp_number: "916001050058",
  title: "WhatsApp support",
  subtitle: "SumitUSDTora customer care",
  quick_messages: [
    { id: "qm-1", label: "Order status", message: "Hi SumitUSDTora, I need an update on my order status." },
    {
      id: "qm-2",
      label: "Payment done, USDT not received",
      message: "Hi SumitUSDTora, I have completed the payment, please help check my USDT transfer.",
    },
    {
      id: "qm-3",
      label: "Wrong wallet / network",
      message: "Hi SumitUSDTora, I need help regarding wallet address or network selection.",
    },
    { id: "qm-4", label: "UPI payment issue", message: "Hi SumitUSDTora, I am facing an issue with UPI payment." },
    {
      id: "qm-5",
      label: "Rates & limits",
      message: "Hi SumitUSDTora, I have a question about current USDT rates and order limits.",
    },
    { id: "qm-6", label: "Account help", message: "Hi SumitUSDTora, I need help with my account." },
  ],
};

function WhatsAppIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  );
}

export function WhatsAppSupportWidget() {
  const [open, setOpen] = useState(false);
  const { data: settings } = usePublicSettings();
  const support = settings?.supportConfig ?? FALLBACK_SUPPORT;
  const number = support.whatsapp_number.replace(/\D/g, "") || FALLBACK_SUPPORT.whatsapp_number;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label={support.title}
          className="w-[330px] max-w-[calc(100vw-2.5rem)] rounded-3xl border border-border bg-card/95 p-5 shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-foreground">{support.title}</h3>
              <p className="text-xs text-muted-foreground">{support.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close support menu"
              className="rounded-full p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-4 space-y-2 max-h-72 overflow-y-auto pr-0.5">
            {support.quick_messages.map((item) => {
              const href = `https://wa.me/${number}?text=${encodeURIComponent(item.message)}`;
              return (
                <a
                  key={item.id}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background/70 px-3.5 py-2.5 text-sm font-medium text-foreground transition hover:border-primary/60 hover:bg-primary/10"
                >
                  <span className="truncate">{item.label}</span>
                  <WhatsAppIcon className="size-4 shrink-0 text-primary" />
                </a>
              );
            })}
          </div>

          <div className="mt-4 border-t border-border pt-3 text-center">
            <a
              href={`https://wa.me/${number}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              <MessageCircle className="size-3.5" /> Or just open chat
            </a>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="WhatsApp support"
        aria-expanded={open}
        className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground shadow-card transition hover:scale-105"
      >
        <WhatsAppIcon className="size-5" />
        <span>Support</span>
      </button>
    </div>
  );
}
