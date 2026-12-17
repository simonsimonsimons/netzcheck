// GET /api/notify-config: which channels are switched on, and the public Web Push key
import { emailEnabled } from "../../src/server/mail";
import { json } from "../../src/server/notify";
import type { Handler } from "../../src/server/types";

export const onRequestGet: Handler = ({ env }) =>
  json({ push: env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY ? env.VAPID_PUBLIC_KEY : null, email: emailEnabled(env) }, 200, {
    "Cache-Control": "public, max-age=300",
  });
