import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const STUDENT_PREFIXES = ["/dashboard", "/lessons", "/tests", "/practice", "/games", "/reports", "/leaderboard", "/profile"];

async function roleFromCookie(req: NextRequest): Promise<string | null> {
  const token = req.cookies.get("tt_session")?.value;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"] });
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

const home = (role: string) => (role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/dashboard");

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const role = await roleFromCookie(req);
  // Behind a reverse proxy req.url carries the internal address (localhost:PORT), so build redirects
  // from the host and scheme the browser used, as forwarded by Nginx/Apache.
  const first = (v: string | null) => v?.split(",")[0].trim() || null;
  const host = first(req.headers.get("x-forwarded-host")) ?? first(req.headers.get("host")) ?? req.nextUrl.host;
  const proto = first(req.headers.get("x-forwarded-proto")) ?? req.nextUrl.protocol.replace(":", "");
  const redirect = (to: string) => NextResponse.redirect(new URL(to, `${proto === "https" ? "https" : "http"}://${host}`));

  if (pathname === "/") return redirect(role ? home(role) : "/login");
  if (pathname === "/login" || pathname === "/signup") return role ? redirect(home(role)) : NextResponse.next();

  const needs =
    pathname.startsWith("/admin") ? ["admin"]
    : pathname.startsWith("/teacher") ? ["teacher", "admin"]
    : pathname.startsWith("/results/") ? ["admin", "teacher", "student"]
    : STUDENT_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/")) ? ["student"]
    : null;
  if (!needs) return NextResponse.next();
  if (!role) return redirect(`/login?next=${encodeURIComponent(pathname)}`);
  if (!needs.includes(role)) return redirect(home(role));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|favicon|sw.js|manifest|icons|.*\\.(?:png|svg|jpg|ico|woff2?)$).*)"],
};
