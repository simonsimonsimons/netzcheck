// Unsubscribe links in every message.
// GET only leads to a page with a button, because mail scanners open links on their own.
// POST unsubscribes: from that button, and as RFC 8058 one-click from mail clients (List-Unsubscribe-Post).
import { subLocale, unsubscribe } from "../../src/server/notify";
import { notifyPath } from "../../src/lib/notify-text";
import type { Handler } from "../../src/server/types";

export const onRequestGet: Handler = async ({ request, env }) => {
  const url = new URL(request.url);
  const token = url.searchParams.get("t") ?? "";
  const locale = token ? await subLocale(env, token) : null;
  if (!locale) return Response.redirect(`${url.origin}${notifyPath("de-de")}?s=invalid`, 303);
  return Response.redirect(`${url.origin}${notifyPath(locale)}?u=${encodeURIComponent(token)}`, 303);
};

export const onRequestPost: Handler = async ({ request, env }) => {
  const url = new URL(request.url);
  const form = await request.formData().catch(() => null);
  const token = url.searchParams.get("t") ?? String(form?.get("t") ?? "");
  const all = form?.get("all") === "1";
  const locale = token ? await unsubscribe(env, token, all) : null;
  // Mail clients doing one-click only need a 2xx; browsers get the result page.
  if (form?.get("List-Unsubscribe") === "One-Click") return new Response(null, { status: 204 });
  return Response.redirect(`${url.origin}${notifyPath(locale ?? "de-de")}?s=${locale ? "unsubscribed" : "invalid"}`, 303);
};
