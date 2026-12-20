import snapshot from "@/data/snapshot.json";
import { CACHE_TTL_MS, DATA_GOV_RESOURCE, FETCH_TIMEOUT_MS } from "@/lib/config";
import { normalizeRecords } from "@/lib/prices/normalize";
import type { PriceRow, PriceSource } from "@/lib/types";

export type Prices = { rows: PriceRow[]; source: PriceSource; asOf: string };

const PAGE_SIZE = 1000;
const cache = new Map<string, { expires: number; prices: Prices }>();

/** Today's date in India as YYYY-MM-DD. */
export const todayInIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

/** Raw records for one crop in one state from data.gov.in. Throws on any error. */
export async function fetchRecords(crop: string, state: string, signal?: AbortSignal): Promise<unknown[]> {
  const params = new URLSearchParams({
    "api-key": process.env.DATA_GOV_API_KEY ?? "",
    format: "json",
    limit: String(PAGE_SIZE),
    "filters[state.keyword]": state,
    "filters[commodity]": crop,
  });
  const res = await fetch(`https://api.data.gov.in/resource/${DATA_GOV_RESOURCE}?${params}`, { signal });
  if (!res.ok) throw new Error(`data.gov.in returned ${res.status}`);
  const body = (await res.json()) as { records?: unknown[] };
  if (!Array.isArray(body.records)) throw new Error("data.gov.in returned no records field");
  return body.records;
}

function matching(records: unknown[], crop: string, states: string[]): PriceRow[] {
  return normalizeRecords(records).filter((r) => r.commodity === crop && states.includes(r.state));
}

async function fetchLive(crop: string, states: string[]): Promise<PriceRow[]> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { controller.abort(); reject(new Error("data.gov.in timed out")); }, FETCH_TIMEOUT_MS);
  });
  try {
    const perState = Promise.all(states.map((s) => fetchRecords(crop, s, controller.signal)));
    const rows = matching((await Promise.race([perState, timeout])).flat(), crop, states);
    if (rows.length === 0) throw new Error("data.gov.in has no rows yet");
    return rows;
  } finally {
    clearTimeout(timer);
  }
}

/** Today's prices, or the saved snapshot (labelled as such) when the live feed is down, slow or empty. */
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
