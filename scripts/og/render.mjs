// Renders the static link-preview images in public/og/ (1200 × 630 PNG).
// WhatsApp and most social apps ignore SVG, so these are PNGs in the repo.
// Run after changing texts or design:  node scripts/og/render.mjs
// Needs Playwright with Chromium (not a project dependency): npx playwright install chromium
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

const root = resolve(fileURLToPath(import.meta.url), "../../..");
const font = (p) => `file://${root}/node_modules/@fontsource-variable/${p}`;

const IMAGES = {
  "netzcheck-de": { kicker: "funkloch-check.de", title: "Das Netz, das an allen deinen Orten funkt", sub: "Zuhause, Arbeit, Büro: Telekom, Vodafone, O2 und Discounter im Vergleich" },
  "netzcheck-en": { kicker: "funkloch-check.de", title: "The network that works at all your places", sub: "Home, work, office: every network and budget brand compared" },
  "share-de": { kicker: "Geteiltes Ergebnis", title: "Welches Netz funkt bei uns?", sub: "Ergebnis ansehen und eigene Adressen prüfen" },
  "share-en": { kicker: "Shared result", title: "Which network works for us?", sub: "See the result and check your own addresses" },
};

const html = ({ kicker, title, sub }) => `<!doctype html><html><head><style>
@font-face { font-family: Archivo; src: url(${font("archivo/files/archivo-latin-wdth-normal.woff2")}); font-weight: 100 900; font-stretch: 62% 125%; }
@font-face { font-family: Atkinson; src: url(${font("atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2")}); font-weight: 200 800; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; background: #1f3bd6; color: #fff; font-family: Atkinson; padding: 72px 80px; display: grid; grid-template-columns: 1fr 280px; gap: 48px; align-items: center; }
.logo { display: flex; align-items: center; gap: 14px; font: 800 36px Archivo; font-stretch: 125%; margin-bottom: 48px; }
.sig, .big { display: inline-flex; align-items: flex-end; gap: 5px; height: 36px; }
.sig b, .big b { width: 9px; background: #fff; border-radius: 2px; }
.sig b:nth-child(1) { height: 25%; } .sig b:nth-child(2) { height: 50%; } .sig b:nth-child(3) { height: 75%; } .sig b:nth-child(4) { height: 100%; background: #ffcc1f; }
.kicker { font-size: 26px; color: #dfe4ff; margin-bottom: 14px; }
h1 { font: 800 64px/1.04 Archivo; font-stretch: 112%; letter-spacing: -0.01em; }
p { font-size: 28px; color: #dfe4ff; margin-top: 24px; line-height: 1.35; }
.big { height: 300px; gap: 22px; }
.big b { width: 52px; border-radius: 6px; }
.big b:nth-child(1) { height: 25%; } .big b:nth-child(2) { height: 50%; } .big b:nth-child(3) { height: 75%; } .big b:nth-child(4) { height: 100%; background: #ffcc1f; }
</style></head><body>
<div><div class="logo"><span class="sig"><b></b><b></b><b></b><b></b></span>Netzcheck</div>
<div class="kicker">${kicker}</div><h1>${title}</h1><p>${sub}</p></div>
<div class="big"><b></b><b></b><b></b><b></b></div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, t] of Object.entries(IMAGES)) {
  // A file page may load the local font files; about:blank may not.
  const tmp = `${tmpdir()}/netzcheck-og-${name}.html`;
  writeFileSync(tmp, html(t));
  await page.goto(`file://${tmp}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${root}/public/og/${name}.png` });
  console.log(`public/og/${name}.png`);
}
await browser.close();
