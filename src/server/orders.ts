import { recordAuditLog } from "./audit";
import { randomId } from "./crypto";
import { isRateLimited } from "./rate-limit";
import { getCurrentRate, getPaymentConfig } from "./settings";
import type {
  AdminCustomerRow,
  D1Database,
  NetworkId,
  OrderRow,
  OrderStatus,
  OrderWithCustomer,
  PaymentMethod,
  PublicUser,
} from "./types";

const VALID_NETWORKS: readonly NetworkId[] = ["TRC20", "BEP20", "ERC20", "POL"];

export function isValidWalletAddress(network: NetworkId, address: string): boolean {
  const trimmed = address.trim();
  if (network === "TRC20") {
    return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(trimmed);
  }
  return /^0x[a-fA-F0-9]{40}$/.test(trimmed);
}

function generateOrderCode(): string {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  let suffix = "";
  for (let i = 0; i < bytes.length; i++) {
    suffix += chars[bytes[i]! % chars.length];
  }
  return `GVD-${yy}${mm}${dd}-${suffix}`;
}

export async function createOrder(
  db: D1Database,
  user: PublicUser,
  input: {
    inrAmount: number;
    network: NetworkId;
    walletAddress: string;
    paymentMethod: PaymentMethod;
  },
  ipAddress: string | null,
): Promise<{ order: OrderRow } | { error: string; status: number }> {
  if (user.role === "admin") {
    return { error: "Admin accounts cannot place customer orders.", status: 403 };
  }
  if (
    await isRateLimited(db, [
      { action: "ORDER_CREATED", windowModifier: "-15 minutes", column: "actor_user_id", value: user.id, limit: 10 },
      { action: "ORDER_CREATED", windowModifier: "-15 minutes", column: "ip_address", value: ipAddress, limit: 20 },
    ])
  ) {
    return { error: "Too many order requests. Please try again later.", status: 429 };
  }
  if (!Number.isFinite(input.inrAmount) || input.inrAmount < 500 || input.inrAmount > 10_000_000) {
    return { error: "Order amount must be between ₹500 and ₹1,00,00,000.", status: 400 };
  }
  if (!VALID_NETWORKS.includes(input.network)) {
    return { error: "Unsupported network selected.", status: 400 };
  }
  const walletAddress = input.walletAddress.trim();
  if (!isValidWalletAddress(input.network, walletAddress)) {
    return { error: `Invalid ${input.network} wallet address.`, status: 400 };
  }
  if (input.paymentMethod !== "UPI" && input.paymentMethod !== "BANK") {
    return { error: "Payment method must be UPI or BANK.", status: 400 };
  }

  const paymentConfig = await getPaymentConfig(db);
  if (input.paymentMethod === "UPI" && !paymentConfig.upi_enabled) {
    return { error: "UPI payments are currently disabled.", status: 400 };
  }
  if (input.paymentMethod === "BANK" && !paymentConfig.bank_enabled) {
    return { error: "Bank (NEFT/IMPS) payments are currently disabled.", status: 400 };
  }

  const rateInr = await getCurrentRate(db);
  const inrAmount = Math.round(input.inrAmount * 100) / 100;
  const usdtAmount = Math.round((inrAmount / rateInr) * 100) / 100;

  const id = randomId();
  const orderCode = generateOrderCode();

  await db
    .prepare(
      `INSERT INTO orders (
        id, order_code, user_id, inr_amount, rate_inr, usdt_amount,
        network, wallet_address, payment_method, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_payment')`,
    )
    .bind(
      id,
      orderCode,
      user.id,
      inrAmount,
      rateInr,
      usdtAmount,
      input.network,
      walletAddress,
      input.paymentMethod,
    )
    .run();

  const created = await db.prepare(`SELECT * FROM orders WHERE id = ?`).bind(id).first<OrderRow>();
  if (!created) {
    return { error: "Failed to create order.", status: 500 };
  }

  await recordAuditLog(db, {
    actor: user,
    action: "ORDER_CREATED",
    entityType: "order",
    entityId: created.order_code,
    details: {
      order_id: created.id,
      inr_amount: inrAmount,
      rate_inr: rateInr,
      usdt_amount: usdtAmount,
      network: input.network,
      payment_method: input.paymentMethod,
    },
    ipAddress,
  });

  return { order: created };
}

export async function getCustomerOrders(db: D1Database, userId: string): Promise<OrderRow[]> {
  const rows = await db
    .prepare(`SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`)
    .bind(userId)
    .all<OrderRow>();
  return rows.results ?? [];
}

export async function findOrder(db: D1Database, idOrCode: string): Promise<OrderWithCustomer | null> {
  return await db
    .prepare(
      `SELECT o.*, u.name as customer_name, u.email as customer_email, u.phone as customer_phone
       FROM orders o
       JOIN users u ON u.id = o.user_id
       WHERE o.id = ? OR o.order_code = ?
       LIMIT 1`,
    )
    .bind(idOrCode, idOrCode)
    .first<OrderWithCustomer>();
}

