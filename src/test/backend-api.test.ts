// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { handleApiRequest } from "@/server/router";
import { verifyTurnstileToken } from "@/server/turnstile";
import type { D1Database, D1PreparedStatement, WorkerEnv } from "@/server/types";

function createSqliteD1(sqlFile: string): { db: D1Database; raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  raw.exec(readFileSync(sqlFile, "utf8"));

  const wrapStatement = (query: string, bound: unknown[] = []): D1PreparedStatement => ({
    bind(...values: unknown[]) {
      return wrapStatement(query, values);
    },
    async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
      const stmt = raw.prepare(query);
      const row = stmt.get(...(bound as never[])) as Record<string, unknown> | undefined;
      if (!row) return null;
      if (colName) return (row[colName] as T) ?? null;
      return row as T;
    },
    async run() {
      const stmt = raw.prepare(query);
      stmt.run(...(bound as never[]));
      return { success: true };
    },
    async all<T = Record<string, unknown>>() {
      const stmt = raw.prepare(query);
      const results = stmt.all(...(bound as never[])) as T[];
      return { success: true, results };
    },
  });

  const db: D1Database = {
    prepare(query: string) {
      return wrapStatement(query);
    },
    async batch(statements) {
      const out: Array<{ success: boolean }> = [];
      for (const s of statements) {
        await s.run();
        out.push({ success: true });
      }
      return out;
    },
    async exec(query: string) {
      raw.exec(query);
      return {};
    },
  };

  return { db, raw };
}

function extractCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie") ?? "";
  return setCookie.split(";")[0] ?? "";
}

