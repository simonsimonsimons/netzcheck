// POST /api/push {endpoint, action: "state" | "remove"}: what this browser is subscribed to, or remove all of it.
// The endpoint URL is secret to the browser, so it serves as its own key.
import { json, pushState, unsubscribeEndpoint } from "../../src/server/notify";
import type { Handler } from "../../src/server/types";

export const onRequestPost: Handler = async ({ request, env }) => {
  const body = (await request.json().catch(() => null)) as { endpoint?: string; action?: string } | null;
  if (!body?.endpoint || !/^https:\/\//.test(body.endpoint)) return json({ error: "endpoint" }, 400);
  if (body.action === "remove") {
    await unsubscribeEndpoint(env, body.endpoint);
    return json({ removed: true });
  }
  return json({ subscriptions: await pushState(env, body.endpoint) });
};
