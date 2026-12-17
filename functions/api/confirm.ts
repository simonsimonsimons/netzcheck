// GET /api/confirm?t=<token>: double opt-in link from the confirmation mail
import { confirm } from "../../src/server/notify";
import { notifyPath } from "../../src/lib/notify-text";
import type { Handler } from "../../src/server/types";

export const onRequestGet: Handler = async ({ request, env }) => {
  const url = new URL(request.url);
  const token = url.searchParams.get("t") ?? "";
  const locale = token ? await confirm(env, token) : null;
  return Response.redirect(`${url.origin}${notifyPath(locale ?? "de-de")}?s=${locale ? "confirmed" : "invalid"}`, 303);
};
