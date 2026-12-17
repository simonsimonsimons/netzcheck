// GET /api/status?country=DE&carrier=o2&city=berlin: live report counts of the last 24 hours
import { json, liveStatus, place } from "../../src/server/notify";
import type { Handler } from "../../src/server/types";

export const onRequestGet: Handler = async ({ request, env }) => {
  const q = new URL(request.url).searchParams;
  const p = place(q.get("country"), q.get("carrier"), q.get("city"));
  if (!p) return json({ error: "place" }, 400);
  return json(await liveStatus(env, p), 200, { "Cache-Control": "public, max-age=60" });
};
