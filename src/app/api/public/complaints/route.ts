import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSupabaseConfig, insertRow } from "@/lib/supabase-server";
import type { ComplaintCategory } from "@/types/rescue";

const ALLOWED_CATEGORIES: ComplaintCategory[] = [
  "no_help",
  "delayed_response",
  "rude_behaviour",
  "unfair_distribution",
  "other",
];

const ALLOWED_ZONES = new Set([
  "Z-01",
  "Z-02",
  "Z-03",
  "Z-04",
  "Z-05",
  "Z-06",
  "Z-07",
  "Z-08",
]);

function makeComplaintId(): string {
  const rand = Math.floor(10000 + Math.random() * 89999);
  return `CMP-2026-${rand}`;
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit("public_complaints", ip, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many requests. Please wait ${rl.retryAfterSec}s before trying again.`,
      },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const category = String(body.category ?? "").trim() as ComplaintCategory;
  if (!ALLOWED_CATEGORIES.includes(category)) {
    return NextResponse.json(
      { ok: false, error: "Please choose a valid complaint category." },
      { status: 400 }
    );
  }

  const zoneId = String(body.zoneId ?? "").trim().toUpperCase();
  if (!ALLOWED_ZONES.has(zoneId)) {
    return NextResponse.json(
      { ok: false, error: "Please choose a valid Indore zone (Z-01 to Z-08)." },
      { status: 400 }
    );
  }

  const locationText = String(body.locationText ?? "").trim().slice(0, 200);
  const department = String(body.department ?? "").trim().slice(0, 120);
  const description = String(body.description ?? "").trim().slice(0, 1500);
  if (locationText.length < 2 || description.length < 5 || !department) {
    return NextResponse.json(
      {
        ok: false,
        error: "Location, department, and a short description are required.",
      },
      { status: 400 }
    );
  }

  const lifeThreatening = Boolean(body.lifeThreatening);
  const complainantName = String(body.complainantName ?? "").trim().slice(0, 100);
  const complainantPhone = String(body.complainantPhone ?? "").trim().slice(0, 30);
  const isAnonymous = !complainantName && !complainantPhone;

  const id = makeComplaintId();
  const now = new Date().toISOString();

  if (!getSupabaseConfig()) {
    return NextResponse.json({
      ok: true,
      id,
      savedTo: "local_only",
      message: "Saved on this device only",
      createdAt: now,
    });
  }

  const res = await insertRow("complaints", {
    id,
    category,
    zone_id: zoneId,
    location_text: locationText,
    department,
    description,
    life_threatening: lifeThreatening,
    complainant_name: complainantName || null,
    complainant_phone: complainantPhone || null,
    is_anonymous: isAnonymous,
    status: "received",
    escalated_to_senior: false,
    is_demo: true,
    created_at: now,
    updated_at: now,
  });

  if (!res.ok) {
    return NextResponse.json({
      ok: true,
      id,
      savedTo: "local_only",
      message: "Saved on this device only",
      detail: res.message,
      createdAt: now,
    });
  }

  return NextResponse.json({
    ok: true,
    id,
    savedTo: "supabase",
    message: "Saved to shared database. You can track this ID from any device.",
    createdAt: now,
  });
}
