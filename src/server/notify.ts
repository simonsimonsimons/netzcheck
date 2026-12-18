// Outage reports, subscriptions (double opt-in), alerts and contract-end reminders.
// Shared by both features: one subscriptions table, one delivery path (Web Push or email).
import { MARKETS, cheapestPlan, formatPrice, planLabel, type Lang, type Market, type Plan } from "../data/markets";
import { OUTAGE_THRESHOLD, isNationwide } from "../data/outages";
import { LOCALES, parseLocale, path, type Locale } from "../lib/i18n";
import { emailEnabled, sendMail, simpleHtml } from "./mail";
import { msg, type AlertFacts } from "./messages";
import type { Ctx, Env } from "./types";
import { sendPush, type PushSubscriptionJSON } from "./webpush";

const HOUR = 3600;
/** Fetches per invocation stay below the platform's subrequest limit; the rest is sent on the next run. */
const BATCH = 40;
/** Reminder days before the end of the minimum term. */
export const REMINDER_DAYS = [42, 14];
/** Alerts are only sent for outages that started within this window. */
const ALERT_WINDOW = 3 * HOUR;
/** A new outage event for the same place opens at the earliest after this pause. */
const EVENT_COOLDOWN = 6 * HOUR;

export const now = () => Math.floor(Date.now() / 1000);

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

