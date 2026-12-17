// Email through Cloudflare Email Service (REST API), so Pages Functions can send without a send_email binding.
// Sending to arbitrary recipients needs the Workers Paid plan and an onboarded sending domain (see README).
import type { Env } from "./types";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** one-click unsubscribe URL (RFC 8058), set for every mail except the opt-in confirmation */
  unsubscribeUrl?: string;
}

export const emailEnabled = (env: Env) => Boolean(env.EMAIL_ACCOUNT_ID && env.EMAIL_API_TOKEN && env.MAIL_FROM);

function parseFrom(from: string) {
  const m = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return m ? { address: m[2], name: m[1] || undefined } : { address: from.trim() };
}

export async function sendMail(env: Env, mail: Mail): Promise<boolean> {
  if (!emailEnabled(env)) return false;
  const headers: Record<string, string> = {};
  if (mail.unsubscribeUrl) {
    headers["List-Unsubscribe"] = `<${mail.unsubscribeUrl}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.EMAIL_ACCOUNT_ID}/email/sending/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.EMAIL_API_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: parseFrom(env.MAIL_FROM!), to: mail.to, subject: mail.subject, text: mail.text, html: mail.html, headers }),
  });
  if (!res.ok) console.error("mail failed", res.status, (await res.text()).slice(0, 300));
  return res.ok;
}

const escHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Plain, readable HTML version of a text mail with one button. */
export function simpleHtml(opts: { heading: string; paragraphs: string[]; button?: { label: string; url: string }; footer: string[]; unsubscribe?: { label: string; url: string } }) {
  const p = (s: string) => `<p style="margin:0 0 16px">${escHtml(s)}</p>`;
  const btn = opts.button
    ? `<p style="margin:24px 0"><a href="${escHtml(opts.button.url)}" style="background:#ffcc1f;color:#0d1430;padding:12px 20px;border-radius:4px;font-weight:700;text-decoration:none;display:inline-block">${escHtml(opts.button.label)}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f4f6fb;font:16px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;color:#0d1430">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#1f3bd6;color:#fff;padding:16px 20px;border-radius:10px 10px 0 0;font-weight:800">Netzcheck</div>
<div style="background:#fff;padding:24px 20px;border-radius:0 0 10px 10px">
<h1 style="font-size:22px;margin:0 0 16px">${escHtml(opts.heading)}</h1>
${opts.paragraphs.map(p).join("")}${btn}
</div>
<div style="font-size:13px;color:#56607a;padding:16px 4px">${opts.footer.map((f) => escHtml(f)).join("<br>")}${opts.unsubscribe ? `<br><a href="${escHtml(opts.unsubscribe.url)}" style="color:#56607a">${escHtml(opts.unsubscribe.label)}</a>` : ""}</div>
</div></body></html>`;
}
