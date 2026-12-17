import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// SITE_URL is set at deploy time. The placeholder keeps local builds working.
export default defineConfig({
  site: process.env.SITE_URL ?? "https://netzcheck.example",
  trailingSlash: "always",
  integrations: [sitemap()],
});
