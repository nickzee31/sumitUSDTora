import type { WorkerEnv } from "./types";

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function getTurnstileSiteKey(env: WorkerEnv): string | null {
  const siteKey = env.TURNSTILE_SITE_KEY?.trim();
  const secretKey = env.TURNSTILE_SECRET_KEY?.trim();
  return siteKey && secretKey ? siteKey : null;
}

export function isTurnstileEnabled(env: WorkerEnv): boolean {
  return Boolean(env.TURNSTILE_SECRET_KEY?.trim());
}

/**
 * Verifies a Cloudflare Turnstile response token against Cloudflare's siteverify API.
 */
export async function verifyTurnstileToken(
  secretKey: string,
  token: string,
  remoteIp: string | null,
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const trimmed = token.trim();
  if (!trimmed) {
    return { ok: false, error: "Please complete the human verification check." };
  }

  const form = new URLSearchParams();
  form.set("secret", secretKey);
  form.set("response", trimmed);
  if (remoteIp) {
    form.set("remoteip", remoteIp);
  }

  try {
    const res = await fetchFn(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    if (!res.ok) {
      return { ok: false, error: "Human verification service unavailable. Please try again." };
    }
    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return { ok: false, error: "Human verification failed. Please try again." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Unable to verify human check. Please try again." };
  }
}