describe("Cloudflare Worker API (Auth, Orders, Admin, Audit Logs)", () => {
  let db: D1Database;
  let raw: DatabaseSync;
  let env: WorkerEnv;

  beforeEach(() => {
    const schemaPath = path.resolve(process.cwd(), "migrations/0001_initial.sql");
    const created = createSqliteD1(schemaPath);
    db = created.db;
    raw = created.raw;
    env = {
      DB: db,
      ADMIN_EMAIL: "admin@govindausdt.com",
      ADMIN_PASSWORD: "AdminPassword123!",
      ADMIN_NAME: "Govinda Admin",
      ADMIN_PHONE: "+919999999999",
    };
  });

  async function api(urlPath: string, init?: RequestInit, cookie?: string) {
    const headers = new Headers(init?.headers);
    if (cookie) headers.set("cookie", cookie);
    if (init?.body && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    const req = new Request(`https://govindausdt.com${urlPath}`, { ...init, headers });
    return handleApiRequest(req, env);
  }

  it("supports customer registration, login, order lifecycle, admin manual confirmation, rate/payment edits, and 30-day audit logs", async () => {
    // 1. Register customer
    const regRes = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Aarav Verma",
        email: "aarav@example.com",
        phone: "+919876543210",
        password: "Password123!",
      }),
    });
    expect(regRes.status).toBe(201);
    const customerCookie = extractCookie(regRes);
    expect(customerCookie).toContain("govinda_session=");

    // 2. Customer cannot access admin routes
    const forbiddenAdmin = await api("/api/admin/orders", { method: "GET" }, customerCookie);
    expect(forbiddenAdmin.status).toBe(403);

    // 3. Admin login (bootstrapped from env)
    const adminLoginRes = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "admin@govindausdt.com", password: "AdminPassword123!" }),
    });
    expect(adminLoginRes.status).toBe(200);
    const adminCookie = extractCookie(adminLoginRes);

    // 3.5 Admin cannot place customer orders
    const adminOrderRes = await api(
      "/api/orders",
      {
        method: "POST",
        body: JSON.stringify({
          inrAmount: 5000,
          network: "TRC20",
          walletAddress: "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb",
          paymentMethod: "UPI",
        }),
      },
      adminCookie,
    );
    expect(adminOrderRes.status).toBe(403);

    // 4. Admin updates USDT/INR rate to 98.5
    const rateRes = await api(
      "/api/admin/settings/rate",
      { method: "PUT", body: JSON.stringify({ rateInr: 98.5 }) },
      adminCookie,
    );
    expect(rateRes.status).toBe(200);
    expect((await rateRes.json()).rateInr).toBe(98.5);

    // 5. Admin updates UPI & Bank (NEFT/IMPS) details
    const payCfgRes = await api(
      "/api/admin/settings/payment",
      {
        method: "PUT",
        body: JSON.stringify({
          upi_id: "newmerchant@okaxis",
          bank_ifsc: "ICIC0004321",
        }),
      },
      adminCookie,
    );
    expect(payCfgRes.status).toBe(200);
    const payCfgJson = await payCfgRes.json();
    expect(payCfgJson.paymentConfig.upi_id).toBe("newmerchant@okaxis");
    expect(payCfgJson.paymentConfig.bank_ifsc).toBe("ICIC0004321");

    // 6. Customer creates an order at the new 98.5 rate
    const createOrderRes = await api(
      "/api/orders",
      {
        method: "POST",
        body: JSON.stringify({
          inrAmount: 9850,
          network: "TRC20",
          walletAddress: "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb",
          paymentMethod: "UPI",
        }),
      },
      customerCookie,
    );
    expect(createOrderRes.status).toBe(201);
    const { order } = await createOrderRes.json();
    expect(order.rate_inr).toBe(98.5);
    expect(order.usdt_amount).toBe(100);
    expect(order.status).toBe("pending_payment");

    // 7. Customer submits UTR
    const submitUtrRes = await api(
      `/api/orders/${order.order_code}/submit-payment`,
      {
        method: "POST",
        body: JSON.stringify({ paymentReference: "UTR432198765432" }),
      },
      customerCookie,
    );
    expect(submitUtrRes.status).toBe(200);
    expect((await submitUtrRes.json()).order.status).toBe("payment_submitted");

    // 8. Admin cannot mark USDT sent before confirming fund receipt
    const prematureComplete = await api(
      `/api/admin/orders/${order.order_code}/complete`,
      { method: "POST", body: JSON.stringify({ txHash: "0x1234567890abcdef" }) },
      adminCookie,
    );
    expect(prematureComplete.status).toBe(400);

    // 9. Admin manually confirms fund received
    const confirmFundRes = await api(
      `/api/admin/orders/${order.order_code}/confirm-fund`,
      { method: "POST", body: JSON.stringify({ adminNote: "Verified in bank statement" }) },
      adminCookie,
    );
    expect(confirmFundRes.status).toBe(200);
    expect((await confirmFundRes.json()).order.status).toBe("fund_confirmed");

    // 10. Admin manually sends USDT and updates status with TX hash
    const completeRes = await api(
      `/api/admin/orders/${order.order_code}/complete`,
      { method: "POST", body: JSON.stringify({ txHash: "tron_tx_hash_9876543210" }) },
      adminCookie,
    );
    expect(completeRes.status).toBe(200);
    expect((await completeRes.json()).order.status).toBe("completed");

    // 11. Customer track order page sees completed + tx_hash
    const trackRes = await api(`/api/orders/${order.order_code}`, { method: "GET" }, customerCookie);
    expect(trackRes.status).toBe(200);
    const tracked = (await trackRes.json()).order;
    expect(tracked.status).toBe("completed");
    expect(tracked.tx_hash).toBe("tron_tx_hash_9876543210");

    // 11.5 Admin can list all customers and filter orders by customer userId
    const customersRes = await api("/api/admin/customers", { method: "GET" }, adminCookie);
    expect(customersRes.status).toBe(200);
    const customersJson = await customersRes.json();
    expect(customersJson.total).toBe(1);
    const aarav = customersJson.customers[0];
    expect(aarav.email).toBe("aarav@example.com");
    expect(aarav.total_orders).toBe(1);
    expect(aarav.completed_orders).toBe(1);
    expect(aarav.total_usdt_bought).toBe(100);

    const customerOrdersRes = await api(
      `/api/admin/orders?userId=${encodeURIComponent(aarav.id)}`,
      { method: "GET" },
      adminCookie,
    );
    expect(customerOrdersRes.status).toBe(200);
    expect((await customerOrdersRes.json()).orders).toHaveLength(1);

    // 12. Audit logs: insert an old (>30 days) log and verify only last 30 days are returned
    raw
      .prepare(
        `INSERT INTO audit_logs (id, actor_email, actor_role, action, entity_type, entity_id, created_at)
         VALUES ('old-log-1', 'old@example.com', 'admin', 'OLD_ACTION', 'order', 'GVD-OLD', datetime('now', '-31 days'))`,
      )
      .run();

    const logsRes = await api("/api/admin/audit-logs", { method: "GET" }, adminCookie);
    expect(logsRes.status).toBe(200);
    const logsJson = await logsRes.json();
    const actions = (logsJson.logs as Array<{ action: string }>).map((l) => l.action);
    expect(actions).toContain("ORDER_CREATED");
    expect(actions).toContain("ORDER_PAYMENT_SUBMITTED");
    expect(actions).toContain("ORDER_FUND_CONFIRMED");
    expect(actions).toContain("ORDER_USDT_SENT");
    expect(actions).toContain("RATE_UPDATED");
    expect(actions).toContain("PAYMENT_CONFIG_UPDATED");
    expect(actions).not.toContain("OLD_ACTION");

    // 13. When DEMO_LOCKED is "true", register and login are blocked with the demo limit message
    const lockedEnv: WorkerEnv = { ...env, DEMO_LOCKED: "true" };
    const lockedReg = await handleApiRequest(
      new Request("https://govindausdt.com/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Test",
          email: "new@example.com",
          phone: "+919876543211",
          password: "Password123!",
        }),
      }),
      lockedEnv,
    );
    expect(lockedReg.status).toBe(403);
    expect((await lockedReg.json()).error).toBe("Demo license limit reached, You cannot proceed with the Demo");

    const lockedLogin = await handleApiRequest(
      new Request("https://govindausdt.com/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "aarav@example.com", password: "Password123!" }),
      }),
      lockedEnv,
    );
    expect(lockedLogin.status).toBe(403);
    expect((await lockedLogin.json()).error).toBe("Demo license limit reached, You cannot proceed with the Demo");

    // 14. Public settings omits changed_by from rateHistory, while admin endpoint includes it
    const publicSettingsRes = await api("/api/settings/public", { method: "GET" });
    expect(publicSettingsRes.status).toBe(200);
    const publicSettingsJson = await publicSettingsRes.json();
    expect(publicSettingsJson.rateHistory.length).toBeGreaterThan(0);
    for (const item of publicSettingsJson.rateHistory as Array<Record<string, unknown>>) {
      expect(item).not.toHaveProperty("changed_by");
    }

    const customerRateHistoryRes = await api("/api/admin/settings/rate-history", { method: "GET" }, customerCookie);
    expect(customerRateHistoryRes.status).toBe(403);

    const adminRateHistoryRes = await api("/api/admin/settings/rate-history", { method: "GET" }, adminCookie);
    expect(adminRateHistoryRes.status).toBe(200);
    const adminRateHistoryJson = await adminRateHistoryRes.json();
    const changedByList = (adminRateHistoryJson.rateHistory as Array<{ changed_by?: string | null }>).map(
      (r) => r.changed_by,
    );
    expect(changedByList).toContain("admin@govindausdt.com");
  });

  it("rate-limits brute-force login, registration spam, and excessive order creation", async () => {
    // 1. Register a customer from IP 203.0.113.10
    const reg1 = await api("/api/auth/register", {
      method: "POST",
      headers: { "cf-connecting-ip": "203.0.113.10" },
      body: JSON.stringify({
        name: "Rate Test User",
        email: "ratetest@example.com",
        phone: "+919876543210",
        password: "Password123!",
      }),
    });
    expect(reg1.status).toBe(201);
    const customerCookie = extractCookie(reg1);

    // 2. Five failed logins for the same email trigger 429 on the 6th attempt
    for (let i = 0; i < 5; i++) {
      const failRes = await api("/api/auth/login", {
        method: "POST",
        headers: { "cf-connecting-ip": "203.0.113.11" },
        body: JSON.stringify({ email: "ratetest@example.com", password: "WrongPassword!" }),
      });
      expect(failRes.status).toBe(401);
    }
    const throttledLogin = await api("/api/auth/login", {
      method: "POST",
      headers: { "cf-connecting-ip": "203.0.113.11" },
      body: JSON.stringify({ email: "ratetest@example.com", password: "Password123!" }),
    });
    expect(throttledLogin.status).toBe(429);
    expect(throttledLogin.headers.get("retry-after")).toBe("900");

    // 3. Unknown email also counts toward failed-login rate limiting
    for (let i = 0; i < 5; i++) {
      const unknownFail = await api("/api/auth/login", {
        method: "POST",
        headers: { "cf-connecting-ip": "203.0.113.12" },
        body: JSON.stringify({ email: "nobody@example.com", password: "WrongPassword!" }),
      });
      expect(unknownFail.status).toBe(401);
    }
    const throttledUnknown = await api("/api/auth/login", {
      method: "POST",
      headers: { "cf-connecting-ip": "203.0.113.12" },
      body: JSON.stringify({ email: "nobody@example.com", password: "WrongPassword!" }),
    });
    expect(throttledUnknown.status).toBe(429);

    // 4. Registration rate limit: 5 registrations per hour per IP (reg1 was #1)
    for (let i = 2; i <= 5; i++) {
      const r = await api("/api/auth/register", {
        method: "POST",
        headers: { "cf-connecting-ip": "203.0.113.10" },
        body: JSON.stringify({
          name: `User ${i}`,
          email: `user${i}@example.com`,
          phone: "+919876543210",
          password: "Password123!",
        }),
      });
      expect(r.status).toBe(201);
    }
    const throttledReg = await api("/api/auth/register", {
      method: "POST",
      headers: { "cf-connecting-ip": "203.0.113.10" },
      body: JSON.stringify({
        name: "User 6",
        email: "user6@example.com",
        phone: "+919876543210",
        password: "Password123!",
      }),
    });
    expect(throttledReg.status).toBe(429);

    // 5. Order creation rate limit: 10 orders per 15 min per user
    for (let i = 0; i < 10; i++) {
      const ord = await api(
        "/api/orders",
        {
          method: "POST",
          headers: { "cf-connecting-ip": "203.0.113.13" },
          body: JSON.stringify({
            inrAmount: 1000,
            network: "TRC20",
            walletAddress: "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb",
            paymentMethod: "UPI",
          }),
        },
        customerCookie,
      );
      expect(ord.status).toBe(201);
    }
    const throttledOrder = await api(
      "/api/orders",
      {
        method: "POST",
        headers: { "cf-connecting-ip": "203.0.113.13" },
        body: JSON.stringify({
          inrAmount: 1000,
          network: "TRC20",
          walletAddress: "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb",
          paymentMethod: "UPI",
        }),
      },
      customerCookie,
    );
    expect(throttledOrder.status).toBe(429);
  });

  it("enforces Cloudflare Turnstile verification on signup and login when configured", async () => {
    const turnstileEnv: WorkerEnv = {
      ...env,
      TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
      TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
    };

    // Public settings exposes turnstileSiteKey when both site and secret keys are set
    const pubRes = await handleApiRequest(new Request("https://govindausdt.com/api/settings/public"), turnstileEnv);
    expect(pubRes.status).toBe(200);
    expect((await pubRes.json()).turnstileSiteKey).toBe("1x00000000000000000000AA");

    // Register without turnstileToken is rejected with 400
    const missingReg = await handleApiRequest(
      new Request("https://govindausdt.com/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Bot User",
          email: "bot@example.com",
          phone: "+919876543210",
          password: "Password123!",
        }),
      }),
      turnstileEnv,
    );
    expect(missingReg.status).toBe(400);

    // Login without turnstileToken is rejected with 400
    const missingLogin = await handleApiRequest(
      new Request("https://govindausdt.com/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "admin@govindausdt.com", password: "AdminPassword123!" }),
      }),
      turnstileEnv,
    );
    expect(missingLogin.status).toBe(400);

    // verifyTurnstileToken handles both valid and invalid Cloudflare responses
    const okFetch = async () => new Response(JSON.stringify({ success: true }), { status: 200 });
    expect(await verifyTurnstileToken("secret", "valid-token", "203.0.113.10", okFetch as typeof fetch)).toEqual({
      ok: true,
    });

    const failFetch = async () => new Response(JSON.stringify({ success: false }), { status: 200 });
    expect(await verifyTurnstileToken("secret", "bad-token", "203.0.113.10", failFetch as typeof fetch)).toEqual({
      ok: false,
      error: "Human verification failed. Please try again.",
    });
  });
});