export async function submitOrderPayment(
  db: D1Database,
  user: PublicUser,
  idOrCode: string,
  input: { paymentReference: string; paymentNote?: string },
  ipAddress: string | null,
): Promise<{ order: OrderRow } | { error: string; status: number }> {
  const order = await findOrder(db, idOrCode);
  if (!order) return { error: "Order not found.", status: 404 };
  if (order.user_id !== user.id && user.role !== "admin") {
    return { error: "Forbidden.", status: 403 };
  }
  if (order.status !== "pending_payment") {
    return { error: `Cannot submit payment for an order in '${order.status}' status.`, status: 400 };
  }
  if (
    await isRateLimited(db, [
      {
        action: "ORDER_PAYMENT_SUBMITTED",
        windowModifier: "-15 minutes",
        column: "actor_user_id",
        value: user.id,
        limit: 10,
      },
    ])
  ) {
    return { error: "Too many payment submission attempts. Please try again later.", status: 429 };
  }

  const ref = input.paymentReference.trim();
  if (ref.length < 4 || ref.length > 100) {
    return { error: "Enter a valid UTR / transaction reference (4-100 characters).", status: 400 };
  }
  const note = input.paymentNote?.trim() || null;

  await db
    .prepare(
      `UPDATE orders
       SET payment_reference = ?,
           payment_note = ?,
           payment_submitted_at = datetime('now'),
           status = 'payment_submitted',
           updated_at = datetime('now')
       WHERE id = ?`,
    )
    .bind(ref, note, order.id)
    .run();

  const updated = await db.prepare(`SELECT * FROM orders WHERE id = ?`).bind(order.id).first<OrderRow>();
  if (!updated) return { error: "Order not found after update.", status: 500 };

  await recordAuditLog(db, {
    actor: user,
    action: "ORDER_PAYMENT_SUBMITTED",
    entityType: "order",
    entityId: order.order_code,
    details: { payment_reference: ref, payment_method: order.payment_method },
    ipAddress,
  });

  return { order: updated };
}

export async function listAllCustomers(
  db: D1Database,
  filters: { search?: string; limit?: number; offset?: number } = {},
): Promise<{ customers: AdminCustomerRow[]; total: number }> {
  const conditions: string[] = ["u.role = 'customer'"];
  const params: unknown[] = [];

  if (filters.search && filters.search.trim()) {
    const q = `%${filters.search.trim()}%`;
    conditions.push("(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)");
    params.push(q, q, q);
  }

  const where = `WHERE ${conditions.join(" AND ")}`;
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const offset = Math.max(filters.offset ?? 0, 0);

  const countRow = await db
    .prepare(`SELECT COUNT(*) as total FROM users u ${where}`)
    .bind(...params)
    .first<{ total: number }>();

  const rows = await db
    .prepare(
      `SELECT
         u.id,
         u.name,
         u.email,
         u.phone,
         u.role,
         u.created_at,
         COUNT(o.id) as total_orders,
         COALESCE(SUM(CASE WHEN o.status = 'completed' THEN 1 ELSE 0 END), 0) as completed_orders,
         COALESCE(SUM(CASE WHEN o.status = 'completed' THEN o.inr_amount ELSE 0 END), 0) as total_inr_spent,
         COALESCE(SUM(CASE WHEN o.status = 'completed' THEN o.usdt_amount ELSE 0 END), 0) as total_usdt_bought,
         MAX(o.created_at) as last_order_at
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id
       ${where}
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...params, limit, offset)
    .all<AdminCustomerRow>();

  return {
    customers: rows.results ?? [],
    total: Number(countRow?.total ?? 0),
  };
}

export async function listAllOrders(
  db: D1Database,
  filters: { status?: string; search?: string; userId?: string; limit?: number; offset?: number } = {},
): Promise<{ orders: OrderWithCustomer[]; total: number }> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.userId && filters.userId.trim()) {
    conditions.push("o.user_id = ?");
    params.push(filters.userId.trim());
  }
  if (filters.status && filters.status !== "all") {
    conditions.push("o.status = ?");
    params.push(filters.status);
  }
  if (filters.search && filters.search.trim()) {
    const q = `%${filters.search.trim()}%`;
    conditions.push(
      "(o.order_code LIKE ? OR u.email LIKE ? OR u.name LIKE ? OR u.phone LIKE ? OR o.payment_reference LIKE ? OR o.wallet_address LIKE ?)",
    );
    params.push(q, q, q, q, q, q);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const offset = Math.max(filters.offset ?? 0, 0);

  const countRow = await db
    .prepare(`SELECT COUNT(*) as total FROM orders o JOIN users u ON u.id = o.user_id ${where}`)
    .bind(...params)
    .first<{ total: number }>();

  const rows = await db
    .prepare(
      `SELECT o.*, u.name as customer_name, u.email as customer_email, u.phone as customer_phone
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ${where}
       ORDER BY o.created_at DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...params, limit, offset)
    .all<OrderWithCustomer>();

  return {
    orders: rows.results ?? [],
    total: Number(countRow?.total ?? 0),
  };
}

