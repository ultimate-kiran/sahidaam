/**
 * Adds coordinates for every mandi that reports a demo crop to data/mandis.json.
 * Existing entries are kept, so points corrected by hand stay. Run with `npm run geocode`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { DEMO_CROPS, DEMO_STATES } from "@/lib/config";
import { haversineKm } from "@/lib/geo/distance";
import { nominatim } from "@/lib/geo/geocode";
import { fetchRecords, matching } from "@/lib/prices/fetchPrices";
import { medianByMandi } from "@/lib/prices/normalize";
import type { LatLon, PriceRow } from "@/lib/types";

const FILE = "data/mandis.json";
const MAX_KM_FROM_DISTRICT = 150;
const mandis: Record<string, LatLon> = JSON.parse(readFileSync(FILE, "utf8"));
const districts = new Map<string, LatLon | null>();

async function lookUp(query: string): Promise<LatLon | null> {
  await new Promise((resolve) => setTimeout(resolve, 1100)); // Nominatim allows 1 request per second
  return nominatim(query);
}

const rows: PriceRow[] = [];
for (const crop of DEMO_CROPS) rows.push(...matching(await fetchRecords(crop), crop, DEMO_STATES));

const wanted = new Map(medianByMandi(rows).map((m) => [m.key, m]));
const missing = [...wanted.values()].filter((m) => !mandis[m.key]);
console.log(`${wanted.size} mandis reporting, ${missing.length} to look up`);

const unresolved: string[] = [];
const districtOnly: string[] = [];
for (const { key, state, district, market } of missing) {
  const area = `${district}, ${state}`;
  if (!districts.has(area)) districts.set(area, await lookUp(`${area}, India`));
  const centre = districts.get(area) ?? null;
  // "V. Kota Sub-yard of AMC Palamaneru" → "V. Kota", "Vellore RM" → "Vellore"
  const town = market.replace(/\(.*?\)/g, "").replace(/\bSub-yard of\b.*/i, "").replace(/\b(APMC|RM)\b/g, "").trim();
  const found = (await lookUp(`${town}, ${area}, India`)) ?? (await lookUp(`${town}, ${state}, India`));
  const plausible = found && (!centre || haversineKm(found, centre) <= MAX_KM_FROM_DISTRICT);
  const point = plausible ? found : centre;
  if (!point) { unresolved.push(key); continue; }
  if (!plausible) districtOnly.push(key);
  mandis[key] = { lat: Number(point.lat.toFixed(4)), lon: Number(point.lon.toFixed(4)) };
}

writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(mandis).sort()), null, 2)}\n`);
console.log(`Saved ${Object.keys(mandis).length} mandis.`);
console.log(`District centre used, check by hand (${districtOnly.length}):`, districtOnly);
console.log(`Not found (${unresolved.length}):`, unresolved);
