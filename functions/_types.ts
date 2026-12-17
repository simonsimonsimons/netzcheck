// Minimal types for Cloudflare Pages Functions, so the repo needs no
// @cloudflare/workers-types (whose globals clash with the DOM types Astro uses).

export interface D1Result<T> { results: T[] }
export interface D1Prepared {
  bind(...values: unknown[]): D1Prepared;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<unknown>;
}
export interface D1Database {
  prepare(sql: string): D1Prepared;
  batch(statements: D1Prepared[]): Promise<unknown[]>;
}

export interface Env {
  /** D1 database with the measurements table (migrations/0001_netztest.sql) */
  DB?: D1Database;
  /** secret for the daily rate-limit key */
  RL_SALT?: string;
}

/** Fields Cloudflare adds to each request (request.cf). */
export interface CfProps { asn?: number; asOrganization?: string; country?: string }

export interface Ctx { request: Request & { cf?: CfProps }; env: Env }
export type Handler = (ctx: Ctx) => Promise<Response> | Response;

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
