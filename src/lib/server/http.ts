import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z, ZodError } from "zod";
import { getCurrentUser, type Role, type SessionUser } from "./auth";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
export const notFound = (what = "Not found") => new HttpError(404, what);
export const forbidden = (what = "You do not have permission to do this") => new HttpError(403, what);
export const badRequest = (what: string) => new HttpError(400, what);

type Ctx<P, B, Q> = { req: NextRequest; user: SessionUser; params: P; body: B; query: Q; raw: Record<string, unknown> };
type PublicCtx<P, B, Q> = { req: NextRequest; user: SessionUser | null; params: P; body: B; query: Q; raw: Record<string, unknown> };

interface Opts<B extends z.ZodTypeAny | undefined, Q extends z.ZodTypeAny | undefined> {
  roles?: Role[] | "public";
  body?: B;
  query?: Q;
}

type Infer<T> = T extends z.ZodTypeAny ? z.infer<T> : undefined;

/**
 * Wraps a route handler with authentication, role-based authorisation, zod validation of
 * body and query string, a same-origin check for state-changing requests and uniform errors.
 */
export function route<P = Record<string, string>, B extends z.ZodTypeAny | undefined = undefined, Q extends z.ZodTypeAny | undefined = undefined>(
  opts: Opts<B, Q> & { roles: "public" },
  fn: (ctx: PublicCtx<P, Infer<B>, Infer<Q>>) => Promise<unknown>,
): (req: NextRequest, context: { params: Promise<P> }) => Promise<Response>;
export function route<P = Record<string, string>, B extends z.ZodTypeAny | undefined = undefined, Q extends z.ZodTypeAny | undefined = undefined>(
  opts: Opts<B, Q>,
  fn: (ctx: Ctx<P, Infer<B>, Infer<Q>>) => Promise<unknown>,
): (req: NextRequest, context: { params: Promise<P> }) => Promise<Response>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function route(opts: Opts<z.ZodTypeAny | undefined, z.ZodTypeAny | undefined>, fn: (ctx: any) => Promise<unknown>) {
  return async (req: NextRequest, context: { params: Promise<unknown> }) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") {
        const origin = req.headers.get("origin");
        const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
        if (origin && host && new URL(origin).host !== host) throw new HttpError(403, "Cross-origin request rejected");
      }
      const user = await getCurrentUser();
      if (opts.roles !== "public") {
        if (!user) throw new HttpError(401, "Please sign in");
        if (opts.roles && !opts.roles.includes(user.role)) throw forbidden();
      }
      let body: unknown = undefined;
      let raw: unknown = {};
      if (opts.body) {
        try {
          raw = await req.json();
        } catch {
          throw badRequest("Request body must be valid JSON");
        }
        body = opts.body.parse(raw);
      }
      let query: unknown = undefined;
      if (opts.query) query = opts.query.parse(Object.fromEntries(req.nextUrl.searchParams.entries()));
      const params = context?.params ? await context.params : {};
      const result = await fn({ req, user, params, body, query, raw: (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown> });
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        const first = e.issues[0];
        return NextResponse.json(
          { error: first ? `${first.path.join(".") || "input"}: ${first.message}` : "Invalid input", issues: e.issues },
          { status: 400 },
        );
      }
      const code = (e as { code?: string }).code;
      if (code === "ER_DUP_ENTRY") return NextResponse.json({ error: "A record with this value already exists" }, { status: 409 });
      if (code === "ER_ROW_IS_REFERENCED_2") return NextResponse.json({ error: "This record is in use and cannot be deleted" }, { status: 409 });
      console.error("[api]", req.method, req.nextUrl.pathname, e);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

export const idParam = (v: string | undefined) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw badRequest("Invalid id");
  return n;
};

/**
 * Client IP for rate limiting. The reverse proxy (Nginx sets X-Forwarded-For to the peer address;
 * Apache appends it) puts the real address last, so earlier, client-supplied entries are ignored.
 */
export function clientIp(req: NextRequest): string {
  const parts = (req.headers.get("x-forwarded-for") ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  return (parts[parts.length - 1] ?? "local").slice(0, 64);
}
