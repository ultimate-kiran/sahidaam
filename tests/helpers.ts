import type { MandiPrice } from "@/lib/types";

export const mk = (market: string, distanceKm: number, medianModal: number, arrivalDate = "2026-12-17") => ({
  price: {
    key: `S|D|${market}`, state: "S", district: "D", market, commodity: "Tomato", arrivalDate,
    medianModal, min: medianModal - 100, max: medianModal + 100,
  } satisfies MandiPrice,
  distanceKm,
});

export const A = mk("A", 8, 1700);
export const B = mk("B", 42, 1850);
export const C = mk("C", 55, 1800);

export const base = {
  items: [A, B, C], quantityQuintals: 20, ratePerKm: 25, referenceDate: "2026-12-17",
  source: "live" as const, asOf: "2026-12-17",
};
