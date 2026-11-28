import { randomId } from "./crypto";
import type { AuditLogRow, D1Database, PublicUser } from "./types";

export interface AuditLogInput {
  actor?: PublicUser | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

/**
 * Records an immutable audit log entry and prunes logs older than 30 days.
 */
export async function recordAuditLog(db: D1Database, input: AuditLogInput): Promise<void> {
  const id = randomId();
  const actorUserId = input.actor?.id ?? null;
  const actorEmail = input.actor?.email ?? input.actorEmail ?? null;
  const actorRole = input.actor?.role ?? input.actorRole ?? null;
  const detailsJson = input.details ? JSON.stringify(input.details) : null;

  await db
    .prepare(
      `INSERT INTO audit_logs (id, actor_user_id, actor_email, actor_role, action, entity_type, entity_id, details_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      actorUserId,
      actorEmail,
      actorRole,
      input.action,
      input.entityType,
      input.entityId ?? null,
      detailsJson,
      input.ipAddress ?? null,
    )
    .run();

  // Enforce 30-day retention window
  await db.prepare(`DELETE FROM audit_logs WHERE created_at < datetime('now', '-30 days')`).run();
}

export interface AuditLogQuery {
  action?: string;
  entityType?: string;
  limit?: number;
  offset?: number;
}

export async function getAuditLogsLast30Days(
  db: D1Database,
  query: AuditLogQuery = {},
): Promise<{ logs: AuditLogRow[]; total: number }> {
  const conditions: string[] = [`created_at >= datetime('now', '-30 days')`];
  const params: unknown[] = [];

  if (query.action && query.action !== "all") {
    conditions.push("action = ?");
    params.push(query.action);
  }
  if (query.entityType && query.entityType !== "all") {
    conditions.push("entity_type = ?");
    params.push(query.entityType);
  }

  const where = conditions.join(" AND ");
  const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
  const offset = Math.max(query.offset ?? 0, 0);

  const countRow = await db
    .prepare(`SELECT COUNT(*) as total FROM audit_logs WHERE ${where}`)
    .bind(...params)
    .first<{ total: number }>();

  const rows = await db
    .prepare(
      `SELECT id, actor_user_id, actor_email, actor_role, action, entity_type, entity_id, details_json, ip_address, created_at
       FROM audit_logs
       WHERE ${where}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...params, limit, offset)
    .all<AuditLogRow>();

  return {
    logs: rows.results ?? [],
    total: Number(countRow?.total ?? 0),
  };
}
