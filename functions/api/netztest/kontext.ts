// GET /api/netztest/kontext
// Tells the speed test page which network the visitor is on, so it can suggest
// the carrier. Reads Cloudflare's request data; nothing is stored.
import { ASN_CARRIER } from "../../../src/lib/netztest";
import { json, type Handler } from "../../_types";

export const onRequestGet: Handler = ({ request }) => {
  const cf = request.cf ?? {};
  const asn = typeof cf.asn === "number" ? cf.asn : null;
  const guess = asn !== null ? ASN_CARRIER[asn] : undefined;
  return json({
    asn,
    org: cf.asOrganization ?? null,
    country: guess?.country ?? cf.country ?? null,
    carrier: guess?.carrier ?? null,
  });
};
