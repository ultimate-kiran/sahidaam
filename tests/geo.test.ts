import { haversineKm, roadKm } from "@/lib/geo/distance";
import { geocodePlace } from "@/lib/geo/geocode";

const bengaluru = { lat: 12.9716, lon: 77.5946 };
const kolar = { lat: 13.1367, lon: 78.1292 };

afterEach(() => vi.restoreAllMocks());

test("haversine Bengaluru to Kolar is about 60.8 km", () => {
  expect(Math.abs(haversineKm(bengaluru, kolar) - 60.8)).toBeLessThan(1);
});

test("road distance is 1.3 times the straight line", () => {
  expect(roadKm(bengaluru, kolar)).toBeCloseTo(haversineKm(bengaluru, kolar) * 1.3, 6);
});

test("known places resolve without a network call", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  expect(await geocodePlace("  MADANAPALLE ")).toEqual({ lat: expect.any(Number), lon: expect.any(Number) });
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("unknown place returns null", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("[]"));
  expect(await geocodePlace("zzqx")).toBeNull();
});

test("looks up other places once, then uses the cache", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response('[{"lat":"13.2","lon":"78.7","class":"place"}]'));
  expect(await geocodePlace("Testpuram")).toEqual({ lat: 13.2, lon: 78.7 });
  expect(await geocodePlace("testpuram")).toEqual({ lat: 13.2, lon: 78.7 });
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});

test("a network error returns null and is not cached", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("down"));
  expect(await geocodePlace("Flakypuram")).toBeNull();
  fetchSpy.mockResolvedValueOnce(new Response('[{"lat":"13","lon":"78","class":"boundary"}]'));
  expect(await geocodePlace("Flakypuram")).toEqual({ lat: 13, lon: 78 });
});

test("prefers a real town over a district boundary or a highway", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify([
    { lat: "13.09", lon: "77.38", class: "highway", type: "trunk" },
    { lat: "13.58", lon: "77.77", class: "boundary", type: "administrative" },
    { lat: "13.43", lon: "77.73", class: "place", type: "town" },
  ])));
  expect(await geocodePlace("Preferpura")).toEqual({ lat: 13.43, lon: 77.73 });
});

test("a highway alone is not a place", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response('[{"lat":"13.09","lon":"77.38","class":"highway","type":"trunk"}]'));
  expect(await geocodePlace("Roadpura")).toBeNull();
});

test("says which place it matched, since many villages share a name", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify([
    { lat: "15.90", lon: "77.62", class: "place", display_name: "Samepura, Nandavaram Mandal, Kurnool District, Andhra Pradesh, 518343, India" },
  ])));
  expect(await geocodePlace("samepura")).toEqual({ lat: 15.9, lon: 77.62, label: "Samepura, Nandavaram Mandal, Kurnool District" });
});

test("Rayachoti means the town in Annamayya, not the hamlet the map lists under that spelling", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  expect(await geocodePlace("Rayachoti")).toEqual({ lat: 14.0555, lon: 78.751 });
  expect(fetchSpy).not.toHaveBeenCalled();
});
