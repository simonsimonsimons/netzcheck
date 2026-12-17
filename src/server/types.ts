// Minimal types for the Cloudflare Pages Functions runtime, so the project needs no extra type package.

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  meta: { changes?: number; last_row_id?: number };
}
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}
export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

/** Bindings and secrets of the Pages project (Settings > Variables and Secrets / Bindings). */
export interface Env {
  /** D1 database "funkloch-check", schema in migrations/notify/ */
  NOTIFY_DB: D1Database;
  /** Web Push (VAPID) key pair, base64url. Public: 65-byte uncompressed point, private: 32-byte scalar. */
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  /** Contact for push services, e.g. "mailto:kontakt@funkloch-check.de" */
  VAPID_SUBJECT?: string;
  /** Salt for pseudonymous IP hashes (rate limits only) */
  IP_SALT?: string;
  /** Bearer token for POST /api/cron */
  CRON_SECRET?: string;
  /** Cloudflare Email Service (REST). Email is offered only when all three are set. */
  EMAIL_ACCOUNT_ID?: string;
  EMAIL_API_TOKEN?: string;
  /** e.g. "Netzcheck <hinweis@funkloch-check.de>" */
  MAIL_FROM?: string;
}

export interface Ctx {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
  waitUntil(p: Promise<unknown>): void;
  next(input?: Request | string): Promise<Response>;
}
export type Handler = (ctx: Ctx) => Response | Promise<Response>;

// HTMLRewriter is a global of the Workers runtime.
interface RewriterElement {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  setInnerContent(content: string, options?: { html: boolean }): void;
}
declare global {
  class HTMLRewriter {
    on(selector: string, handlers: { element?(el: RewriterElement): void }): HTMLRewriter;
    transform(response: Response): Response;
  }
}
