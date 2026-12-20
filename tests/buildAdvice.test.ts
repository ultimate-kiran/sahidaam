import { buildAdvice, withDistances } from "@/lib/advice/buildAdvice";
import { toQuintals } from "@/lib/units";
import { A, B, base, mk } from "./helpers";

test("ranks by net and recommends the best when gain ≥ 300", () => {
  const a = buildAdvice(base);
  expect(a.quotes.map((q) => [q.market, q.net])).toEqual([["B", 35950], ["C", 34625], ["A", 33800]]);
  expect(a.recommended?.market).toBe("B");
  expect(a.recommended?.gainVsNearest).toBe(2150);
  expect(a.nearest?.market).toBe("A");
});

test("gain below 300 recommends the nearest", () => {
  const items = [A, { ...B, price: { ...B.price, medianModal: 1750 } }];
  expect(buildAdvice({ ...base, items }).recommended?.market).toBe("A");
});

test("excludes over 100 km and reports older than 3 days", () => {
  const items = [A, mk("D", 120, 3000), mk("E", 10, 3000, "2026-12-13"), mk("F", 10, 1600, "2026-12-14")];
  expect(buildAdvice({ ...base, items }).quotes.map((q) => q.market).sort()).toEqual(["A", "F"]);
});

test("the freshness window works across a month boundary", () => {
  const items = [mk("New", 5, 1000, "2026-12-29"), mk("Old", 6, 1000, "2026-12-28")];
  expect(buildAdvice({ ...base, referenceDate: "2027-01-01", items }).quotes.map((q) => q.market)).toEqual(["New"]);
});

test("nothing in range gives no_data", () => {
  expect(buildAdvice({ ...base, items: [mk("D", 120, 3000)] }))
    .toMatchObject({ status: "no_data", recommended: null, nearest: null, quotes: [] });
});

test("keeps at most 10 quotes", () => {
  const items = Array.from({ length: 14 }, (_, i) => mk(`M${i}`, 10 + i, 1500 + i));
  expect(buildAdvice({ ...base, items }).quotes).toHaveLength(10);
});

test("withDistances drops mandis without coordinates", () => {
  const out = withDistances([A.price, B.price], { [A.price.key]: { lat: 13, lon: 78 } }, { lat: 13, lon: 78 });
  expect(out).toEqual([{ price: A.price, distanceKm: 0 }]);
});

test("toQuintals", () => {
  expect(toQuintals(2, "tonne")).toBe(20);
  expect(toQuintals(500, "kg")).toBe(5);
  expect(toQuintals(7, "quintal")).toBe(7);
});
