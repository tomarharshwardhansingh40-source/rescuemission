import { NextResponse } from "next/server";
import {
  OFFICER_COOKIE_NAME,
  isOfficerAuthRequired,
  shouldUseSecureCookie,
} from "@/lib/officer-auth";

export async function POST(req: Request) {
  const res = NextResponse.json({ ok: true, authRequired: isOfficerAuthRequired() });
  res.cookies.set(OFFICER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: shouldUseSecureCookie(req),
  });
  return res;
}
