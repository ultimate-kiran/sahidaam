import { medianByMandi, normalizeRecords } from "@/lib/prices/normalize";

const raw = (o: Partial<Record<string, string | number>> = {}) => ({
  state: "Karnataka", district: "Kolar", market: "Kolar", commodity: "Tomato", variety: "Hybrid", grade: "FAQ",
  arrival_date: "17/12/2026", min_price: "1500", max_price: "2000", modal_price: "1800", ...o,
});

test("parses strings to numbers and dd/mm/yyyy to ISO", () => {
  expect(normalizeRecords([raw()])[0]).toMatchObject({
    arrivalDate: "2026-12-17", modalPrice: 1800, minPrice: 1500, maxPrice: 2000,
  });
});

test("accepts numeric prices as well as strings", () => {
  expect(normalizeRecords([raw({ modal_price: 1800 })])[0].modalPrice).toBe(1800);
});

test("drops rows whose modal price is 0, NA or empty", () => {
  const rows = [raw({ modal_price: "0" }), raw({ modal_price: "NA" }), raw({ modal_price: "" }), raw()];
  expect(normalizeRecords(rows)).toHaveLength(1);
});

test("drops rows with an unreadable date or missing market, and non-objects", () => {
  expect(normalizeRecords([raw({ arrival_date: "yesterday" }), raw({ market: " " }), null, "x", raw()])).toHaveLength(1);
});

test("uses the modal price when min or max is missing", () => {
  expect(normalizeRecords([raw({ min_price: "NA", max_price: "" })])[0]).toMatchObject({ minPrice: 1800, maxPrice: 1800 });
});

test("median of latest-date varieties per mandi; older dates ignored", () => {
  const rows = normalizeRecords([
    raw({ modal_price: "1600", min_price: "1200" }),
    raw({ modal_price: "1800" }),
    raw({ modal_price: "2400", max_price: "2600" }),
    raw({ modal_price: "1000", arrival_date: "16/12/2026" }),
  ]);
  expect(medianByMandi(rows)).toEqual([
    expect.objectContaining({ key: "Karnataka|Kolar|Kolar", arrivalDate: "2026-12-17", medianModal: 1800, min: 1200, max: 2600 }),
  ]);
});

test("even count uses the mean of the middle two", () => {
  expect(medianByMandi(normalizeRecords([raw({ modal_price: "1600" }), raw()]))[0].medianModal).toBe(1700);
});

test("reads the history feed, whose field names are capitalised", () => {
  const history = {
    State: "Karnataka", District: "Kolar", Market: "Kolar APMC", Commodity: "Tomato", Commodity_Code: 78, Variety: "Tomato",
    Grade: "Local", Arrival_Date: "18/12/2026", Min_Price: 300, Max_Price: 2000, Modal_Price: 1000,
  };
  expect(normalizeRecords([history])).toEqual([{
    state: "Karnataka", district: "Kolar", market: "Kolar APMC", commodity: "Tomato", variety: "Tomato",
    arrivalDate: "2026-12-18", minPrice: 300, maxPrice: 2000, modalPrice: 1000,
  }]);
});

test("leaves out Uzhavar Sandhai farmers' markets, which sell retail", () => {
  const rows = [raw({ market: "Hosur(Uzhavar Sandhai )" }), raw({ market: "Vellore RM" })];
  expect(normalizeRecords(rows).map((r) => r.market)).toEqual(["Vellore RM"]);
});
