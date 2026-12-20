/**
 * Shows what data.gov.in reports right now: rows per crop, state and mandi, and the latest date.
 * Run with `npm run probe`. Needs DATA_GOV_API_KEY in .env.local.
 */
import { DEMO_CROPS, DEMO_STATES } from "@/lib/config";
import { fetchRecords } from "@/lib/prices/fetchPrices";
import { medianByMandi, normalizeRecords } from "@/lib/prices/normalize";

let sample: unknown;
for (const crop of DEMO_CROPS) {
  for (const state of DEMO_STATES) {
    const raw = await fetchRecords(crop, state);
    sample ??= raw[0];
    const rows = normalizeRecords(raw);
    const latest = rows.map((r) => r.arrivalDate).sort().at(-1) ?? "none";
    console.log(`${crop} | ${state}: ${raw.length} raw, ${rows.length} usable, ${medianByMandi(rows).length} mandis, latest ${latest}`);
  }
}
console.log("Sample raw record:", sample);
