import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { route } from "@/lib/server/http";
import { execute, queryOne } from "@/lib/server/db";

const COOKIE = "tt_vid";
const BOT = /bot|crawl|spider|slurp|preview|headless|curl|wget|python|monitor|lighthouse/i;

/** Today's date in India, so "Today" resets at Indian midnight. */
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

async function counts() {
  const [tot, day, views] = await Promise.all([
    queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM site_visitors"),
    queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM site_visitor_days WHERE day = ?", [today()]),
    queryOne<{ n: number }>("SELECT counter_value AS n FROM site_counters WHERE counter_key = 'page_views'"),
  ]);
  return { total: Number(tot?.n ?? 0), today: Number(day?.n ?? 0), views: Number(views?.n ?? 0) };
}

export const GET = route({ roles: "public" }, async () => counts());

/** Records one visit and returns the counts. */
export const POST = route({ roles: "public" }, async ({ req }) => {
  const existing = req.cookies.get(COOKIE)?.value;
  const id = existing && /^[a-f0-9]{32}$/.test(existing) ? existing : crypto.randomBytes(16).toString("hex");
  if (!BOT.test(req.headers.get("user-agent") ?? "")) {
    await execute(
      "INSERT INTO site_visitors (visitor_id, first_seen, last_seen) VALUES (?, UTC_TIMESTAMP(), UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE last_seen = UTC_TIMESTAMP()",
      [id],
    );
    await execute("INSERT IGNORE INTO site_visitor_days (day, visitor_id) VALUES (?, ?)", [today(), id]);
    await execute("UPDATE site_counters SET counter_value = counter_value + 1 WHERE counter_key = 'page_views'");
  }
  const res = NextResponse.json(await counts());
  if (id !== existing) {
    res.cookies.set(COOKIE, id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "true",
      path: "/",
      maxAge: 60 * 60 * 24 * 365 * 2,
    });
  }
  return res;
});
