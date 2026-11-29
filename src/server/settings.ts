import { recordAuditLog } from "./audit";
import { randomId } from "./crypto";
import type { D1Database, PaymentConfig, PublicUser, RateHistoryRow, SupportConfig } from "./types";

export const DEFAULT_SUPPORT_CONFIG: SupportConfig = {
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

export const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  upi_enabled: true,
  upi_id: "sumitusdtora@upi",
  upi_merchant_name: "SumitUSDTora",
  upi_qr_url: "",
  bank_enabled: true,
  bank_name: "HDFC Bank",
  bank_account_name: "SumitUSDTora Services",
  bank_account_number: "50200012345678",
  bank_ifsc: "HDFC0001234",
  bank_account_type: "Current",
};

export async function getCurrentRate(db: D1Database): Promise<number> {
  const row = await db
    .prepare(`SELECT value FROM settings WHERE key = 'usdt_inr_rate' LIMIT 1`)
    .first<{ value: string }>();
  const parsed = Number(row?.value ?? "97");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 97;
}

export async function getPaymentConfig(db: D1Database): Promise<PaymentConfig> {
  const row = await db
    .prepare(`SELECT value FROM settings WHERE key = 'payment_config' LIMIT 1`)
    .first<{ value: string }>();
  if (!row?.value) return DEFAULT_PAYMENT_CONFIG;
  try {
    const parsed = JSON.parse(row.value) as Partial<PaymentConfig>;
    return { ...DEFAULT_PAYMENT_CONFIG, ...parsed };
  } catch {
    return DEFAULT_PAYMENT_CONFIG;
  }
}

export async function getRateHistory(
  db: D1Database,
  limit = 30,
  includeActor = false,
): Promise<RateHistoryRow[]> {
  const columns = includeActor ? "id, rate_inr, changed_by, created_at" : "id, rate_inr, created_at";
  const rows = await db
    .prepare(`SELECT ${columns} FROM rate_history ORDER BY created_at DESC LIMIT ?`)
    .bind(limit)
    .all<RateHistoryRow>();
  return rows.results ?? [];
}

export async function getSupportConfig(db: D1Database): Promise<SupportConfig> {
  const row = await db
    .prepare(`SELECT value FROM settings WHERE key = 'support_config' LIMIT 1`)
    .first<{ value: string }>();
  if (!row?.value) return DEFAULT_SUPPORT_CONFIG;
  try {
    const parsed = JSON.parse(row.value) as Partial<SupportConfig>;
    return {
      whatsapp_number: parsed.whatsapp_number || DEFAULT_SUPPORT_CONFIG.whatsapp_number,
      title: parsed.title || DEFAULT_SUPPORT_CONFIG.title,
      subtitle: parsed.subtitle || DEFAULT_SUPPORT_CONFIG.subtitle,
      quick_messages: Array.isArray(parsed.quick_messages)
        ? parsed.quick_messages
        : DEFAULT_SUPPORT_CONFIG.quick_messages,
    };
  } catch {
    return DEFAULT_SUPPORT_CONFIG;
  }
}

export async function getPublicSettings(db: D1Database) {
  const [rateInr, paymentConfig, rateHistory, supportConfig] = await Promise.all([
    getCurrentRate(db),
    getPaymentConfig(db),
    getRateHistory(db, 30),
    getSupportConfig(db),
  ]);
  return { rateInr, paymentConfig, rateHistory, supportConfig };
}

export async function updateRate(
  db: D1Database,
  actor: PublicUser,
  newRateInr: number,
  ipAddress: string | null,
): Promise<{ rateInr: number } | { error: string; status: number }> {
  if (!Number.isFinite(newRateInr) || newRateInr < 1 || newRateInr > 1000) {
    return { error: "Rate must be between ₹1 and ₹1000 per USDT.", status: 400 };
  }
  const rounded = Math.round(newRateInr * 100) / 100;
  const previousRate = await getCurrentRate(db);

  await db
    .prepare(
      `INSERT INTO settings (key, value, updated_by, updated_at)
       VALUES ('usdt_inr_rate', ?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         updated_by = excluded.updated_by,
         updated_at = datetime('now')`,
    )
    .bind(String(rounded), actor.id)
    .run();

  await db
    .prepare(`INSERT INTO rate_history (id, rate_inr, changed_by) VALUES (?, ?, ?)`)
    .bind(randomId(), rounded, actor.email)
    .run();

  await recordAuditLog(db, {
    actor,
    action: "RATE_UPDATED",
    entityType: "settings",
    entityId: "usdt_inr_rate",
    details: { previous_rate_inr: previousRate, new_rate_inr: rounded },
    ipAddress,
  });

  return { rateInr: rounded };
}

