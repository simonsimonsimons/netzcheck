import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// SITE_URL is set at deploy time. The placeholder keeps local builds working.
export default defineConfig({
  site: process.env.SITE_URL ?? "https://funkloch-check.de",
  trailingSlash: "always",
  // Legal pages and the widget iframe are noindex, so they stay out of the sitemap too.
  integrations: [sitemap({ filter: (page) => !/\/(impressum|datenschutz|imprint|privacy)\/$/.test(page) && !/\/embed\/$/.test(page) })],
});
