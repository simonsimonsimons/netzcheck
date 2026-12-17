// POST /api/cron with "Authorization: Bearer <CRON_SECRET>": sends due reminders, alerts left over
// from busy outages, and deletes expired data. Called by .github/workflows/notify-cron.yml.
import { cleanup, json, sendAlerts, sendReminders } from "../../src/server/notify";
import type { Handler } from "../../src/server/types";

export const onRequestPost: Handler = async ({ request, env }) => {
  if (!env.CRON_SECRET || request.headers.get("Authorization") !== `Bearer ${env.CRON_SECRET}`) return json({ error: "auth" }, 401);
  const origin = new URL(request.url).origin;
  const alerts = await sendAlerts(env, origin);
  const reminders = await sendReminders(env, origin, 40 - alerts);
  await cleanup(env);
  return json({ alerts, reminders });
};