/** Salted, daily rotating hash of the IP address. Used only to count one report per person and hour. */
export async function ipHash(env: Env, req: Request) {
  const ip = req.headers.get("CF-Connecting-IP") ?? "local";
  const day = new Date().toISOString().slice(0, 10);
  const data = new TextEncoder().encode(`${env.IP_SALT ?? "dev"}|${day}|${ip}`);
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return [...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface Place { market: Market; carrier: string; city: string }

/** Checks country, carrier and city against the known lists, so the tables only hold real places. */
export function place(country: unknown, carrier: unknown, city: unknown, cityOptional = false): Place | null {
  const market = MARKETS[String(country).toUpperCase() as keyof typeof MARKETS];
  if (!market || !market.carriers.some((c) => c.id === carrier)) return null;
  if (cityOptional && (city === null || city === undefined || city === "")) return { market, carrier: carrier as string, city: "" };
  if (!market.cities.some((c) => c.slug === city)) return null;
  return { market, carrier: carrier as string, city: city as string };
}

const carrierName = (m: Market, id: string) => m.carriers.find((c) => c.id === id)?.name ?? id;
const cityName = (m: Market, slug: string) => m.cities.find((c) => c.slug === slug)?.name ?? slug;

// ---------- Outage reports ----------

export interface LiveStatus { active: boolean; reports24h: number; lastHour: number; hourly: number[] }

export async function liveStatus(env: Env, p: Place): Promise<LiveStatus> {
  const t = now();
  const { results } = await env.NOTIFY_DB.prepare(
    "SELECT CAST((? - created_at) / 3600 AS INTEGER) AS h, COUNT(*) AS n FROM reports WHERE country = ? AND carrier = ? AND city = ? AND created_at > ? GROUP BY h",
  ).bind(t, p.market.code, p.carrier, p.city, t - 24 * HOUR).all<{ h: number; n: number }>();
  const hourly = Array(24).fill(0) as number[];
  for (const r of results) if (r.h >= 0 && r.h < 24) hourly[23 - r.h] = r.n;
  const lastHour = hourly[23];
  return { active: lastHour >= OUTAGE_THRESHOLD, reports24h: hourly.reduce((a, b) => a + b, 0), lastHour, hourly };
}

export interface CountryStatus {
  /** live status per carrier and city, key "<carrier>|<city>"; places without reports are missing */
  places: Record<string, LiveStatus>;
  /** carriers whose reports in the last hour add up to a country-wide outage */
  nationwide: string[];
  /** unix seconds of the latest report per place (same keys as places) */
  lastAt: Record<string, number>;
}

/** Live status of every network and city in one country, from a single query. */
export async function countryStatus(env: Env, market: Market): Promise<CountryStatus> {
  const t = now();
  const { results } = await env.NOTIFY_DB.prepare(
    "SELECT carrier, city, CAST((? - created_at) / 3600 AS INTEGER) AS h, COUNT(*) AS n, MAX(created_at) AS last FROM reports WHERE country = ? AND created_at > ? GROUP BY carrier, city, h",
  ).bind(t, market.code, t - 24 * HOUR).all<{ carrier: string; city: string; h: number; n: number; last: number }>();
  const places: Record<string, LiveStatus> = {};
  const lastAt: Record<string, number> = {};
  for (const r of results) {
    if (r.h < 0 || r.h >= 24) continue;
    const st = (places[`${r.carrier}|${r.city}`] ??= { active: false, reports24h: 0, lastHour: 0, hourly: Array(24).fill(0) });
    st.hourly[23 - r.h] = r.n;
    const key = `${r.carrier}|${r.city}`;
    lastAt[key] = Math.max(lastAt[key] ?? 0, r.last);
  }
  for (const st of Object.values(places)) {
    st.lastHour = st.hourly[23];
    st.reports24h = st.hourly.reduce((a, b) => a + b, 0);
    st.active = st.lastHour >= OUTAGE_THRESHOLD;
  }
  const nationwide = market.carriers
    .map((c) => c.id)
    .filter((id) => isNationwide(market.cities.map((city) => places[`${id}|${city.slug}`]?.lastHour ?? 0)));
  return { places, nationwide, lastAt };
}

/** Stores one report (one per person, place and hour) and opens an outage event at the threshold. */
export async function addReport(ctx: Ctx, p: Place): Promise<{ counted: boolean; status: LiveStatus }> {
  const { env } = ctx;
  const t = now();
  const hash = await ipHash(env, ctx.request);
  const dup = await env.NOTIFY_DB.prepare(
    "SELECT 1 FROM reports WHERE country = ? AND carrier = ? AND city = ? AND ip_hash = ? AND created_at > ?",
  ).bind(p.market.code, p.carrier, p.city, hash, t - HOUR).first();
  if (!dup) {
    await env.NOTIFY_DB.prepare("INSERT INTO reports (country, carrier, city, ip_hash, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(p.market.code, p.carrier, p.city, hash, t).run();
  }
  const status = await liveStatus(env, p);
  if (status.active) {
    const recent = await env.NOTIFY_DB.prepare(
      "SELECT 1 FROM outage_events WHERE country = ? AND carrier = ? AND city = ? AND started_at > ?",
    ).bind(p.market.code, p.carrier, p.city, t - EVENT_COOLDOWN).first();
    if (!recent) {
      await env.NOTIFY_DB.prepare("INSERT INTO outage_events (country, carrier, city, started_at, reports) VALUES (?, ?, ?, ?, ?)")
        .bind(p.market.code, p.carrier, p.city, t, status.lastHour).run();
    }
  }
  // Alerts go out in the background; every report also helps send what an earlier run left over.
  ctx.waitUntil(sendAlerts(env, new URL(ctx.request.url).origin).catch((e) => console.error("alerts", e)));
  return { counted: !dup, status };
}

// ---------- Subscriptions ----------

export interface SubRow {
  id: number; token: string; kind: "outage" | "reminder"; channel: "email" | "push";
  email: string | null; push_endpoint: string | null; push_p256dh: string | null; push_auth: string | null;
  locale: Locale; country: string; carrier: string | null; city: string | null; end_date: string | null;
  gb: number | null; budget: number | null; stage: number; alerts_sent: number; last_event_id: number | null;
}

const randomToken = () => {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const EMAIL_RE = /^[^\s@<>",;]{1,64}@[^\s@<>",;]{1,190}\.[a-z]{2,}$/i;

export interface SubscribeInput {
  kind: "outage" | "reminder";
  channel: "email" | "push";
  locale: string;
  consent: boolean;
  email?: string;
  push?: PushSubscriptionJSON;
  country: string;
  carrier?: string;
  city?: string;
  endDate?: string;
  gb?: number;
  budget?: number;
}

type SubscribeResult = { ok: true; state: "pending" | "active" | "already" } | { ok: false; error: string; status: number };

export async function subscribe(ctx: Ctx, input: SubscribeInput): Promise<SubscribeResult> {
  const { env } = ctx;
  const origin = new URL(ctx.request.url).origin;
  const bad = (error: string, status = 400): SubscribeResult => ({ ok: false, error, status });
  if (!input || !input.consent) return bad("consent");
  if (!LOCALES.includes(input.locale as Locale)) return bad("locale");
  const locale = input.locale as Locale;
  const { lang } = parseLocale(locale);
  const m = msg(lang);

  let carrier: string | null = null, city: string | null = null, endDate: string | null = null;
  let gb: number | null = null, budget: number | null = null, what: string;
  if (input.kind === "outage") {
    const p = place(input.country, input.carrier, input.city, true);
    if (!p) return bad("place");
    carrier = p.carrier; city = p.city || null;
    what = m.whatOutage(carrierName(p.market, p.carrier), city ? cityName(p.market, city) : undefined);
  } else if (input.kind === "reminder") {
    const market = MARKETS[String(input.country).toUpperCase() as keyof typeof MARKETS];
    if (!market) return bad("country");
    if (input.carrier && market.carriers.some((c) => c.id === input.carrier)) carrier = input.carrier;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.endDate ?? "")) return bad("date");
    const end = Date.parse(`${input.endDate}T00:00:00Z`);
    const days = (end - Date.now()) / 86400000;
    if (!(days > 0 && days < 365 * 3)) return bad("date");
    endDate = input.endDate!;
    gb = Number.isFinite(input.gb) ? Math.max(0, Math.min(1000, Math.round(input.gb!))) : null;
    budget = Number.isFinite(input.budget) ? Math.max(0, Math.min(500, input.budget!)) : null;
    what = m.whatReminder(fmtDate(endDate, lang));
  } else return bad("kind");

  const hash = await ipHash(env, ctx.request);
  const recent = await env.NOTIFY_DB.prepare("SELECT COUNT(*) AS n FROM subscriptions WHERE ip_hash = ? AND created_at > ?")
    .bind(hash, now() - HOUR).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 10) return bad("rate", 429);

  const consent = `${what} (${input.channel}); ${new Date().toISOString()}; ${path.privacy(locale)}`;
  const country = String(input.country).toUpperCase();

  if (input.channel === "email") {
    if (!emailEnabled(env)) return bad("email-off", 503);
    const email = String(input.email ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 254) return bad("email");
    const existing = await env.NOTIFY_DB.prepare(
      "SELECT id, token, confirmed_at, created_at FROM subscriptions WHERE email = ? AND kind = ? AND country = ? AND IFNULL(carrier,'') = ? AND IFNULL(city,'') = ? AND IFNULL(end_date,'') = ?",
    ).bind(email, input.kind, country, carrier ?? "", city ?? "", endDate ?? "").first<{ id: number; token: string; confirmed_at: number | null; created_at: number }>();
    if (existing?.confirmed_at) return { ok: true, state: "already" };
    // A pending request is mailed again at most every 10 minutes, so the form can't be used to flood an inbox.
    if (existing && now() - existing.created_at < 600) return { ok: true, state: "pending" };
    const token = existing?.token ?? randomToken();
    if (existing) {
      await env.NOTIFY_DB.prepare("UPDATE subscriptions SET created_at = ?, ip_hash = ?, consent = ? WHERE id = ?").bind(now(), hash, consent, existing.id).run();
    } else {
      await env.NOTIFY_DB.prepare(
        `INSERT INTO subscriptions (token, kind, channel, email, locale, country, carrier, city, end_date, gb, budget, consent, ip_hash, created_at)
         VALUES (?, ?, 'email', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(token, input.kind, email, locale, country, carrier, city, endDate, gb, budget, consent, hash, now()).run();
    }
    const confirmUrl = `${origin}/api/confirm?t=${token}`;
    const body = m.confirmBody(what);
    const sent = await sendMail(env, {
      to: email,
      subject: m.confirmSubject(what),
      text: [...body, "", `${m.confirmButton}: ${confirmUrl}`, "", ...m.footer].join("\n"),
      html: simpleHtml({ heading: m.confirmHeading, paragraphs: body, button: { label: m.confirmButton, url: confirmUrl }, footer: m.footer }),
    });
    return sent ? { ok: true, state: "pending" } : bad("send", 502);
  }

  // Web Push: the browser's permission prompt is the opt-in, so the subscription is active at once.
  const push = input.push;
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return bad("push-off", 503);
  if (!push || typeof push.endpoint !== "string" || !/^https:\/\//.test(push.endpoint) || !push.keys?.p256dh || !push.keys?.auth) return bad("push");
  const existing = await env.NOTIFY_DB.prepare(
    "SELECT id FROM subscriptions WHERE push_endpoint = ? AND kind = ? AND country = ? AND IFNULL(carrier,'') = ? AND IFNULL(city,'') = ?",
  ).bind(push.endpoint, input.kind, country, carrier ?? "", city ?? "").first<{ id: number }>();
  if (existing) {
    await env.NOTIFY_DB.prepare("UPDATE subscriptions SET push_p256dh = ?, push_auth = ?, end_date = ?, gb = ?, budget = ?, stage = 0 WHERE id = ?")
      .bind(push.keys.p256dh, push.keys.auth, endDate, gb, budget, existing.id).run();
    return { ok: true, state: "already" };
  }
  const token = randomToken();
  await env.NOTIFY_DB.prepare(
    `INSERT INTO subscriptions (token, kind, channel, push_endpoint, push_p256dh, push_auth, locale, country, carrier, city, end_date, gb, budget, consent, created_at, confirmed_at)
     VALUES (?, ?, 'push', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(token, input.kind, push.endpoint, push.keys.p256dh, push.keys.auth, locale, country, carrier, city, endDate, gb, budget, consent, now(), now()).run();
  return { ok: true, state: "active" };
}

export async function subLocale(env: Env, token: string) {
  const row = await env.NOTIFY_DB.prepare("SELECT locale FROM subscriptions WHERE token = ?").bind(token).first<{ locale: Locale }>();
  return row?.locale ?? null;
}

export async function confirm(env: Env, token: string) {
  const row = await env.NOTIFY_DB.prepare("SELECT locale FROM subscriptions WHERE token = ?").bind(token).first<{ locale: Locale }>();
  if (!row) return null;
  await env.NOTIFY_DB.prepare("UPDATE subscriptions SET confirmed_at = IFNULL(confirmed_at, ?), ip_hash = NULL WHERE token = ?").bind(now(), token).run();
  return row.locale;
}

/** Deletes one subscription, or with `all` every subscription of the same email address or browser. */
export async function unsubscribe(env: Env, token: string, all = false) {
  const row = await env.NOTIFY_DB.prepare("SELECT locale, email, push_endpoint FROM subscriptions WHERE token = ?")
    .bind(token).first<{ locale: Locale; email: string | null; push_endpoint: string | null }>();
  if (!row) return null;
  if (all && row.email) await env.NOTIFY_DB.prepare("DELETE FROM subscriptions WHERE email = ?").bind(row.email).run();
  else if (all && row.push_endpoint) await env.NOTIFY_DB.prepare("DELETE FROM subscriptions WHERE push_endpoint = ?").bind(row.push_endpoint).run();
  else await env.NOTIFY_DB.prepare("DELETE FROM subscriptions WHERE token = ?").bind(token).run();
  return row.locale;
}

/** Removes every subscription of one browser (the page's "turn off" button). */
export async function unsubscribeEndpoint(env: Env, endpoint: string) {
  await env.NOTIFY_DB.prepare("DELETE FROM subscriptions WHERE push_endpoint = ?").bind(endpoint).run();
}

/** Which subscriptions a browser holds, so the page can show "active" instead of the form. */
export async function pushState(env: Env, endpoint: string) {
  const { results } = await env.NOTIFY_DB.prepare("SELECT kind, country, carrier, city, end_date FROM subscriptions WHERE push_endpoint = ?")
    .bind(endpoint).all<{ kind: string; country: string; carrier: string | null; city: string | null; end_date: string | null }>();
  return results;
}

// ---------- Delivery ----------

interface Note { title: string; body: string[]; url: string; button: string; tag: string }

async function deliver(env: Env, origin: string, sub: SubRow, note: Note): Promise<"ok" | "gone" | "error"> {
  const m = msg(parseLocale(sub.locale).lang);
  if (sub.channel === "push") {
    if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return "error";
    return sendPush(
      { endpoint: sub.push_endpoint!, keys: { p256dh: sub.push_p256dh!, auth: sub.push_auth! } },
      { title: note.title, body: note.body.join(" "), url: note.url, tag: note.tag },
      { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT ?? `mailto:kontakt@${new URL(origin).hostname}` },
    );
  }
  const unsub = `${origin}/api/unsubscribe?t=${sub.token}`;
  const ok = await sendMail(env, {
    to: sub.email!,
    subject: note.title,
    unsubscribeUrl: unsub,
    text: [...note.body, "", `${note.button}: ${note.url}`, "", ...m.footer, `${m.unsubscribe}: ${unsub}`].join("\n"),
    html: simpleHtml({ heading: note.title, paragraphs: note.body, button: { label: note.button, url: note.url }, footer: m.footer, unsubscribe: { label: m.unsubscribe, url: unsub } }),
  });
  return ok ? "ok" : "error";
}

const fmtDate = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "de" ? "de-DE" : "en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

// ---------- Outage alerts ----------

/** Sends alerts for recent outage events to subscriptions that haven't had them yet, up to one batch. */
export async function sendAlerts(env: Env, origin: string, budget = BATCH) {
  const t = now();
  const { results: events } = await env.NOTIFY_DB.prepare(
    "SELECT id, country, carrier, city, reports FROM outage_events WHERE started_at > ? ORDER BY id",
  ).bind(t - ALERT_WINDOW).all<{ id: number; country: string; carrier: string; city: string; reports: number }>();
  let sent = 0;
  for (const ev of events) {
    if (sent >= budget) break;
    const { results: subs } = await env.NOTIFY_DB.prepare(
      `SELECT * FROM subscriptions WHERE kind = 'outage' AND confirmed_at IS NOT NULL AND country = ? AND carrier = ?
       AND (city IS NULL OR city = ?) AND IFNULL(last_event_id, 0) < ? LIMIT ?`,
    ).bind(ev.country, ev.carrier, ev.city, ev.id, budget - sent).all<SubRow>();
    const market = MARKETS[ev.country as keyof typeof MARKETS];
    for (const sub of subs) {
      sent++;
      const nth = sub.alerts_sent + 1;
      const lang = parseLocale(sub.locale).lang;
      // From the third alert on, the message names a cheaper way out: the cheapest plan on another network.
      const altPlan = nth >= 3
        ? market.carriers.filter((c) => c.id !== ev.carrier).map((c) => cheapestPlan(market, c.id)).filter((x): x is Plan => !!x).sort((a, b) => a.price - b.price)[0]
        : undefined;
      const facts: AlertFacts = {
        carrier: carrierName(market, ev.carrier), city: cityName(market, ev.city), reports: ev.reports, nth,
        alt: altPlan && { plan: planLabel(altPlan), carrier: carrierName(market, altPlan.carrier), price: formatPrice(altPlan.price, market.currency, lang) },
      };
      const m = msg(lang);
      const url = `${origin}${path.outage(sub.locale, ev.carrier, ev.city)}?utm_source=alert&utm_medium=${sub.channel}`;
      const res = await deliver(env, origin, sub, { title: m.alertTitle(facts), body: [m.alertBody(facts)], url, button: m.alertButton(facts), tag: `outage-${ev.carrier}-${ev.city}` });
      if (res === "gone") await env.NOTIFY_DB.prepare("DELETE FROM subscriptions WHERE id = ?").bind(sub.id).run();
      else await env.NOTIFY_DB.prepare("UPDATE subscriptions SET last_event_id = ?, alerts_sent = alerts_sent + ?, last_sent_at = ? WHERE id = ?")
        .bind(ev.id, res === "ok" ? 1 : 0, t, sub.id).run();
    }
  }
  return sent;
}

// ---------- Contract-end reminders ----------

/** Same rule as the checker: cheapest plan with enough data within budget, else the cheapest with enough data. */
export function planFor(market: Market, carrierId: string, minGb: number, maxPrice: number) {
  const ok = market.plans.filter((p) => p.carrier === carrierId && (p.gb === 0 || p.gb >= minGb)).sort((a, b) => a.price - b.price);
  return ok.find((p) => p.price <= maxPrice) ?? ok[0];
}

export async function sendReminders(env: Env, origin: string, budget = BATCH) {
  const today = new Date().toISOString().slice(0, 10);
  const daysUntil = (iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  // Contracts that have ended need no more reminders.
  await env.NOTIFY_DB.prepare("DELETE FROM subscriptions WHERE kind = 'reminder' AND end_date < ?").bind(today).run();
  const { results } = await env.NOTIFY_DB.prepare(
    `SELECT * FROM subscriptions WHERE kind = 'reminder' AND confirmed_at IS NOT NULL AND stage < ? ORDER BY end_date LIMIT 500`,
  ).bind(REMINDER_DAYS.length).all<SubRow>();
  let sent = 0;
  for (const sub of results) {
    if (sent >= budget) break;
    const left = daysUntil(sub.end_date!);
    // Next due stage: the last threshold already reached. Skips stages that were missed (e.g. late sign-up).
    let stage = sub.stage;
    while (stage < REMINDER_DAYS.length - 1 && left <= REMINDER_DAYS[stage + 1]) stage++;
    if (left > REMINDER_DAYS[stage]) continue;
    sent++;
    const { lang, market } = parseLocale(sub.locale);
    const m = msg(lang);
    const plan = sub.carrier ? planFor(market, sub.carrier, sub.gb ?? 10, sub.budget ?? 30) : undefined;
    const facts = {
      endDate: fmtDate(sub.end_date!, lang), daysLeft: left,
      carrier: sub.carrier ? carrierName(market, sub.carrier) : undefined,
      plan: plan && {
        name: planLabel(plan),
        price: `${formatPrice(plan.price, market.currency, lang)} ${lang === "de" ? "pro Monat" : "per month"}`,
        gb: plan.gb ? `${plan.gb} GB` : lang === "de" ? "unbegrenzt" : "unlimited",
      },
    };
    const url = `${origin}${path.home(sub.locale)}?utm_source=reminder&utm_medium=${sub.channel}`;
    const res = await deliver(env, origin, sub, { title: m.reminderTitle(facts), body: m.reminderBody(facts), url, button: m.reminderButton, tag: "contract-end" });
    if (res === "gone") await env.NOTIFY_DB.prepare("DELETE FROM subscriptions WHERE id = ?").bind(sub.id).run();
    else if (res === "ok") await env.NOTIFY_DB.prepare("UPDATE subscriptions SET stage = ?, last_sent_at = ? WHERE id = ?").bind(stage + 1, now(), sub.id).run();
  }
  return sent;
}

/** Deletes what is no longer needed: unconfirmed sign-ups after 48 h, reports after 30 days, events after 90 days. */
export async function cleanup(env: Env) {
  const t = now();
  await env.NOTIFY_DB.batch([
    env.NOTIFY_DB.prepare("DELETE FROM subscriptions WHERE confirmed_at IS NULL AND created_at < ?").bind(t - 48 * HOUR),
    env.NOTIFY_DB.prepare("DELETE FROM reports WHERE created_at < ?").bind(t - 30 * 24 * HOUR),
    env.NOTIFY_DB.prepare("DELETE FROM outage_events WHERE started_at < ?").bind(t - 90 * 24 * HOUR),
  ]);
}
