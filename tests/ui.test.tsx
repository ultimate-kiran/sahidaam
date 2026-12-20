import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Home from "@/app/page";
import { AdviceCard } from "@/components/AdviceCard";
import { MandiTable } from "@/components/MandiTable";
import { buildAdvice } from "@/lib/advice/buildAdvice";
import type { Advice } from "@/lib/types";
import { A, base, mk } from "./helpers";

const advice = buildAdvice(base);
const answer = (a: Advice, sentence = "Sell at B mandi.") =>
  new Response(JSON.stringify({ query: { crop: "Tomato", quantityQuintals: 20, place: "Madanapalle" }, advice: a, sentence }));
const sentBody = (call = 0) => JSON.parse(String(vi.mocked(fetch).mock.calls[call][1]?.body));

beforeEach(() => { vi.spyOn(globalThis, "fetch").mockImplementation(async () => answer(advice)); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

test("the card names the mandi and the gain", () => {
  render(<AdviceCard advice={advice} sentence="Sell at B mandi." crop="Tomato" />);
  expect(screen.getByRole("heading").textContent).toBe("Sell at B");
  expect(screen.getByText("+₹2,150")).toBeTruthy();
  expect(screen.getByText(/₹35,950/)).toBeTruthy();
  expect(screen.getByText(/17 Dec 2026/)).toBeTruthy();
});

test("when the nearest mandi is best, the card shows no gain", () => {
  render(<AdviceCard advice={buildAdvice({ ...base, items: [A] })} sentence="…" crop="Tomato" />);
  expect(screen.getByRole("heading").textContent).toBe("Sell at A");
  expect(screen.queryByText(/^\+₹/)).toBeNull();
});

test("the table ranks mandis and tags the nearest one", () => {
  render(<MandiTable advice={advice} />);
  const rows = screen.getAllByRole("row").slice(1);
  expect(rows).toHaveLength(3);
  expect(rows.map((r) => within(r).queryByText("nearest") !== null)).toEqual([false, false, true]);
  expect(rows[0].textContent).toContain("42");
  expect(rows[0].textContent).toContain("₹35,950");
});

test("the table shows the day each price is from", () => {
  render(<MandiTable advice={buildAdvice({ ...base, items: [A, mk("B", 42, 1850, "2026-12-15")] })} />);
  const rows = screen.getAllByRole("row").slice(1);
  expect(rows.map((r) => r.textContent?.match(/\d+ Dec 2026/)?.[0])).toEqual(["15 Dec 2026", "17 Dec 2026"]);
});

test("the example button asks a known-good question and shows the answer", async () => {
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "Try an example" }));
  expect(await screen.findByRole("heading", { name: "Sell at B" })).toBeTruthy();
  expect(sentBody()).toMatchObject({ crop: "Tomato", quantity: 20, unit: "quintal", place: "Punganur" });
  expect(screen.getByText(/Agmarknet, data\.gov\.in/)).toBeTruthy();
  expect(screen.queryByText(/saved prices/)).toBeNull();
});

test("saved prices are labelled with their date", async () => {
  vi.mocked(fetch).mockImplementation(async () => answer({ ...advice, source: "snapshot", asOf: "2026-12-14" }));
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "Try an example" }));
  expect(await screen.findByText("Showing saved prices from 14 Dec 2026")).toBeTruthy();
});

test("the form sends what was filled in", async () => {
  render(<Home />);
  fireEvent.change(screen.getByLabelText("Crop"), { target: { value: "Onion" } });
  fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "2" } });
  fireEvent.change(screen.getByLabelText("Unit"), { target: { value: "tonne" } });
  fireEvent.change(screen.getByLabelText("Village or town"), { target: { value: "Kolar" } });
  fireEvent.click(screen.getByRole("button", { name: "Find the best mandi" }));
  await screen.findByRole("heading", { name: "Sell at B" });
  expect(sentBody()).toMatchObject({ crop: "Onion", quantity: 2, unit: "tonne", place: "Kolar", ratePerKm: 25 });
});

test("typed words are sent as text", async () => {
  render(<Home />);
  fireEvent.change(screen.getByLabelText("Say it in your own words"), { target: { value: "20 quintals tomato near Kolar" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
  await screen.findByRole("heading", { name: "Sell at B" });
  expect(sentBody()).toMatchObject({ text: "20 quintals tomato near Kolar" });
});

test("changing the transport rate asks the same question again", async () => {
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "Try an example" }));
  await screen.findByRole("heading", { name: "Sell at B" });
  fireEvent.change(screen.getByLabelText("Transport cost (₹ per km)"), { target: { value: "40" } });
  fireEvent.click(screen.getByRole("button", { name: "Update" }));
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(sentBody(1)).toMatchObject({ crop: "Tomato", place: "Punganur", ratePerKm: 40 });
});

test("a problem is shown in words and the form stays", async () => {
  vi.mocked(fetch).mockImplementation(async () =>
    new Response(JSON.stringify({ error: "place_not_found", message: 'Couldn\'t find "Zzqx". Try a nearby town.' }), { status: 422 }));
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "Try an example" }));
  expect((await screen.findByRole("alert")).textContent).toContain('Couldn\'t find "Zzqx"');
  expect(screen.getByLabelText("Crop")).toBeTruthy();
});

test("a lost connection says so", async () => {
  vi.mocked(fetch).mockRejectedValue(new Error("offline"));
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "Try an example" }));
  expect((await screen.findByRole("alert")).textContent).toContain("Check your internet");
});

test("no prices nearby shows the sentence and no table", async () => {
  const none = buildAdvice({ ...base, items: [] });
  vi.mocked(fetch).mockImplementation(async () => answer(none, "No recent tomato prices near you. Try another crop or a nearby town."));
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "Try an example" }));
  expect(await screen.findByText(/No recent tomato prices near you/)).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
});

test("with no live feed and nothing saved, it doesn't claim to show saved prices", async () => {
  const none = { ...buildAdvice({ ...base, items: [] }), source: "snapshot" as const };
  vi.mocked(fetch).mockImplementation(async () => answer(none, "No recent tomato prices near you."));
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "Try an example" }));
  expect(await screen.findByText("Live prices aren't available right now.")).toBeTruthy();
  expect(screen.queryByText(/saved prices/)).toBeNull();
});

test("a new answer is scrolled into view and says where it is for", async () => {
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  render(<Home />);
  expect(scroll).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Try an example" }));
  expect(await screen.findByText("For 20 quintals of tomato from Madanapalle")).toBeTruthy();
  expect(scroll).toHaveBeenCalledTimes(1);
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});
