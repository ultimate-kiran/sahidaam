import { MAX_AGE_DAYS, MIN_GAIN_RS, RADIUS_KM } from "@/lib/config";
import { roadKm } from "@/lib/geo/distance";
import type { Advice, LatLon, MandiPrice, PriceSource, Quote } from "@/lib/types";

type Item = { price: MandiPrice; distanceKm: number };

const MAX_QUOTES = 10;

export function withDistances(prices: MandiPrice[], mandis: Record<string, LatLon>, farmer: LatLon): Item[] {
  return prices.flatMap((price) =>
    mandis[price.key] ? [{ price, distanceKm: roadKm(farmer, mandis[price.key]) }] : [],
  );
}

function daysBefore(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** Ranks mandis by what the farmer takes home: price × quantity − transport. */
export function buildAdvice(input: {
  items: Item[]; quantityQuintals: number; ratePerKm: number;
  referenceDate: string; source: PriceSource; asOf: string;
}): Advice {
  const { quantityQuintals, ratePerKm, source, asOf } = input;
  const oldest = daysBefore(input.referenceDate, MAX_AGE_DAYS);

  const costed = input.items
    .filter((i) => i.distanceKm <= RADIUS_KM && i.price.arrivalDate >= oldest)
    .map(({ price, distanceKm }) => {
      const gross = Math.round(price.medianModal * quantityQuintals);
      const transport = Math.round(distanceKm * ratePerKm);
      return { ...price, distanceKm, gross, transport, net: gross - transport };
    });

  const common = { quantityQuintals, ratePerKm, source, asOf };
  if (costed.length === 0) return { status: "no_data", recommended: null, nearest: null, quotes: [], ...common };

  const closest = costed.reduce((a, b) => (b.distanceKm < a.distanceKm ? b : a));
  const ranked: Quote[] = costed
    .map((q) => ({ ...q, gainVsNearest: q.net - closest.net }))
    .sort((a, b) => b.net - a.net);
  const nearest: Quote = { ...closest, gainVsNearest: 0 };
  const recommended = ranked[0].gainVsNearest >= MIN_GAIN_RS ? ranked[0] : nearest;

  return { status: "ok", recommended, nearest, quotes: ranked.slice(0, MAX_QUOTES), ...common };
}