export async function updatePaymentConfig(
  db: D1Database,
  actor: PublicUser,
  input: Partial<PaymentConfig>,
  ipAddress: string | null,
): Promise<{ paymentConfig: PaymentConfig } | { error: string; status: number }> {
  const previous = await getPaymentConfig(db);
  const next: PaymentConfig = {
    upi_enabled: input.upi_enabled ?? previous.upi_enabled,
    upi_id: (input.upi_id ?? previous.upi_id).trim(),
    upi_merchant_name: (input.upi_merchant_name ?? previous.upi_merchant_name).trim(),
    upi_qr_url: (input.upi_qr_url ?? previous.upi_qr_url).trim(),
    bank_enabled: input.bank_enabled ?? previous.bank_enabled,
    bank_name: (input.bank_name ?? previous.bank_name).trim(),
    bank_account_name: (input.bank_account_name ?? previous.bank_account_name).trim(),
    bank_account_number: (input.bank_account_number ?? previous.bank_account_number).trim(),
    bank_ifsc: (input.bank_ifsc ?? previous.bank_ifsc).trim().toUpperCase(),
    bank_account_type: (input.bank_account_type ?? previous.bank_account_type).trim() || "Current",
  };

  if (!next.upi_enabled && !next.bank_enabled) {
    return { error: "At least one payment method (UPI or Bank) must be enabled.", status: 400 };
  }
  if (next.upi_enabled && !next.upi_id) {
    return { error: "UPI ID is required when UPI is enabled.", status: 400 };
  }
  if (next.bank_enabled && (!next.bank_name || !next.bank_account_name || !next.bank_account_number || !next.bank_ifsc)) {
    return { error: "Bank name, account holder, account number, and IFSC are required when Bank transfer is enabled.", status: 400 };
  }

  await db
    .prepare(
      `INSERT INTO settings (key, value, updated_by, updated_at)
       VALUES ('payment_config', ?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         updated_by = excluded.updated_by,
         updated_at = datetime('now')`,
    )
    .bind(JSON.stringify(next), actor.id)
    .run();

  await recordAuditLog(db, {
    actor,
    action: "PAYMENT_CONFIG_UPDATED",
    entityType: "settings",
    entityId: "payment_config",
    details: { previous, next },
    ipAddress,
  });

  return { paymentConfig: next };
}

export async function updateSupportConfig(
  db: D1Database,
  actor: PublicUser,
  input: Partial<SupportConfig>,
  ipAddress: string | null,
): Promise<{ supportConfig: SupportConfig } | { error: string; status: number }> {
  const previous = await getSupportConfig(db);
  const digitsOnly = (input.whatsapp_number ?? previous.whatsapp_number).replace(/\D/g, "");
  if (digitsOnly.length < 10 || digitsOnly.length > 15) {
    return { error: "WhatsApp number must have 10 to 15 digits (including country code, e.g. 916001050058).", status: 400 };
  }

  const rawMessages = Array.isArray(input.quick_messages) ? input.quick_messages : previous.quick_messages;
  const cleanedMessages = rawMessages
    .map((m, idx) => ({
      id: m.id?.trim() || `qm-${idx + 1}-${randomId().slice(0, 6)}`,
      label: (m.label ?? "").trim(),
      message: (m.message ?? "").trim() || (m.label ?? "").trim(),
    }))
    .filter((m) => m.label.length > 0);

  const next: SupportConfig = {
    whatsapp_number: digitsOnly,
    title: (input.title ?? previous.title).trim() || "WhatsApp support",
    subtitle: (input.subtitle ?? previous.subtitle).trim() || "SumitUSDTora customer care",
    quick_messages: cleanedMessages,
  };

  await db
    .prepare(
      `INSERT INTO settings (key, value, updated_by, updated_at)
       VALUES ('support_config', ?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         updated_by = excluded.updated_by,
         updated_at = datetime('now')`,
    )
    .bind(JSON.stringify(next), actor.id)
    .run();

  await recordAuditLog(db, {
    actor,
    action: "SUPPORT_CONFIG_UPDATED",
    entityType: "settings",
    entityId: "support_config",
    details: { previous, next },
    ipAddress,
  });

  return { supportConfig: next };
}
