import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  getSupabaseConfig,
  queryPublicReplies,
  queryPublicView,
} from "@/lib/supabase-server";

/**
 * Public non-PII status tracker endpoint for R-... reports and CMP-... complaints.
 * Queries Supabase safe public views when configured; otherwise honestly reports
 * `mode: "local_demo"` ("Saved on this device only").
 * NEVER exposes names, phone numbers, or private street addresses.
 */
export async function GET(req: NextRequest) {
  const rl = checkRateLimit("public_track", getClientIp(req), 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        mode: "rate_limited",
        message: `Too many lookups. Wait ${rl.retryAfterSec}s.`,
      },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(req.url);
  const rawId = (searchParams.get("id") ?? "").trim().toUpperCase();

  if (!rawId || (!rawId.startsWith("R-") && !rawId.startsWith("CMP-"))) {
    return NextResponse.json(
      {
        mode: "validation_error",
        message: "Enter a valid Report ID (R-...) or Complaint ID (CMP-...).",
      },
      { status: 400 }
    );
  }

  if (!getSupabaseConfig()) {
    return NextResponse.json({
      mode: "local_demo",
      configured: false,
      record: null,
      replies: [],
      message: "Saved on this device only",
    });
  }

  const isComplaint = rawId.startsWith("CMP-");
  const view = isComplaint ? "public_complaint_status" : "public_report_status";

  const result = await queryPublicView<Record<string, unknown>>(view, rawId);
  if (!result.ok) {
    return NextResponse.json({
      mode: "supabase_unavailable",
      configured: true,
      record: null,
      replies: [],
      message: result.message ?? "Could not query Supabase.",
    });
  }

  const repliesRes =
    isComplaint && result.record
      ? await queryPublicReplies<Record<string, unknown>>(rawId)
      : { rows: [] };

  return NextResponse.json({
    mode: "supabase",
    configured: true,
    record: result.record,
    replies: repliesRes.rows,
    message: result.record
      ? "Loaded non-PII status from shared Supabase."
      : "No matching record found in shared Supabase.",
  });
}
