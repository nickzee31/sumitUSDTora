import { getAuditLogsLast30Days } from "./audit";
import { ensureBootstrapAdmin, getSessionUser, loginUser, logoutUser, registerUser } from "./auth";
import {
  buildSessionCookie,
  clearSessionCookie,
  errorResponse,
  getClientIp,
  jsonResponse,
  readJsonBody,
} from "./http";
import {
  completeOrderWithUsdt,
  confirmOrderFund,
  createOrder,
  findOrder,
  getCustomerOrders,
  listAllCustomers,
  listAllOrders,
  rejectOrder,
  submitOrderPayment,
} from "./orders";
import { getPublicSettings, getRateHistory, updatePaymentConfig, updateRate, updateSupportConfig } from "./settings";
import { getTurnstileSiteKey, isTurnstileEnabled, verifyTurnstileToken } from "./turnstile";
import type { NetworkId, PaymentConfig, PaymentMethod, SupportConfig, WorkerEnv } from "./types";

let adminBootstrapped = false;

const DEMO_LICENSE_LIMIT_MESSAGE = "Demo license limit reached, You cannot proceed with the Demo";

async function checkTurnstile(
  env: WorkerEnv,
  token: string | undefined,
  ip: string | null,
): Promise<Response | null> {
  if (!isTurnstileEnabled(env)) return null;
  const result = await verifyTurnstileToken(env.TURNSTILE_SECRET_KEY!, token ?? "", ip);
  return result.ok ? null : errorResponse(result.error, 400);
}

