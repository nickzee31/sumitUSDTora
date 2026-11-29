import { recordAuditLog } from "./audit";
import { generateToken, hashPassword, randomId, sha256Hex, verifyPassword } from "./crypto";
import { parseCookies, SESSION_COOKIE_NAME, SESSION_TTL_SECONDS } from "./http";
import { isRateLimited } from "./rate-limit";
import type { D1Database, PublicUser, UserRow, WorkerEnv } from "./types";

// Valid PBKDF2-SHA256 hash format used to equalize timing when a login email does not exist.
const DUMMY_PASSWORD_HASH =
  "pbkdf2_sha256$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    created_at: row.created_at,
  };
}

/**
 * Optionally bootstraps an initial admin account if ADMIN_EMAIL & ADMIN_PASSWORD
 * are set in Worker env and no admin user exists yet.
 * Also seeds temporary demo accounts when ENABLE_DEMO_ACCOUNTS === "true".
 */
export async function ensureBootstrapAdmin(db: D1Database, env: WorkerEnv): Promise<void> {
  if (env.ENABLE_DEMO_ACCOUNTS === "true") {
    const demoAdminEmail = "admin@govindausdt.com";
    const existingDemoAdmin = await db
      .prepare(`SELECT id FROM users WHERE email = ? LIMIT 1`)
      .bind(demoAdminEmail)
      .first<{ id: string }>();
    if (!existingDemoAdmin) {
      await db
        .prepare(
          `INSERT INTO users (id, name, email, phone, password_hash, role)
           VALUES (?, ?, ?, ?, ?, 'admin')`,
        )
        .bind(
          randomId(),
          "Demo Admin",
          demoAdminEmail,
          "+919999999999",
          await hashPassword("GovindaDemo@2026"),
        )
        .run();
    }

    const demoCustomerEmail = "demo@govindausdt.com";
    const existingDemoCustomer = await db
      .prepare(`SELECT id FROM users WHERE email = ? LIMIT 1`)
      .bind(demoCustomerEmail)
      .first<{ id: string }>();
    if (!existingDemoCustomer) {
      await db
        .prepare(
          `INSERT INTO users (id, name, email, phone, password_hash, role)
           VALUES (?, ?, ?, ?, ?, 'customer')`,
        )
        .bind(
          randomId(),
          "Demo Customer",
          demoCustomerEmail,
          "+919876543210",
          await hashPassword("DemoUser@2026"),
        )
        .run();
    }
  }

  const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) return;

  const existingAdmin = await db
    .prepare(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`)
    .first<{ id: string }>();
  if (existingAdmin) return;

  const existingByEmail = await db
    .prepare(`SELECT id FROM users WHERE email = ? LIMIT 1`)
    .bind(adminEmail)
    .first<{ id: string }>();

  if (existingByEmail) {
    await db.prepare(`UPDATE users SET role = 'admin' WHERE id = ?`).bind(existingByEmail.id).run();
    return;
  }

  const passwordHash = await hashPassword(adminPassword);
  await db
    .prepare(
      `INSERT INTO users (id, name, email, phone, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'admin')`,
    )
    .bind(
      randomId(),
      env.ADMIN_NAME?.trim() || "SumitUSDTora Admin",
      adminEmail,
      env.ADMIN_PHONE?.trim() || "+910000000000",
      passwordHash,
    )
    .run();
}

export async function createSession(db: D1Database, userId: string): Promise<string> {
  const rawToken = generateToken(32);
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();

  await db
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, expires_at)
       VALUES (?, ?, ?, ?)`,
    )
    .bind(randomId(), userId, tokenHash, expiresAt)
    .run();

  return rawToken;
}

