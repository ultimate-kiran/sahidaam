/** Saves today's live prices to data/snapshot.json, the fallback for when the feed is down. Run with `npm run snapshot`. */
import { writeFileSync } from "node:fs";
import { DEMO_CROPS, DEMO_STATES } from "@/lib/config";
import { fetchRecords, todayInIndia } from "@/lib/prices/fetchPrices";

const records: unknown[] = [];
for (const crop of DEMO_CROPS) for (const state of DEMO_STATES) records.push(...(await fetchRecords(crop, state)));
if (records.length === 0) throw new Error("The feed returned no rows, so the old snapshot was kept.");

const asOf = todayInIndia();
writeFileSync("data/snapshot.json", `${JSON.stringify({ asOf, records }, null, 1)}\n`);
console.log(`Saved ${records.length} records as of ${asOf}.`);
