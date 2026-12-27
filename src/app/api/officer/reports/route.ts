import { NextResponse } from "next/server";
import { isRequestFromOfficer } from "@/lib/officer-auth";
import { hasSupabaseAdminKey, updateOfficerRow } from "@/lib/supabase-server";
import type { VerificationStatus } from "@/types/rescue";

const ALLOWED_STATUS: VerificationStatus[] = [
  "verified",
  "unverified",
  "duplicate",
  "merged",
];

export async function PATCH(req: Request) {
  if (!(await isRequestFromOfficer(req))) {
    return NextResponse.json(
      { ok: false, error: "Officer sign-in required." },
      { status: 401 }
    );
  }
  let body: { id?: string; status?: string; note?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const id = String(body.id ?? "").trim();
  const status = String(body.status ?? "").trim() as VerificationStatus;
  if (!id || !ALLOWED_STATUS.includes(status)) {
    return NextResponse.json(
      { ok: false, error: "Valid report id and status are required." },
      { status: 400 }
    );
  }

  if (!hasSupabaseAdminKey()) {
    return NextResponse.json({
      ok: true,
      savedTo: "local_only",
      message: "Saved on this device only",
    });
  }

  const patch: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (typeof body.note === "string") {
    patch.notes = body.note.trim().slice(0, 500);
  }

  const res = await updateOfficerRow("reports", id, patch);
  if (!res.ok) {
    return NextResponse.json({ ok: false, error: res.message }, { status: 502 });
  }

  return NextResponse.json({ ok: true, savedTo: "supabase" });
}
