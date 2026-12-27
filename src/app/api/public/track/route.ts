import { NextRequest, NextResponse } from "next/server";
import { getSupabaseConfig, queryPublicView } from "@/lib/supabase-server";

/**
 * Public non-PII status tracker endpoint for R-... reports and CMP-... complaints.
 * Queries Supabase safe public views when configured; otherwise honestly reports
 * `mode: "local_demo"` so the client checks local browser state instead.
 */
export async function GET(req: NextRequest) {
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
      message:
        "Shared Supabase database is not configured yet. Checking local demo browser data.",
    });
  }

  const view = rawId.startsWith("CMP-")
    ? "public_complaint_status"
    : "public_report_status";

  const result = await queryPublicView<Record<string, unknown>>(view, rawId);
  if (!result.ok) {
    return NextResponse.json({
      mode: "supabase_unavailable",
      configured: true,
      record: null,
      message: result.message ?? "Could not query Supabase.",
    });
  }

  return NextResponse.json({
    mode: "supabase",
    configured: true,
    record: result.record,
    message: result.record
      ? "Loaded non-PII status from shared Supabase."
      : "No matching record found in shared Supabase.",
  });
}
