import mandis from "@/data/mandis.json";
import places from "@/data/places.json";
import snapshot from "@/data/snapshot.json";
import { buildAdvice, withDistances } from "@/lib/advice/buildAdvice";
import { DEMO_STATES } from "@/lib/config";
import { haversineKm } from "@/lib/geo/distance";
import { matching } from "@/lib/prices/fetchPrices";
import { medianByMandi, normalizeRecords } from "@/lib/prices/normalize";
import type { LatLon } from "@/lib/types";
import records from "./fixtures/records.json"; // real data.gov.in rows, 17 to 19 Dec 2026

const points = mandis as Record<string, LatLon>;

test("real rows: from Punganur, Bangarpet pays more even after 80 km of transport", () => {
  const advice = buildAdvice({
    items: withDistances(medianByMandi(matching(records, "Tomato", DEMO_STATES)), points, places.punganur),
    quantityQuintals: 20, ratePerKm: 25, referenceDate: "2026-12-20", source: "live", asOf: "2026-12-20",
  });
  expect(advice.nearest).toMatchObject({ market: "Punganur APMC", medianModal: 1340, gross: 26800, net: 26800 });
  expect(advice.recommended).toMatchObject({ market: "Bangarpet APMC", medianModal: 1800, gross: 36000, arrivalDate: "2026-12-19" });
  expect(advice.recommended!.distanceKm).toBeCloseTo(80, 0);
  expect(advice.recommended!.gainVsNearest).toBeCloseTo(7200, -1);
});

test("every mandi in the saved prices has a point on the map", () => {
  const keys = medianByMandi(normalizeRecords(snapshot.records)).map((m) => m.key);
  expect(keys.length).toBeGreaterThan(0);
  expect(keys.filter((k) => !points[k])).toEqual([]);
});

test.each([
  ["Andhra Pradesh|Annamayya|Madanapalli APMC", places.madanapalle],
  ["Andhra Pradesh|Annamayya|Punganur APMC", places.punganur],
  ["Andhra Pradesh|Chittor|Palamaner APMC", places.palamaner],
  ["Karnataka|Kolar|Kolar APMC", places.kolar],
  ["Karnataka|Chikkaballapur|Chintamani APMC", places.chintamani],
])("%s sits in its own town", (key, town) => {
  expect(haversineKm(points[key], town)).toBeLessThan(5);
});
