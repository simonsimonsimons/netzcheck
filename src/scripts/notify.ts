// Client side of the sign-up box (components/Notify.astro): channel choice, Web Push subscription, submit.

interface Cfg {
  kind: "outage" | "reminder";
  locale: string;
  country: string;
  carrier: string | null;
  city: string | null;
  carriers: Record<string, string>;
  text: {
    pending: string; active: string; already: string; unavailable: string; pushOffDone: string;
    remWithCheck: string; remNoCheck: string;
    errors: Record<"consent" | "email" | "date" | "denied" | "unsupported" | "rate" | "generic", string>;
  };
}

let configPromise: Promise<{ push: string | null; email: boolean }> | undefined;
const serverConfig = () =>
  (configPromise ??= fetch("/api/notify-config")
    .then((r) => (r.ok ? r.json() : { push: null, email: false }))
    .catch(() => ({ push: null, email: false })));

const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function keyBytes(b64url: string) {
  const s = atob(b64url.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64url.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function pushSubscription(publicKey: string, create: boolean) {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  if (existing || !create) return existing;
  if ((await Notification.requestPermission()) !== "granted") throw new Error("denied");
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
}

/** Latest result of the address check, sent by Checker.astro, so the reminder can name the best plan. */
let best: { carrier: string; gb: number; budget: number } | undefined;
document.addEventListener("netzcheck:best", (e) => {
  best = (e as CustomEvent).detail;
  document.dispatchEvent(new Event("netzcheck:best-updated"));
});

export async function initNotify(root: HTMLElement) {
  const cfg = JSON.parse(root.dataset.notify!) as Cfg;
  const T = cfg.text;
  const form = root.querySelector("form")!;
  const msg = form.querySelector<HTMLElement>(".msg")!;
  const emailRow = form.querySelector<HTMLElement>("[data-email]")!;
  const emailInput = form.querySelector<HTMLInputElement>("input[name=email]")!;
  const offBtn = root.querySelector<HTMLButtonElement>("[data-push-off]")!;
  const radios = [...form.querySelectorAll<HTMLInputElement>("input[name=channel]")];
  const say = (text: string, err = false) => { msg.textContent = text; msg.classList.toggle("err", err); };

  if (cfg.kind === "reminder") {
    const hint = form.querySelector<HTMLElement>("[data-hint]")!;
    const update = () => { hint.textContent = best ? T.remWithCheck.replace("{net}", cfg.carriers[best.carrier] ?? best.carrier) : T.remNoCheck; };
    document.addEventListener("netzcheck:best-updated", update);
    update();
  }

  const server = await serverConfig();
  const canPush = Boolean(server.push) && pushSupported();
  const avail = { push: canPush, email: server.email };
  for (const r of radios) {
    const ok = avail[r.value as "push" | "email"];
    r.disabled = !ok;
    r.closest("label")!.toggleAttribute("data-disabled", !ok);
    // Hide a channel the site has switched off; keep "push" visible but disabled when only this browser lacks it.
    if (r.value === "email" && !server.email) r.closest("label")!.hidden = true;
    if (r.value === "push" && !server.push) r.closest("label")!.hidden = true;
  }
  if (!avail.push && !avail.email) {
    form.querySelectorAll("input, button").forEach((el) => ((el as HTMLInputElement).disabled = true));
    say(server.push && !pushSupported() ? T.errors.unsupported : T.unavailable, true);
    return;
  }
  (radios.find((r) => !r.disabled && r.value === "push") ?? radios.find((r) => !r.disabled))!.checked = true;
  const syncChannel = () => { emailRow.hidden = form.channel.value !== "email"; };
  radios.forEach((r) => r.addEventListener("change", syncChannel));
  syncChannel();

  // Show the "stop push" link when this browser already has a subscription with us.
  if (canPush && Notification.permission === "granted") {
    pushSubscription(server.push!, false).then((s) => { if (s) offBtn.hidden = false; }).catch(() => {});
  }
  offBtn.addEventListener("click", async () => {
    try {
      const s = await pushSubscription(server.push!, false);
      if (s) {
        await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: s.endpoint, action: "remove" }) });
        await s.unsubscribe();
      }
      offBtn.hidden = true;
      say(T.pushOffDone);
    } catch { say(T.errors.generic, true); }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const channel = form.channel.value as "push" | "email";
    if (!(form.consent as HTMLInputElement).checked) return say(T.errors.consent, true);
    const body: Record<string, unknown> = { kind: cfg.kind, channel, locale: cfg.locale, consent: true, country: cfg.country };
    if (cfg.kind === "outage") {
      body.carrier = cfg.carrier;
      const scope = form.querySelector<HTMLInputElement>("input[name=scope]:checked");
      body.city = scope ? scope.value : cfg.city;
    } else {
      const date = (form.endDate as HTMLInputElement).value;
      if (!date || date <= new Date().toISOString().slice(0, 10)) return say(T.errors.date, true);
      Object.assign(body, { endDate: date }, best ? { carrier: best.carrier, gb: best.gb, budget: best.budget } : {});
    }
    if (channel === "email") {
      if (!emailInput.checkValidity() || !emailInput.value) return say(T.errors.email, true);
      body.email = emailInput.value.trim();
    }
    const button = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
    button.disabled = true;
    say("");
    try {
      if (channel === "push") {
        const sub = await pushSubscription(server.push!, true).catch((err) => {
          throw new Error(Notification.permission === "denied" || err?.message === "denied" ? "denied" : "generic");
        });
        body.push = sub!.toJSON();
      }
      const res = await fetch("/api/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json().catch(() => ({}))) as { state?: string; error?: string };
      if (!res.ok) throw new Error(data.error ?? "generic");
      say(data.state === "pending" ? T.pending : data.state === "already" ? T.already : T.active);
      if (channel === "push") offBtn.hidden = false;
      form.querySelectorAll<HTMLElement>("fieldset, .row, .consent, button[type=submit]").forEach((el) => (el.hidden = true));
    } catch (err) {
      const code = (err as Error).message as keyof Cfg["text"]["errors"];
      say(T.errors[code] ?? T.errors.generic, true);
    } finally {
      button.disabled = false;
    }
  });
}
