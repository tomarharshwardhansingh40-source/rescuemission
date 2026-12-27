import { NextResponse, type NextRequest } from "next/server";
import {
  OFFICER_COOKIE_NAME,
  isOfficerAuthRequired,
  verifyOfficerToken,
} from "@/lib/officer-auth";

const OFFICER_PAGE_PREFIXES = [
  "/officer",
  "/map",
  "/areas",
  "/silent",
  "/reports",
  "/zones",
  "/resources",
  "/alerts",
  "/analysis",
  "/complaints/officer",
];

function isOfficerPage(pathname: string): boolean {
  if (pathname === "/officer/login") return false;
  return OFFICER_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!isOfficerAuthRequired()) {
    if (pathname === "/officer/login") {
      const nextParam = req.nextUrl.searchParams.get("next");
      const target =
        nextParam &&
        nextParam.startsWith("/") &&
        !nextParam.startsWith("//") &&
        nextParam !== "/officer/login"
          ? nextParam
          : "/officer";
      const dest = req.nextUrl.clone();
      dest.pathname = target;
      dest.search = "";
      return NextResponse.redirect(dest);
    }
    return NextResponse.next();
  }

  const protectedApi = pathname.startsWith("/api/officer/");
  const protectedPage = isOfficerPage(pathname);

  if (!protectedApi && !protectedPage) {
    return NextResponse.next();
  }

  const token = req.cookies.get(OFFICER_COOKIE_NAME)?.value;
  const authed = await verifyOfficerToken(token);

  if (authed) {
    return NextResponse.next();
  }

  if (protectedApi) {
    return NextResponse.json(
      { ok: false, error: "Officer sign-in required." },
      { status: 401 }
    );
  }

  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname = "/officer/login";
  loginUrl.search = `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/officer/:path*",
    "/map/:path*",
    "/areas/:path*",
    "/silent/:path*",
    "/reports/:path*",
    "/zones/:path*",
    "/resources/:path*",
    "/alerts/:path*",
    "/analysis/:path*",
    "/complaints/officer/:path*",
    "/api/officer/:path*",
  ],
};