export async function confirmOrderFund(
  db: D1Database,
  admin: PublicUser,
  idOrCode: string,
  adminNote: string | undefined,
  ipAddress: string | null,
): Promise<{ order: OrderWithCustomer } | { error: string; status: number }> {
  const order = await findOrder(db, idOrCode);
  if (!order) return { error: "Order not found.", status: 404 };

  const allowed: OrderStatus[] = ["pending_payment", "payment_submitted"];
  if (!allowed.includes(order.status)) {
    return { error: `Cannot confirm funds for order in '${order.status}' status.`, status: 400 };
  }

  await db
    .prepare(
      `UPDATE orders
       SET status = 'fund_confirmed',
           fund_confirmed_by = ?,
           fund_confirmed_at = datetime('now'),
           admin_note = COALESCE(?, admin_note),
           updated_at = datetime('now')
       WHERE id = ?`,
    )
    .bind(admin.id, adminNote?.trim() || null, order.id)
    .run();

  const updated = await findOrder(db, order.id);
  if (!updated) return { error: "Order not found after update.", status: 500 };

  await recordAuditLog(db, {
    actor: admin,
    action: "ORDER_FUND_CONFIRMED",
    entityType: "order",
    entityId: order.order_code,
    details: {
      previous_status: order.status,
      inr_amount: order.inr_amount,
      payment_reference: order.payment_reference,
      admin_note: adminNote?.trim() || null,
    },
    ipAddress,
  });

  return { order: updated };
}

export async function completeOrderWithUsdt(
  db: D1Database,
  admin: PublicUser,
  idOrCode: string,
  txHash: string,
  adminNote: string | undefined,
  ipAddress: string | null,
): Promise<{ order: OrderWithCustomer } | { error: string; status: number }> {
  const order = await findOrder(db, idOrCode);
  if (!order) return { error: "Order not found.", status: 404 };

  if (order.status !== "fund_confirmed") {
    return {
      error: "Funds must be manually confirmed before marking USDT as sent.",
      status: 400,
    };
  }

  const trimmedHash = txHash.trim();
  if (trimmedHash.length < 10 || trimmedHash.length > 128) {
    return { error: "Enter a valid on-chain transaction hash (10-128 characters).", status: 400 };
  }

  await db
    .prepare(
      `UPDATE orders
       SET status = 'completed',
           tx_hash = ?,
           usdt_sent_by = ?,
           usdt_sent_at = datetime('now'),
           admin_note = COALESCE(?, admin_note),
           updated_at = datetime('now')
       WHERE id = ?`,
    )
    .bind(trimmedHash, admin.id, adminNote?.trim() || null, order.id)
    .run();

  const updated = await findOrder(db, order.id);
  if (!updated) return { error: "Order not found after update.", status: 500 };

  await recordAuditLog(db, {
    actor: admin,
    action: "ORDER_USDT_SENT",
    entityType: "order",
    entityId: order.order_code,
    details: {
      usdt_amount: order.usdt_amount,
      network: order.network,
      wallet_address: order.wallet_address,
      tx_hash: trimmedHash,
      admin_note: adminNote?.trim() || null,
    },
    ipAddress,
  });

  return { order: updated };
}

export async function rejectOrder(
  db: D1Database,
  admin: PublicUser,
  idOrCode: string,
  reason: string,
  ipAddress: string | null,
): Promise<{ order: OrderWithCustomer } | { error: string; status: number }> {
  const order = await findOrder(db, idOrCode);
  if (!order) return { error: "Order not found.", status: 404 };

  if (order.status === "completed") {
    return { error: "Completed orders cannot be rejected.", status: 400 };
  }

  const trimmedReason = reason.trim();
  if (trimmedReason.length < 3) {
    return { error: "Please provide a reason for rejecting this order.", status: 400 };
  }

  await db
    .prepare(
      `UPDATE orders
       SET status = 'rejected',
           rejected_reason = ?,
           updated_at = datetime('now')
       WHERE id = ?`,
    )
    .bind(trimmedReason, order.id)
    .run();

  const updated = await findOrder(db, order.id);
  if (!updated) return { error: "Order not found after update.", status: 500 };

  await recordAuditLog(db, {
    actor: admin,
    action: "ORDER_REJECTED",
    entityType: "order",
    entityId: order.order_code,
    details: { previous_status: order.status, reason: trimmedReason },
    ipAddress,
  });

  return { order: updated };
}
