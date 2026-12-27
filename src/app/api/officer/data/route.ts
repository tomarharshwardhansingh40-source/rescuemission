import { NextResponse } from "next/server";
import { isRequestFromOfficer } from "@/lib/officer-auth";
import { hasSupabaseAdminKey, selectOfficerRows } from "@/lib/supabase-server";

export async function GET(req: Request) {
  if (!(await isRequestFromOfficer(req))) {
    return NextResponse.json(
      { ok: false, error: "Officer sign-in required." },
      { status: 401 }
    );
  }
  if (!hasSupabaseAdminKey()) {
    return NextResponse.json({
      ok: true,
      configured: false,
      message: "Saved on this device only",
      reports: [],
      complaints: [],
      replies: [],
    });
  }

  const [reportsRes, complaintsRes, repliesRes] = await Promise.all([
    selectOfficerRows<Record<string, unknown>>(
      "reports",
      "select=*&order=created_at.desc&limit=200"
    ),
    selectOfficerRows<Record<string, unknown>>(
      "complaints",
      "select=*&order=created_at.desc&limit=200"
    ),
    selectOfficerRows<Record<string, unknown>>(
      "complaint_replies",
      "select=*&order=created_at.asc&limit=500"
    ),
  ]);

  if (!reportsRes.ok || !complaintsRes.ok) {
    return NextResponse.json({
      ok: false,
      configured: true,
      message: reportsRes.message ?? complaintsRes.message ?? "Supabase read failed.",
      reports: [],
      complaints: [],
      replies: [],
    });
  }

  return NextResponse.json({
    ok: true,
    configured: true,
    reports: reportsRes.rows,
    complaints: complaintsRes.rows,
    replies: repliesRes.rows,
  });
}
