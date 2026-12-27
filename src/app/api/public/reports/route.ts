import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSupabaseConfig, insertRow } from "@/lib/supabase-server";
import { DISASTER_TYPES } from "@/lib/disasters";
import type { DisasterType, ReportNeed } from "@/types/rescue";

const ALLOWED_NEEDS: ReportNeed[] = [
  "boat",
  "evacuation",
  "medical",
  "food",
  "water",
  "shelter",
  "power",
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

function makeReportId(): string {
  const rand = Math.floor(10000 + Math.random() * 89999);
  return `R-${rand}`;
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit("public_reports", ip, 10, 60_000);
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

  const zoneId = String(body.zoneId ?? "").trim().toUpperCase();
  if (!ALLOWED_ZONES.has(zoneId)) {
    return NextResponse.json(
      { ok: false, error: "Please choose a valid Indore zone (Z-01 to Z-08)." },
      { status: 400 }
    );
  }

  const rawDisaster = String(body.disasterType ?? "flood").trim();
  const disasterType: DisasterType = DISASTER_TYPES.includes(rawDisaster as DisasterType)
    ? (rawDisaster as DisasterType)
    : "flood";

  const description = String(body.description ?? "").trim().slice(0, 1200);
  if (description.length < 4) {
    return NextResponse.json(
      { ok: false, error: "Please briefly describe what happened." },
      { status: 400 }
    );
  }

  const title =
    String(body.title ?? "").trim().slice(0, 120) ||
    `${disasterType.replace(/_/g, " ")}: ${description.slice(0, 60)}`;
  const landmark = String(body.landmark ?? "").trim().slice(0, 160);
  const peopleRaw = Number(body.peopleAffected);
  const peopleAffected = Number.isFinite(peopleRaw)
    ? Math.max(1, Math.min(5000, Math.round(peopleRaw)))
    : 1;
  const vulnerableRaw = Number(body.vulnerableCount);
  const vulnerableCount = Number.isFinite(vulnerableRaw)
    ? Math.max(0, Math.min(peopleAffected, Math.round(vulnerableRaw)))
    : 0;
  const immediateLifeThreat = Boolean(body.immediateLifeThreat);
  const needs = Array.isArray(body.needs)
    ? body.needs.filter((n): n is ReportNeed => ALLOWED_NEEDS.includes(n as ReportNeed))
    : [];

  const reporterName = String(body.reporterName ?? "").trim().slice(0, 100);
  const reporterPhone = String(body.reporterPhone ?? "").trim().slice(0, 30);
  const isAnonymous = !reporterName && !reporterPhone;

  const disasterDetails: Record<string, string> = {};
  if (body.disasterDetails && typeof body.disasterDetails === "object") {
    for (const [k, v] of Object.entries(body.disasterDetails as Record<string, unknown>).slice(0, 8)) {
      if (typeof v === "string" && v.trim()) {
        disasterDetails[k.slice(0, 40)] = v.trim().slice(0, 120);
      }
    }
  }

  const id = makeReportId();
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

  const res = await insertRow("reports", {
    id,
    zone_id: zoneId,
    disaster_type: disasterType,
    title,
    description,
    landmark,
    disaster_details: disasterDetails,
    people_affected: peopleAffected,
    vulnerable_count: vulnerableCount,
    needs: needs.length > 0 ? needs : ["evacuation"],
    immediate_life_threat: immediateLifeThreat,
    status: immediateLifeThreat ? "verified" : "unverified",
    reporter_name: reporterName || null,
    reporter_phone: reporterPhone || null,
    is_anonymous: isAnonymous,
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
