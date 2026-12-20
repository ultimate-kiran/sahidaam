import { ROAD_FACTOR } from "@/lib/config";
import type { LatLon } from "@/lib/types";

const EARTH_RADIUS_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

export function haversineKm(a: LatLon, b: LatLon): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** Approximate road distance: straight line × ROAD_FACTOR. */
export const roadKm = (a: LatLon, b: LatLon) => haversineKm(a, b) * ROAD_FACTOR;
