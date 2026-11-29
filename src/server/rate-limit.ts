import type { D1Database } from "./types";

export interface RateLimitCheck {
  action: string;
  windowModifier: string;
  column: "ip_address" | "actor_email" | "actor_user_id";
  value: string | null | undefined;
  limit: number;
}

/**
 * Checks whether any audit-log-backed sliding window bucket has reached its limit.
 */
export async function isRateLimited(
  db: D1Database,
  checks: Array<RateLimitCheck | null | false | undefined>,
): Promise<boolean> {
  for (const check of checks) {
    if (!check || !check.value) continue;
    const row = await db
      .prepare(
        `SELECT COUNT(*) as total
         FROM audit_logs
         WHERE action = ?
           AND ${check.column} = ?
           AND created_at >= datetime('now', ?)`,
      )
      .bind(check.action, check.value, check.windowModifier)
      .first<{ total: number }>();
    if (Number(row?.total ?? 0) >= check.limit) {
      return true;
    }
  }
  return false;
}
