// Family pricing: what it costs to put several people on one network.
// Uses real family offers where we have them (Germany, data/tariffs/family-de.ts)
// and otherwise compares single contracts, one per person.
import { planLabel, type Plan } from "../data/markets";
import { FAMILY_DE, type FamilyOffer } from "../data/tariffs/family-de";

export const FAMILY_OFFERS: Record<string, FamilyOffer[]> = { DE: FAMILY_DE };

export interface Member { kid?: boolean }

export interface FamilyQuote {
  carrier: string;
  brand: string;
  /** e.g. "MagentaMobil M + 3 PlusKarten" */
  label: string;
  /** monthly total for everyone, in local currency */
  total: number;
  /** data per person, 0 = unlimited */
  gb: number;
  main: Plan;
  offer?: FamilyOffer;
  /** true when this is just one single contract per person */
  singles: boolean;
}

const fits = (gb: number, minGb: number) => gb === 0 || gb >= minGb;

/** Cheapest way to give `members` people at least `minGb` each with one family offer. */
export function quoteOffer(offer: FamilyOffer, plans: Plan[], members: Member[], minGb: number): FamilyQuote | undefined {
  const extra = members.length - 1;
  if (extra > offer.maxCards) return undefined;
  const kids = members.slice(1).filter((m) => m.kid).length;
  const adults = extra - (offer.kids ? kids : 0);
  const kidCards = offer.kids ? kids : 0;
  const mains = plans
    .filter((p) => p.brand === offer.brand && offer.mains.includes(p.name))
    .sort((a, b) => a.price - b.price);
  let best: FamilyQuote | undefined;
  for (const main of mains) {
    const unlimited = extra > 0 && adults > 0 && offer.unlimitedFrom?.includes(main.name);
    const gb = unlimited ? 0 : main.gb;
    let total = main.price;
    let cardText = "";
    if (offer.cards.kind === "same") {
      if (!fits(gb, minGb)) continue;
      total += adults > 0 ? offer.cards.first + (adults - 1) * offer.cards.further : 0;
      cardText = offer.cardName;
    } else {
      if (!fits(main.gb, minGb)) continue;
      const card = offer.cards.options.filter((o) => fits(o.gb, minGb)).sort((a, b) => a.price - b.price)[0];
      if (!card && adults > 0) continue;
      total += adults * (card?.price ?? 0);
      cardText = card ? `${offer.cardName} (${card.name})` : offer.cardName;
    }
    total += kidCards * (offer.kids?.price ?? 0);
    total = Math.round(total * 100) / 100;
    const cards = adults + kidCards;
    const label = cards ? `${planLabel(main)} + ${cards} ${cardText}` : planLabel(main);
    const q: FamilyQuote = { carrier: offer.carrier, brand: offer.brand, label, total, gb, main, offer, singles: false };
    if (!best || q.total < best.total) best = q;
  }
  return best;
}

/** One single contract per person, cheapest that has enough data. */
export function quoteSingles(carrier: string, plans: Plan[], members: Member[], minGb: number): FamilyQuote | undefined {
  const p = plans.filter((x) => x.carrier === carrier && fits(x.gb, minGb)).sort((a, b) => a.price - b.price)[0];
  if (!p) return undefined;
  return {
    carrier, brand: p.brand, label: `${members.length} × ${planLabel(p)}`,
    total: Math.round(p.price * members.length * 100) / 100, gb: p.gb, main: p, singles: true,
  };
}

/** All quotes for one network, cheapest first. */
export function quotesFor(country: string, carrier: string, plans: Plan[], members: Member[], minGb: number): FamilyQuote[] {
  const offers = (FAMILY_OFFERS[country] ?? []).filter((o) => o.carrier === carrier);
  const quotes = offers.map((o) => quoteOffer(o, plans, members, minGb)).filter((q): q is FamilyQuote => !!q);
  const singles = quoteSingles(carrier, plans, members, minGb);
  if (singles) quotes.push(singles);
  return quotes.sort((a, b) => a.total - b.total);
}