export async function handleApiRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  if (path === "/api/health" && method === "GET") {
    return jsonResponse({ ok: true, hasDb: Boolean(env.DB) });
  }

  const db = env.DB;
  if (!db) {
    return errorResponse(
      "Cloudflare D1 database binding (DB) is not configured. Run with Wrangler or bind DB in wrangler.jsonc.",
      503,
    );
  }

  if (!adminBootstrapped) {
    adminBootstrapped = true;
    try {
      await ensureBootstrapAdmin(db, env);
    } catch (err) {
      adminBootstrapped = false;
      console.error("Admin bootstrap check failed:", err);
    }
  }

  const ip = getClientIp(request);

  // --- Public settings (rate, rate history, payment details) ---
  if (path === "/api/settings/public" && method === "GET") {
    const settings = await getPublicSettings(db);
    return jsonResponse({ ...settings, turnstileSiteKey: getTurnstileSiteKey(env) });
  }

  // --- Auth routes ---
  if (path === "/api/auth/register" && method === "POST") {
    if (env.DEMO_LOCKED === "true") {
      return errorResponse(DEMO_LICENSE_LIMIT_MESSAGE, 403);
    }
    const body = await readJsonBody<{
      name?: string;
      email?: string;
      phone?: string;
      password?: string;
      turnstileToken?: string;
    }>(request);
    if (!body) return errorResponse("Invalid JSON body.", 400);

    const turnstileError = await checkTurnstile(env, body.turnstileToken, ip);
    if (turnstileError) return turnstileError;

    const res = await registerUser(
      db,
      {
        name: body.name ?? "",
        email: body.email ?? "",
        phone: body.phone ?? "",
        password: body.password ?? "",
      },
      ip,
    );
    if ("error" in res) return errorResponse(res.error, res.status);

    return jsonResponse(
      { user: res.user },
      201,
      { "set-cookie": buildSessionCookie(res.token, request) },
    );
  }

  if (path === "/api/auth/login" && method === "POST") {
    if (env.DEMO_LOCKED === "true") {
      return errorResponse(DEMO_LICENSE_LIMIT_MESSAGE, 403);
    }
    const body = await readJsonBody<{ email?: string; password?: string; turnstileToken?: string }>(request);
    if (!body) return errorResponse("Invalid JSON body.", 400);

    const turnstileError = await checkTurnstile(env, body.turnstileToken, ip);
    if (turnstileError) return turnstileError;

    const res = await loginUser(
      db,
      { email: body.email ?? "", password: body.password ?? "" },
      ip,
    );
    if ("error" in res) return errorResponse(res.error, res.status);

    return jsonResponse(
      { user: res.user },
      200,
      { "set-cookie": buildSessionCookie(res.token, request) },
    );
  }

  if (path === "/api/auth/logout" && method === "POST") {
    const currentUser = await getSessionUser(db, request);
    await logoutUser(db, request, currentUser, ip);
    return jsonResponse(
      { ok: true },
      200,
      { "set-cookie": clearSessionCookie(request) },
    );
  }

  if (path === "/api/auth/me" && method === "GET") {
    const user = await getSessionUser(db, request);
    if (!user) return errorResponse("Not authenticated.", 401);
    return jsonResponse({ user });
  }

  // --- Authenticated Customer Order Routes ---
  if (path === "/api/orders" && method === "POST") {
    const user = await getSessionUser(db, request);
    if (!user) return errorResponse("Please sign in to place an order.", 401);

    const body = await readJsonBody<{
      inrAmount?: number;
      network?: NetworkId;
      walletAddress?: string;
      paymentMethod?: PaymentMethod;
    }>(request);
    if (!body) return errorResponse("Invalid JSON body.", 400);

    const res = await createOrder(
      db,
      user,
      {
        inrAmount: Number(body.inrAmount),
        network: body.network as NetworkId,
        walletAddress: body.walletAddress ?? "",
        paymentMethod: body.paymentMethod as PaymentMethod,
      },
      ip,
    );
    if ("error" in res) return errorResponse(res.error, res.status);
    return jsonResponse({ order: res.order }, 201);
  }

  if (path === "/api/orders" && method === "GET") {
    const user = await getSessionUser(db, request);
    if (!user) return errorResponse("Not authenticated.", 401);
    const orders = await getCustomerOrders(db, user.id);
    return jsonResponse({ orders });
  }

  const submitPaymentMatch = path.match(/^\/api\/orders\/([^/]+)\/submit-payment$/);
  if (submitPaymentMatch && method === "POST") {
    const user = await getSessionUser(db, request);
    if (!user) return errorResponse("Not authenticated.", 401);

    const body = await readJsonBody<{ paymentReference?: string; paymentNote?: string }>(request);
    if (!body) return errorResponse("Invalid JSON body.", 400);

    const res = await submitOrderPayment(
      db,
      user,
      decodeURIComponent(submitPaymentMatch[1]!),
      { paymentReference: body.paymentReference ?? "", ...(body.paymentNote ? { paymentNote: body.paymentNote } : {}) },
      ip,
    );
    if ("error" in res) return errorResponse(res.error, res.status);
    return jsonResponse({ order: res.order });
  }

  const singleOrderMatch = path.match(/^\/api\/orders\/([^/]+)$/);
  if (singleOrderMatch && method === "GET") {
    const user = await getSessionUser(db, request);
    if (!user) return errorResponse("Not authenticated.", 401);

    const order = await findOrder(db, decodeURIComponent(singleOrderMatch[1]!));
    if (!order) return errorResponse("Order not found.", 404);
    if (order.user_id !== user.id && user.role !== "admin") {
      return errorResponse("Forbidden.", 403);
    }
    return jsonResponse({ order });
  }

  // --- Admin Routes ---
  if (path.startsWith("/api/admin/")) {
    const admin = await getSessionUser(db, request);
    if (!admin) return errorResponse("Not authenticated.", 401);
    if (admin.role !== "admin") return errorResponse("Admin access required.", 403);

    if (path === "/api/admin/customers" && method === "GET") {
      const search = url.searchParams.get("search") ?? undefined;
      const limit = Number(url.searchParams.get("limit") ?? "50");
      const offset = Number(url.searchParams.get("offset") ?? "0");
      const res = await listAllCustomers(db, {
        ...(search ? { search } : {}),
        limit,
        offset,
      });
      return jsonResponse(res);
    }

    if (path === "/api/admin/orders" && method === "GET") {
      const status = url.searchParams.get("status") ?? undefined;
      const search = url.searchParams.get("search") ?? undefined;
      const userId = url.searchParams.get("userId") ?? undefined;
      const limit = Number(url.searchParams.get("limit") ?? "50");
      const offset = Number(url.searchParams.get("offset") ?? "0");
      const res = await listAllOrders(db, {
        ...(status ? { status } : {}),
        ...(search ? { search } : {}),
        ...(userId ? { userId } : {}),
        limit,
        offset,
      });
      return jsonResponse(res);
    }

    const confirmFundMatch = path.match(/^\/api\/admin\/orders\/([^/]+)\/confirm-fund$/);
    if (confirmFundMatch && method === "POST") {
      const body = await readJsonBody<{ adminNote?: string }>(request);
      const res = await confirmOrderFund(
        db,
        admin,
        decodeURIComponent(confirmFundMatch[1]!),
        body?.adminNote,
        ip,
      );
      if ("error" in res) return errorResponse(res.error, res.status);
      return jsonResponse({ order: res.order });
    }

    const completeOrderMatch = path.match(/^\/api\/admin\/orders\/([^/]+)\/complete$/);
    if (completeOrderMatch && method === "POST") {
      const body = await readJsonBody<{ txHash?: string; adminNote?: string }>(request);
      if (!body) return errorResponse("Invalid JSON body.", 400);
      const res = await completeOrderWithUsdt(
        db,
        admin,
        decodeURIComponent(completeOrderMatch[1]!),
        body.txHash ?? "",
        body.adminNote,
        ip,
      );
      if ("error" in res) return errorResponse(res.error, res.status);
      return jsonResponse({ order: res.order });
    }

    const rejectOrderMatch = path.match(/^\/api\/admin\/orders\/([^/]+)\/reject$/);
    if (rejectOrderMatch && method === "POST") {
      const body = await readJsonBody<{ reason?: string }>(request);
      if (!body) return errorResponse("Invalid JSON body.", 400);
      const res = await rejectOrder(
        db,
        admin,
        decodeURIComponent(rejectOrderMatch[1]!),
        body.reason ?? "",
        ip,
      );
      if ("error" in res) return errorResponse(res.error, res.status);
      return jsonResponse({ order: res.order });
    }

    if (path === "/api/admin/settings/rate" && method === "PUT") {
      const body = await readJsonBody<{ rateInr?: number }>(request);
      if (!body) return errorResponse("Invalid JSON body.", 400);
      const res = await updateRate(db, admin, Number(body.rateInr), ip);
      if ("error" in res) return errorResponse(res.error, res.status);
      return jsonResponse(res);
    }

    if (path === "/api/admin/settings/rate-history" && method === "GET") {
      const rateHistory = await getRateHistory(db, 30, true);
      return jsonResponse({ rateHistory });
    }

    if (path === "/api/admin/settings/payment" && method === "PUT") {
      const body = await readJsonBody<Partial<PaymentConfig>>(request);
      if (!body) return errorResponse("Invalid JSON body.", 400);
      const res = await updatePaymentConfig(db, admin, body, ip);
      if ("error" in res) return errorResponse(res.error, res.status);
      return jsonResponse(res);
    }

    if (path === "/api/admin/settings/support" && method === "PUT") {
      const body = await readJsonBody<Partial<SupportConfig>>(request);
      if (!body) return errorResponse("Invalid JSON body.", 400);
      const res = await updateSupportConfig(db, admin, body, ip);
      if ("error" in res) return errorResponse(res.error, res.status);
      return jsonResponse(res);
    }

    if (path === "/api/admin/audit-logs" && method === "GET") {
      const action = url.searchParams.get("action") ?? undefined;
      const entityType = url.searchParams.get("entityType") ?? undefined;
      const limit = Number(url.searchParams.get("limit") ?? "50");
      const offset = Number(url.searchParams.get("offset") ?? "0");
      const res = await getAuditLogsLast30Days(db, {
        ...(action ? { action } : {}),
        ...(entityType ? { entityType } : {}),
        limit,
        offset,
      });
      return jsonResponse(res);
    }
  }

  return errorResponse("API route not found.", 404);
}
