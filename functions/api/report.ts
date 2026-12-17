// POST /api/report {country, carrier, city}: "Hier hab ich auch kein Netz"
import { addReport, json, place } from "../../src/server/notify";
import type { Handler } from "../../src/server/types";

export const onRequestPost: Handler = async (ctx) => {
  const body = (await ctx.request.json().catch(() => null)) as Record<string, unknown> | null;
  const p = body && place(body.country, body.carrier, body.city);
  if (!p) return json({ error: "place" }, 400);
  return json(await addReport(ctx, p));
};
