import { NextResponse } from "next/server";
import { isRequestFromOfficer } from "@/lib/officer-auth";
import {
  hasSupabaseAdminKey,
  insertRow,
  updateOfficerRow,
} from "@/lib/supabase-server";
import type { ComplaintStatus } from "@/types/rescue";

const ALLOWED_STATUS: ComplaintStatus[] = [
  "received",
  "under_review",
  "replied",
  "closed",
];

export async function PATCH(req: Request) {
  if (!(await isRequestFromOfficer(req))) {
    return NextResponse.json(
      { ok: false, error: "Officer sign-in required." },
      { status: 401 }
    );
  }
  let body: {
    id?: string;
    status?: string;
    escalatedToSenior?: boolean;
    closeReason?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const id = String(body.id ?? "").trim();
  if (!id) {
    return NextResponse.json({ ok: false, error: "Complaint ID required." }, { status: 400 });
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.status !== undefined) {
    const status = String(body.status) as ComplaintStatus;
    if (!ALLOWED_STATUS.includes(status)) {
      return NextResponse.json({ ok: false, error: "Invalid complaint status." }, { status: 400 });
    }
    if (status === "closed") {
      const reason = String(body.closeReason ?? "").trim();
      if (!reason) {
        return NextResponse.json(
          { ok: false, error: "Closing a complaint requires a written reason." },
          { status: 400 }
        );
      }
      patch.close_reason = reason.slice(0, 600);
      patch.closed_at = new Date().toISOString();
    }
    patch.status = status;
  }

  if (typeof body.escalatedToSenior === "boolean") {
    patch.escalated_to_senior = body.escalatedToSenior;
    if (body.escalatedToSenior) patch.escalated_at = new Date().toISOString();
  }

  if (!hasSupabaseAdminKey()) {
    return NextResponse.json({
      ok: true,
      savedTo: "local_only",
      message: "Saved on this device only",
    });
  }

  const res = await updateOfficerRow("complaints", id, patch);
  if (!res.ok) {
    return NextResponse.json({ ok: false, error: res.message }, { status: 502 });
  }

  return NextResponse.json({ ok: true, savedTo: "supabase" });
}

export async function POST(req: Request) {
  if (!(await isRequestFromOfficer(req))) {
    return NextResponse.json(
      { ok: false, error: "Officer sign-in required." },
      { status: 401 }
    );
  }
  // Adds an officer reply to a complaint (no delete allowed!)
  let body: { complaintId?: string; author?: string; message?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const complaintId = String(body.complaintId ?? "").trim();
  const message = String(body.message ?? "").trim().slice(0, 1000);
  const author = String(body.author ?? "Duty Officer").trim().slice(0, 80);
  if (!complaintId || message.length < 2) {
    return NextResponse.json(
      { ok: false, error: "Complaint ID and reply message are required." },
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

  const insertRes = await insertRow(
    "complaint_replies",
    {
      complaint_id: complaintId,
      author,
      message,
      created_at: new Date().toISOString(),
    },
    true
  );
  if (!insertRes.ok) {
    return NextResponse.json({ ok: false, error: insertRes.message }, { status: 502 });
  }

  await updateOfficerRow("complaints", complaintId, {
    status: "replied",
    updated_at: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true, savedTo: "supabase" });
}
