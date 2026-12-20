import snapshot from "@/data/snapshot.json";
import { CACHE_TTL_MS, FETCH_TIMEOUT_MS, HISTORY_RESOURCE, MAX_AGE_DAYS, TODAY_RESOURCE } from "@/lib/config";
import { daysBefore, todayInIndia } from "@/lib/dates";
import { normalizeRecords } from "@/lib/prices/normalize";
import type { PriceRow, PriceSource } from "@/lib/types";

export type Prices = { rows: PriceRow[]; source: PriceSource; asOf: string };

const PAGE_SIZE = 1000;
const cache = new Map<string, { expires: number; prices: Prices }>();

async function fetchAll(resource: string, filters: Record<string, string>, signal?: AbortSignal): Promise<unknown[]> {
  const records: unknown[] = [];
  for (;;) {
    const params = new URLSearchParams({
      "api-key": process.env.DATA_GOV_API_KEY ?? "", format: "json",
      limit: String(PAGE_SIZE), offset: String(records.length), ...filters,
    });
    const res = await fetch(`https://api.data.gov.in/resource/${resource}?${params}`, { signal });
    if (!res.ok) throw new Error(`data.gov.in returned ${res.status}`);
    const body = (await res.json()) as { records?: unknown[]; total?: number };
    if (!Array.isArray(body.records)) throw new Error("data.gov.in returned no records field");
    records.push(...body.records);
    if (body.records.length === 0 || records.length >= Number(body.total ?? 0)) return records;
  }
}

/**
 * Raw records for one crop across India: today's, plus each earlier day still fresh enough to use,
 * because today's feed starts empty and many mandis don't report every day. Throws on any error.
 */
export async function fetchRecords(crop: string, signal?: AbortSignal): Promise<unknown[]> {
  const pastDays = Array.from({ length: MAX_AGE_DAYS }, (_, i) =>
    daysBefore(todayInIndia(), i + 1).split("-").reverse().join("/"));
  const pages = await Promise.all([
    fetchAll(TODAY_RESOURCE, { "filters[commodity]": crop }, signal),
    ...pastDays.map((day) => fetchAll(HISTORY_RESOURCE, { "filters[Commodity]": crop, "filters[Arrival_Date]": day }, signal)),
  ]);
  return pages.flat();
}

export function matching(records: unknown[], crop: string, states: string[]): PriceRow[] {
  return normalizeRecords(records).filter((r) => r.commodity === crop && states.includes(r.state));
}

async function fetchLive(crop: string, states: string[]): Promise<PriceRow[]> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { controller.abort(); reject(new Error("data.gov.in timed out")); }, FETCH_TIMEOUT_MS);
  });
  try {
    const rows = matching(await Promise.race([fetchRecords(crop, controller.signal), timeout]), crop, states);
    if (rows.length === 0) throw new Error("data.gov.in has no rows yet");
    return rows;
  } finally {
    clearTimeout(timer);
  }
}

/** The latest prices, or the saved snapshot (labelled as such) when the live feed is down, slow or empty. */
export async function getPrices(crop: string, states: string[]): Promise<Prices> {
  const id = `${crop}|${[...states].sort().join(",")}`;
  const hit = cache.get(id);
  if (hit && hit.expires > Date.now()) return hit.prices;

  if (process.env.DATA_GOV_API_KEY) {
    try {
      const prices: Prices = { rows: await fetchLive(crop, states), source: "live", asOf: todayInIndia() };
      cache.set(id, { expires: Date.now() + CACHE_TTL_MS, prices });
      return prices;
    } catch (error) {
      // Never log the request URL: it contains the API key.
      console.warn("Using saved prices:", error instanceof Error ? error.message : "unknown error");
    }
  }
  return { rows: matching(snapshot.records, crop, states), source: "snapshot", asOf: snapshot.asOf };
}
