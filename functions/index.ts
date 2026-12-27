// The bare domain sends visitors to their language and country. This runs on the server because a
// redirect in the browser made Google, which renders pages in US English, land on the English version.
import { pickLocale } from "../src/server/entry-redirect";
import type { Handler } from "../src/server/types";

export const onRequest: Handler = (ctx) => {
  const url = new URL(ctx.request.url);
  return new Response(null, {
    status: 302,
    headers: {
      Location: `/${pickLocale(ctx.request.headers.get("accept-language"))}/${url.search}`,
      Vary: "Accept-Language",
      "Cache-Control": "private, no-store",
    },
  });
};
