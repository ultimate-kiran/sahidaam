import type { PriceRow } from "@/lib/types";

const farmer = { lat: 13, lon: 78 };
/** A point this many road km north of the farmer (road = straight line × 1.3). */
const { north } = vi.hoisted(() => ({ north: (roadKm: number) => ({ lat: 13 + roadKm / 1.3 / 111.195, lon: 78 }) }));

vi.mock("@/data/mandis.json", () => ({ default: { "S|D|A": north(8), "S|D|B": north(42), "S|D|C": north(55) } }));
vi.mock("@/lib/prices/fetchPrices", () => ({ getPrices: vi.fn() }));
vi.mock("@/lib/geo/geocode", () => ({ geocodePlace: vi.fn() }));
vi.mock("@/lib/ai/parseQuery", () => ({ parseQuery: vi.fn() }));

import { POST } from "@/app/api/advice/route";
import { parseQuery } from "@/lib/ai/parseQuery";
import { formatRupees } from "@/lib/format";
import { geocodePlace } from "@/lib/geo/geocode";
import { getPrices } from "@/lib/prices/fetchPrices";

const row = (market: string, modalPrice: number): PriceRow => ({
  state: "S", district: "D", market, commodity: "Tomato", variety: "Local",
  arrivalDate: "2026-12-17", minPrice: modalPrice, maxPrice: modalPrice, modalPrice,
});
const post = (body: unknown) =>
  POST(new Request("http://localhost/api/advice", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
const valid = { crop: "Tomato", quantity: 20, unit: "quintal", place: "Madanapalle" };

beforeEach(() => {
  vi.mocked(getPrices).mockResolvedValue({ rows: [row("A", 1700), row("B", 1850), row("C", 1800)], source: "live", asOf: "2026-12-17" });
  vi.mocked(geocodePlace).mockResolvedValue(farmer);
});

test("a valid query returns ranked advice and a sentence with the gain", async () => {
  const res = await post(valid);
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.advice).toMatchObject({ status: "ok", recommended: { market: "B" }, nearest: { market: "A" } });
  expect(body.sentence).toContain("₹2,150");
  expect(body.query).toEqual({ crop: "Tomato", quantityQuintals: 20, place: "Madanapalle" });
});

test("a higher transport rate changes the advice", async () => {
  const body = await (await post({ ...valid, ratePerKm: 100 })).json();
  expect(body.advice.recommended.market).toBe("A");
  expect(body.sentence).toBe("Sell at your nearest mandi, A. Other mandis don't pay enough extra to cover transport.");
});

test("an unknown place returns 422 with a helpful message", async () => {
  vi.mocked(geocodePlace).mockResolvedValue(null);
  const res = await post({ ...valid, place: "Zzqx" });
  expect(res.status).toBe(422);
  expect(await res.json()).toEqual({ error: "place_not_found", message: 'Couldn\'t find "Zzqx". Try a nearby town.' });
});

test("a crop we don't cover returns 422", async () => {
  const res = await post({ ...valid, crop: "Mango" });
  expect(res.status).toBe(422);
  expect((await res.json()).error).toBe("unknown_crop");
});

test.each([0, -5])("quantity %s returns 422", async (quantity) => {
  const res = await post({ ...valid, quantity });
  expect(res.status).toBe(422);
  expect((await res.json()).error).toBe("bad_quantity");
});

test("a body that isn't JSON returns 422, not a crash", async () => {
  const res = await post("not json");
  expect(res.status).toBe(422);
  expect((await res.json()).error).toBe("parse_failed");
});

test("no prices in range returns 200 with no_data", async () => {
  vi.mocked(getPrices).mockResolvedValue({ rows: [], source: "live", asOf: "2026-12-17" });
  const res = await post(valid);
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.advice.status).toBe("no_data");
  expect(body.sentence).toBe("No recent tomato prices near you. Try another crop or a nearby town.");
});

test("formatRupees uses Indian grouping", () => {
  expect(formatRupees(215000)).toBe("₹2,15,000");
});

test("free text is parsed, then answered like a form", async () => {
  vi.mocked(parseQuery).mockResolvedValue({ crop: "Tomato", quantityQuintals: 20, place: "Madanapalle" });
  const res = await post({ text: "20 quintals tomato near Madanapalle" });
  expect(res.status).toBe(200);
  expect((await res.json()).advice.recommended.market).toBe("B");
});

test("free text we can't understand returns 422 with an example", async () => {
  vi.mocked(parseQuery).mockResolvedValue(null);
  const res = await post({ text: "hello" });
  expect(res.status).toBe(422);
  expect(await res.json()).toEqual({
    error: "parse_failed", message: 'Please say crop, quantity and village, e.g. "20 quintals tomato near Madanapalle".',
  });
});

test("the answer names the place that was matched", async () => {
  vi.mocked(geocodePlace).mockResolvedValue({ ...farmer, label: "Samepura, Nandavaram Mandal, Kurnool District" });
  const body = await (await post({ ...valid, place: "samepura" })).json();
  expect(body.query.place).toBe("Samepura, Nandavaram Mandal, Kurnool District");
});