export async function getSessionUser(db: D1Database, request: Request): Promise<PublicUser | null> {
  const cookies = parseCookies(request);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const tokenHash = await sha256Hex(rawToken);
  const row = await db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.password_hash, u.role, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?
       LIMIT 1`,
    )
    .bind(tokenHash)
    .first<UserRow & { expires_at: string }>();

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(tokenHash).run();
    return null;
  }

  return toPublicUser(row);
}

export async function registerUser(
  db: D1Database,
  input: { name: string; email: string; phone: string; password: string },
  ipAddress: string | null,
): Promise<{ user: PublicUser; token: string } | { error: string; status: number }> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const phone = input.phone.trim();

  if (name.length < 2) return { error: "Full name must be at least 2 characters.", status: 400 };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address.", status: 400 };
  if (phone.length < 8) return { error: "Enter a valid mobile number.", status: 400 };
  if (input.password.length < 8) return { error: "Password must be at least 8 characters.", status: 400 };

  if (
    await isRateLimited(db, [
      { action: "USER_REGISTERED", windowModifier: "-60 minutes", column: "ip_address", value: ipAddress, limit: 5 },
    ])
  ) {
    return { error: "Too many registration attempts. Please try again later.", status: 429 };
  }

  const existing = await db
    .prepare(`SELECT id FROM users WHERE email = ? LIMIT 1`)
    .bind(email)
    .first<{ id: string }>();

  if (existing) {
    return { error: "An account with this email already exists.", status: 409 };
  }

  const userId = randomId();
  const passwordHash = await hashPassword(input.password);

  await db
    .prepare(
      `INSERT INTO users (id, name, email, phone, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'customer')`,
    )
    .bind(userId, name, email, phone, passwordHash)
    .run();

  const created = await db
    .prepare(`SELECT id, name, email, phone, password_hash, role, created_at FROM users WHERE id = ?`)
    .bind(userId)
    .first<UserRow>();

  if (!created) {
    return { error: "Failed to create user.", status: 500 };
  }

  const user = toPublicUser(created);
  const token = await createSession(db, user.id);

  await recordAuditLog(db, {
    actor: user,
    action: "USER_REGISTERED",
    entityType: "user",
    entityId: user.id,
    details: { email: user.email, phone: user.phone },
    ipAddress,
  });

  return { user, token };
}

export async function loginUser(
  db: D1Database,
  input: { email: string; password: string },
  ipAddress: string | null,
): Promise<{ user: PublicUser; token: string } | { error: string; status: number }> {
  const email = input.email.trim().toLowerCase();
  if (!email || !input.password) {
    return { error: "Email and password are required.", status: 400 };
  }

  if (
    await isRateLimited(db, [
      { action: "USER_LOGIN_FAILED", windowModifier: "-15 minutes", column: "actor_email", value: email, limit: 5 },
      { action: "USER_LOGIN_FAILED", windowModifier: "-15 minutes", column: "ip_address", value: ipAddress, limit: 15 },
    ])
  ) {
    return { error: "Too many failed login attempts. Please try again later.", status: 429 };
  }

  const row = await db
    .prepare(`SELECT id, name, email, phone, password_hash, role, created_at FROM users WHERE email = ? LIMIT 1`)
    .bind(email)
    .first<UserRow>();

  if (!row) {
    await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
    await recordAuditLog(db, {
      actorEmail: email,
      actorRole: null,
      action: "USER_LOGIN_FAILED",
      entityType: "user",
      entityId: null,
      details: { reason: "user_not_found" },
      ipAddress,
    });
    return { error: "Invalid email or password.", status: 401 };
  }

  const ok = await verifyPassword(input.password, row.password_hash);
  if (!ok) {
    await recordAuditLog(db, {
      actorEmail: email,
      actorRole: row.role,
      action: "USER_LOGIN_FAILED",
      entityType: "user",
      entityId: row.id,
      details: { reason: "invalid_password" },
      ipAddress,
    });
    return { error: "Invalid email or password.", status: 401 };
  }

  const user = toPublicUser(row);
  const token = await createSession(db, user.id);

  await recordAuditLog(db, {
    actor: user,
    action: "USER_LOGGED_IN",
    entityType: "user",
    entityId: user.id,
    details: { role: user.role },
    ipAddress,
  });

  return { user, token };
}

export async function logoutUser(
  db: D1Database,
  request: Request,
  user: PublicUser | null,
  ipAddress: string | null,
): Promise<void> {
  const cookies = parseCookies(request);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (rawToken) {
    const tokenHash = await sha256Hex(rawToken);
    await db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(tokenHash).run();
  }
  if (user) {
    await recordAuditLog(db, {
      actor: user,
      action: "USER_LOGGED_OUT",
      entityType: "user",
      entityId: user.id,
      ipAddress,
    });
  }
}
