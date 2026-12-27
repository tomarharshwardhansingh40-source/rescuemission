import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  OFFICER_COOKIE_NAME,
  OFFICER_SESSION_TTL_SECONDS,
  constantTimeEqual,
  createOfficerToken,
  isOfficerPasscodeConfigured,
  shouldUseSecureCookie,
} from "@/lib/officer-auth";

export async function POST(req: Request) {
  const rl = checkRateLimit("officer_login", getClientIp(req), 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `Too many login attempts. Wait ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  if (!isOfficerPasscodeConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "OFFICER_PASSCODE is not set on the server. Add it to .env.local (or hosting env vars) and restart.",
      },
      { status: 503 }
    );
  }

  let body: { passcode?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const submitted = String(body.passcode ?? "").trim();
  const expected = process.env.OFFICER_PASSCODE!.trim();

  if (!submitted || !constantTimeEqual(submitted, expected)) {
    return NextResponse.json(
      { ok: false, error: "Incorrect officer passcode." },
      { status: 401 }
    );
  }

  const token = await createOfficerToken();
  if (!token) {
    return NextResponse.json(
      { ok: false, error: "Could not create session cookie." },
      { status: 500 }
    );
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(OFFICER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: OFFICER_SESSION_TTL_SECONDS,
    secure: shouldUseSecureCookie(req),
  });
  return res;
}
