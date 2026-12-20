import type { MandiPrice, PriceRow } from "@/lib/types";

const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");

function price(v: unknown): number | null {
  const n = Number(text(v).replace(/,/g, "") || NaN);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function isoDate(v: unknown): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text(v));
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** Tamil Nadu's farmers' markets: small stalls selling to shoppers at retail prices, so no use for a bulk load. */
const RETAIL_MARKET = /uzhavar\s+sandhai/i;

/** Turns raw data.gov.in records into clean rows. Rows without a usable price, date or market, and retail markets, are dropped. */
export function normalizeRecords(raw: unknown[]): PriceRow[] {
  return raw.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    // Today's feed says "modal_price", the history feed says "Modal_Price".
    const r: Record<string, unknown> = Object.fromEntries(Object.entries(item).map(([k, v]) => [k.toLowerCase(), v]));
    const modalPrice = price(r.modal_price);
    const arrivalDate = isoDate(r.arrival_date);
    const market = text(r.market);
    if (modalPrice === null || arrivalDate === null || !market || RETAIL_MARKET.test(market)) return [];
    return [{
      state: text(r.state), district: text(r.district), market,
      commodity: text(r.commodity), variety: text(r.variety), arrivalDate, modalPrice,
      minPrice: price(r.min_price) ?? modalPrice, maxPrice: price(r.max_price) ?? modalPrice,
    }];
  });
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** One price per mandi and crop: the median modal price on that mandi's latest reporting date. */
export function medianByMandi(rows: PriceRow[]): MandiPrice[] {
  const groups = new Map<string, PriceRow[]>();
  for (const row of rows) {
    const id = `${row.state}|${row.district}|${row.market}|${row.commodity}`;
    groups.set(id, [...(groups.get(id) ?? []), row]);
  }
  return [...groups.values()].map((group) => {
    const arrivalDate = group.map((r) => r.arrivalDate).sort().at(-1)!;
    const latest = group.filter((r) => r.arrivalDate === arrivalDate);
    const { state, district, market, commodity } = latest[0];
    return {
      key: `${state}|${district}|${market}`, state, district, market, commodity, arrivalDate,
      medianModal: median(latest.map((r) => r.modalPrice)),
      min: Math.min(...latest.map((r) => r.minPrice)),
      max: Math.max(...latest.map((r) => r.maxPrice)),
    };
  });
}
