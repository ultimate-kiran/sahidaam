import places from "@/data/places.json";
import { FETCH_TIMEOUT_MS, REGION_VIEWBOX } from "@/lib/config";
import type { LatLon, Place } from "@/lib/types";

const known = places as Record<string, LatLon>;
const cache = new Map<string, Place | null>();

type Hit = { lat: string; lon: string; class: string; display_name?: string };

/**
 * One OpenStreetMap lookup. A settlement beats an administrative boundary, whose centre can be far
 * from the town; roads, shops and the like don't count.
 * Returns null when there is no match; throws on a network or HTTP error.
 */
export async function nominatim(query: string): Promise<Place | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=10&countrycodes=in&viewbox=${REGION_VIEWBOX}&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "SahiDaam-hackathon-prototype" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  const hits = (await res.json()) as Hit[];
  const hit = hits.find((h) => h.class === "place") ?? hits.find((h) => h.class === "boundary");
  if (!hit) return null;
  const label = hit.display_name?.split(", ").slice(0, 3).join(", "); // village, mandal, district
  return { lat: Number(hit.lat), lon: Number(hit.lon), label };
}

/** Finds a village or town in India. Returns null when it can't be found. */
export async function geocodePlace(place: string): Promise<Place | null> {
  const key = place.trim().toLowerCase();
  if (!key) return null;
  if (known[key]) return known[key];
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  try {
    const found = await nominatim(place.trim());
    cache.set(key, found);
    return found;
  } catch {
    return null;
  }
}
