import { z } from "zod";
import { route, idParam, notFound } from "@/lib/server/http";
import { execute } from "@/lib/server/db";

const body = z.object({ is_revoked: z.boolean() });

export const PATCH = route<{ id: string }, typeof body>({ roles: ["admin"], body }, async ({ params, body }) => {
  const r = await execute("UPDATE certificates SET is_revoked = ? WHERE id = ?", [body.is_revoked ? 1 : 0, idParam(params.id)]);
  if (!r.affectedRows) throw notFound("Certificate not found");
  return { ok: true };
});

/** Reject (delete) a certificate request that has not been issued yet. */
export const DELETE = route<{ id: string }>({ roles: ["admin"] }, async ({ params }) => {
  const r = await execute("DELETE FROM certificates WHERE id = ? AND status = 'pending'", [idParam(params.id)]);
  if (!r.affectedRows) throw notFound("No pending request with this id");
  return { ok: true };
});
