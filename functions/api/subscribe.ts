// POST /api/subscribe: outage alerts or contract-end reminder, by Web Push or email (double opt-in)
import { json, subscribe, type SubscribeInput } from "../../src/server/notify";
import type { Handler } from "../../src/server/types";

export const onRequestPost: Handler = async (ctx) => {
  const body = (await ctx.request.json().catch(() => null)) as SubscribeInput | null;
  if (!body) return json({ error: "body" }, 400);
  const res = await subscribe(ctx, body);
  return res.ok ? json({ state: res.state }) : json({ error: res.error }, res.status);
};
