/**
 * Shows what data.gov.in reports for the last few days: usable rows and mandis per crop and state.
 * Run with `npm run probe`. Needs DATA_GOV_API_KEY in .env.local.
 */
import { DEMO_CROPS, DEMO_STATES } from "@/lib/config";
import { fetchRecords, matching } from "@/lib/prices/fetchPrices";
import { medianByMandi } from "@/lib/prices/normalize";

for (const crop of DEMO_CROPS) {
  const raw = await fetchRecords(crop);
  for (const state of DEMO_STATES) {
    const rows = matching(raw, crop, [state]);
    const latest = rows.map((r) => r.arrivalDate).sort().at(-1) ?? "none";
    console.log(`${crop} | ${state}: ${rows.length} usable rows, ${medianByMandi(rows).length} mandis, latest ${latest}`);
  }
}
