/**
 * Server-side Supabase REST helper.
 * Never exposes SUPABASE_SERVICE_ROLE_KEY to the browser.
 * Returns honest configured/unavailable states so the app never fakes persistence.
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

export function hasSupabaseAdminKey(): boolean {
  const cfg = getSupabaseConfig();
  return Boolean(cfg && cfg.serviceRoleKey);
}

function buildHeaders(apiKey: string, extra?: Record<string, string>) {
  return {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
    "Content-Type": "application/json",
    ...extra,
  };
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
      message: "Supabase is not configured. Saved on this device only.",
    };
  }

  const key = cfg.serviceRoleKey ?? cfg.anonKey;
  const endpoint = `${cfg.url}/rest/v1/${viewName}?id=eq.${encodeURIComponent(id)}&limit=1`;

  try {
    const res = await fetch(endpoint, {
      headers: buildHeaders(key),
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
    return { ok: true, record: rows[0] ?? null };
  } catch {
    return {
      ok: false,
      record: null,
      message: "Could not reach Supabase right now.",
    };
  }
}

export async function queryPublicReplies<T>(
  complaintId: string
): Promise<{ ok: boolean; rows: T[]; message?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) return { ok: false, rows: [] };

  const key = cfg.serviceRoleKey ?? cfg.anonKey;
  const endpoint = `${cfg.url}/rest/v1/public_complaint_replies?complaint_id=eq.${encodeURIComponent(
    complaintId
  )}&order=created_at.asc`;

  try {
    const res = await fetch(endpoint, {
      headers: buildHeaders(key),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { ok: false, rows: [] };
    const rows = (await res.json()) as T[];
    return { ok: true, rows };
  } catch {
    return { ok: false, rows: [] };
  }
}

export async function insertRow<T extends Record<string, unknown>>(
  table: "reports" | "complaints" | "complaint_replies",
  row: T,
  useServiceRole = false
): Promise<{ ok: boolean; message?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { ok: false, message: "Saved on this device only" };
  }

  const key = useServiceRole ? cfg.serviceRoleKey : cfg.serviceRoleKey ?? cfg.anonKey;
  if (!key) {
    return {
      ok: false,
      message: "SUPABASE_SERVICE_ROLE_KEY is required for officer writes.",
    };
  }

  const endpoint = `${cfg.url}/rest/v1/${table}`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: buildHeaders(key, { Prefer: "return=minimal" }),
      body: JSON.stringify(row),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      return {
        ok: false,
        message: `Supabase insert failed (HTTP ${res.status}).`,
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "Could not reach Supabase right now.",
    };
  }
}

export async function selectOfficerRows<T>(
  table: "reports" | "complaints" | "complaint_replies",
  orderQuery: string
): Promise<{ ok: boolean; rows: T[]; message?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg || !cfg.serviceRoleKey) {
    return {
      ok: false,
      rows: [],
      message: "Supabase server keys are not configured.",
    };
  }

  const endpoint = `${cfg.url}/rest/v1/${table}?${orderQuery}`;
  try {
    const res = await fetch(endpoint, {
      headers: buildHeaders(cfg.serviceRoleKey),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      return {
        ok: false,
        rows: [],
        message: `Supabase query failed (HTTP ${res.status}).`,
      };
    }
    const rows = (await res.json()) as T[];
    return { ok: true, rows };
  } catch {
    return { ok: false, rows: [], message: "Could not reach Supabase right now." };
  }
}

export async function updateOfficerRow(
  table: "reports" | "complaints",
  id: string,
  patch: Record<string, unknown>
): Promise<{ ok: boolean; message?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg || !cfg.serviceRoleKey) {
    return {
      ok: false,
      message: "Supabase server keys are not configured.",
    };
  }

  const endpoint = `${cfg.url}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`;
  try {
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: buildHeaders(cfg.serviceRoleKey, { Prefer: "return=minimal" }),
      body: JSON.stringify(patch),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      return {
        ok: false,
        message: `Supabase update failed (HTTP ${res.status}).`,
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "Could not reach Supabase right now." };
  }
}
