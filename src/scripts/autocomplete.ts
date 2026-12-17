// Address autocomplete backed by Photon (OpenStreetMap geocoder, https://photon.komoot.io).
// For production traffic, self-host Photon or use a paid geocoder: the public
// instance is for fair, low-volume use only.

const PHOTON = "https://photon.komoot.io/api/";
const DACH_BBOX = "5.9,45.8,17.2,55.1";

export interface Suggestion {
  label: string;
  detail: string;
  lat: number;
  lon: number;
  countryCode: string;
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string; street?: string; housenumber?: string; postcode?: string;
    city?: string; district?: string; country?: string; countrycode?: string;
  };
}

export async function searchAddress(q: string, lang: string, country: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const url = new URL(PHOTON);
  url.searchParams.set("q", q);
  url.searchParams.set("lang", lang);
  url.searchParams.set("limit", "8");
  url.searchParams.set("bbox", DACH_BBOX);
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as { features: PhotonFeature[] };
  const seen = new Set<string>();
  return data.features
    .filter((f) => ["DE", "AT", "CH"].includes((f.properties.countrycode ?? "").toUpperCase()))
    .map((f) => {
      const p = f.properties;
      const street = p.street ? `${p.street}${p.housenumber ? " " + p.housenumber : ""}` : (p.name ?? "");
      const place = [p.postcode, p.city ?? p.district].filter(Boolean).join(" ");
      return {
        label: [street, place].filter(Boolean).join(", "),
        detail: [p.district && p.district !== p.city ? p.district : "", p.country].filter(Boolean).join(" · "),
        lat: f.geometry.coordinates[1],
        lon: f.geometry.coordinates[0],
        countryCode: (p.countrycode ?? "").toUpperCase(),
      };
    })
    .filter((s) => s.label && !seen.has(s.label) && seen.add(s.label))
    // Addresses in the page's country first.
    .sort((a, b) => Number(b.countryCode === country) - Number(a.countryCode === country))
    .slice(0, 6);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Turns a text input into an accessible combobox with address suggestions. */
export function attachAutocomplete(
  input: HTMLInputElement,
  list: HTMLUListElement,
  opts: { lang: string; country: string },
  onPick: (s: Suggestion) => void,
) {
  let items: Suggestion[] = [];
  let sel = -1;
  let timer: number | undefined;
  let ctrl: AbortController | undefined;

  const close = () => {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    sel = -1;
  };
  const draw = () => {
    list.innerHTML = items
      .map((s, k) => `<li role="option" id="${list.id}-${k}" aria-selected="${k === sel}" data-k="${k}"><span>${esc(s.label)}</span>${s.detail ? `<small>${esc(s.detail)}</small>` : ""}</li>`)
      .join("");
    list.hidden = !items.length;
    input.setAttribute("aria-expanded", String(items.length > 0));
    if (sel >= 0) input.setAttribute("aria-activedescendant", `${list.id}-${sel}`);
  };
  const pick = (k: number) => {
    const s = items[k];
    input.value = s.label;
    input.dataset.lat = String(s.lat);
    input.dataset.lon = String(s.lon);
    close();
    onPick(s);
  };

  input.addEventListener("input", () => {
    delete input.dataset.lat;
    delete input.dataset.lon;
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 3) { items = []; close(); return; }
    timer = window.setTimeout(async () => {
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        items = await searchAddress(q, opts.lang, opts.country, ctrl.signal);
        sel = items.length ? 0 : -1;
        if (document.activeElement === input) draw();
      } catch {
        /* aborted or offline: keep typing working without suggestions */
      }
    }, 250);
  });
  input.addEventListener("keydown", (e) => {
    if (list.hidden || !items.length) return;
    if (e.key === "ArrowDown") { sel = (sel + 1) % items.length; draw(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = (sel - 1 + items.length) % items.length; draw(); e.preventDefault(); }
    else if (e.key === "Enter" && sel >= 0) { e.preventDefault(); pick(sel); }
    else if (e.key === "Escape") close();
  });
  list.addEventListener("mousedown", (e) => {
    const li = (e.target as HTMLElement).closest("li");
    if (li) { e.preventDefault(); pick(Number(li.dataset.k)); }
  });
  input.addEventListener("blur", () => setTimeout(close, 120));
}
