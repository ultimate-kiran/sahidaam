const snapshotRecord = (commodity: string, state: string) => ({
  state, district: "D", market: "Saved", commodity, variety: "Local",
  arrival_date: "14/12/2026", min_price: "900", max_price: "1100", modal_price: "1000",
});
vi.mock("@/data/snapshot.json", () => ({
  default: { asOf: "2026-12-14", records: [snapshotRecord("Tomato", "Karnataka"), snapshotRecord("Onion", "Karnataka"), snapshotRecord("Tomato", "Kerala")] },
}));

const liveRecord = { ...snapshotRecord("Tomato", "Karnataka"), market: "Live", arrival_date: "17/12/2026" };
const liveResponse = (records: unknown[]) => new Response(JSON.stringify({ status: "ok", records }));

let getPrices: typeof import("@/lib/prices/fetchPrices").getPrices;

beforeEach(async () => {
  vi.resetModules(); // a fresh cache for each test
  vi.stubEnv("DATA_GOV_API_KEY", "test-key");
  ({ getPrices } = await import("@/lib/prices/fetchPrices"));
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

const expectSnapshot = (r: Awaited<ReturnType<typeof getPrices>>) => {
  expect(r).toMatchObject({ source: "snapshot", asOf: "2026-12-14" });
  expect(r.rows.map((x) => [x.market, x.commodity, x.state])).toEqual([["Saved", "Tomato", "Karnataka"]]);
};

test("a live success returns live rows dated today in India", async () => {
  vi.useFakeTimers({ now: new Date("2026-12-17T20:00:00Z"), toFake: ["Date"] }); // already 18 Dec in IST
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => liveResponse([liveRecord]));
  const r = await getPrices("Tomato", ["Karnataka"]);
  expect(r).toMatchObject({ source: "live", asOf: "2026-12-18" });
  expect(r.rows.map((x) => x.market)).toContain("Live");
});

test("ignores rows for another crop even if the API returns them", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => liveResponse([liveRecord, { ...liveRecord, commodity: "Onion" }]));
  const { rows } = await getPrices("Tomato", ["Karnataka"]);
  expect(new Set(rows.map((x) => x.commodity))).toEqual(new Set(["Tomato"]));
});

test("a second call within the hour uses the cache", async () => {
  const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => liveResponse([liveRecord]));
  await getPrices("Tomato", ["Karnataka"]);
  await getPrices("Tomato", ["Karnataka"]);
  expect(spy).toHaveBeenCalledTimes(4); // today, plus the three days before
});

/** Answers each request from its resource, date and offset. */
const serve = (answer: (q: { history: boolean; date: string | null; offset: number }) => object) =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = new URL(String(input));
    return new Response(JSON.stringify(answer({
      history: url.pathname.endsWith("35985678-0d79-46b4-9ed6-6f13308a1d24"),
      date: url.searchParams.get("filters[Arrival_Date]"),
      offset: Number(url.searchParams.get("offset") ?? 0),
    })));
  });
const historyRecord = (Market: string, Arrival_Date: string) => ({
  State: "Karnataka", District: "D", Market, Commodity: "Tomato", Variety: "Local", Arrival_Date,
  Min_Price: 900, Max_Price: 1100, Modal_Price: 1000,
});

test("when today's feed is still empty, it uses the three days before", async () => {
  vi.useFakeTimers({ now: new Date("2026-12-20T01:30:00Z"), toFake: ["Date"] });
  serve(({ history, date }) => ({ records: history && date ? [historyRecord(`On ${date}`, date)] : [] }));
  const r = await getPrices("Tomato", ["Karnataka"]);
  expect(r).toMatchObject({ source: "live", asOf: "2026-12-20" });
  expect(r.rows.map((x) => x.arrivalDate).sort()).toEqual(["2026-12-17", "2026-12-18", "2026-12-19"]);
});

test("reads every page when a day has more rows than one page holds", async () => {
  vi.useFakeTimers({ now: new Date("2026-12-20T01:30:00Z"), toFake: ["Date"] });
  serve(({ history, offset }) =>
    history ? { total: 0, records: [] } : { total: 2, records: offset < 2 ? [{ ...liveRecord, market: `Row ${offset}` }] : [] });
  expect((await getPrices("Tomato", ["Karnataka"])).rows.map((x) => x.market)).toEqual(["Row 0", "Row 1"]);
});

test("a network error falls back to the snapshot for that crop and state", async () => {
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("down"));
  expectSnapshot(await getPrices("Tomato", ["Karnataka"]));
});

test("an HTTP error falls back to the snapshot", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("bad key", { status: 403 }));
  expectSnapshot(await getPrices("Tomato", ["Karnataka"]));
});

test("an empty live feed falls back to the snapshot", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => liveResponse([]));
  expectSnapshot(await getPrices("Tomato", ["Karnataka"]));
});

test("a hanging API falls back after 8 seconds", async () => {
  vi.useFakeTimers();
  vi.spyOn(globalThis, "fetch").mockReturnValue(new Promise(() => {}));
  const pending = getPrices("Tomato", ["Karnataka"]);
  await vi.advanceTimersByTimeAsync(8000);
  expectSnapshot(await pending);
});

test("without an API key it uses the snapshot and makes no call", async () => {
  vi.stubEnv("DATA_GOV_API_KEY", "");
  const spy = vi.spyOn(globalThis, "fetch");
  expectSnapshot(await getPrices("Tomato", ["Karnataka"]));
  expect(spy).not.toHaveBeenCalled();
});
