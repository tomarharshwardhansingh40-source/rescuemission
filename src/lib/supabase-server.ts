/**
 * Lightweight server-side Supabase REST helper.
 * Never exposes SUPABASE_SERVICE_ROLE_KEY to the browser.
 * Returns null when env vars are not configured so the app stays honest
 * and falls back cleanly to local demo mode.
 */

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || undefined;
  if (!url || !anonKey) return null;
  return { url, anonKey, serviceRoleKey };
}

export async function queryPublicView<T>(
  viewName: "public_report_status" | "public_complaint_status",
  id: string
): Promise<{ ok: boolean; record: T | null; message?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return {
      ok: false,
      record: null,
      message: "Supabase is not configured. Using local demo browser storage.",
    };
  }

  const key = cfg.serviceRoleKey ?? cfg.anonKey;
  const endpoint = `${cfg.url}/rest/v1/${viewName}?id=eq.${encodeURIComponent(id)}&limit=1`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return {
        ok: false,
        record: null,
        message: `Supabase returned HTTP ${res.status}.`,
      };
    }
    const rows = (await res.json()) as T[];
    return {
      ok: true,
      record: rows[0] ?? null,
    };
  } catch {
    return {
      ok: false,
      record: null,
      message: "Could not reach Supabase right now.",
    };
  }
}
