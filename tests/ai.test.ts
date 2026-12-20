const { create, parse } = vi.hoisted(() => ({ create: vi.fn(), parse: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class { messages = { create, parse }; },
}));

import { buildAdvice } from "@/lib/advice/buildAdvice";
import { parseQuery, readSimply } from "@/lib/ai/parseQuery";
import { numbersAreGrounded, phraseAdvice, templateSentence } from "@/lib/ai/phrase";
import { A, base } from "./helpers";

const advice = buildAdvice(base);
const says = (text: string, stop_reason = "end_turn") =>
  create.mockResolvedValue({ stop_reason, content: [{ type: "thinking", thinking: "" }, { type: "text", text }] });
const understands = (parsed_output: unknown) => parse.mockResolvedValue({ stop_reason: "end_turn", parsed_output });

beforeEach(() => { vi.stubEnv("ANTHROPIC_API_KEY", "test-key"); vi.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); create.mockReset(); parse.mockReset(); });

describe("numbersAreGrounded", () => {
  test.each([
    ["Sell at B for ₹2,150 more", true],
    ["Take 20 quintals to B, 42 km away. You keep ₹35,950.", true],
    ["Sell at B.", true],
    ["Sell at B for ₹9,999 more", false],
    ["You earn 6% more at B", false],
    ["You earn ₹2,150.75 more", false],
    ["You earn two thousand more at B", false],
    ["You earn ten percent more at B", false],
    ["You earn double at B", false],
  ])("%s → %s", (sentence, ok) => expect(numbersAreGrounded(sentence, advice)).toBe(ok));
});

describe("phraseAdvice", () => {
  test("returns the model's sentence when every number is real", async () => {
    says("Take your tomatoes to B. You keep ₹2,150 more than at A.");
    expect(await phraseAdvice(advice, "Tomato")).toBe("Take your tomatoes to B. You keep ₹2,150 more than at A.");
  });
  test("an invented number falls back to the template", async () => {
    says("You keep ₹9,999 more at B.");
    expect(await phraseAdvice(advice, "Tomato")).toBe(templateSentence(advice, "Tomato"));
  });
  test("a sentence that doesn't name the recommended mandi falls back", async () => {
    says("Sell at C. You keep ₹2,150 more.");
    expect(await phraseAdvice(advice, "Tomato")).toBe(templateSentence(advice, "Tomato"));
  });
  test("a cut-off answer falls back", async () => {
    says("Take your tomatoes to B and", "max_tokens");
    expect(await phraseAdvice(advice, "Tomato")).toBe(templateSentence(advice, "Tomato"));
  });
  test("an API error falls back", async () => {
    create.mockRejectedValue(new Error("down"));
    expect(await phraseAdvice(advice, "Tomato")).toBe(templateSentence(advice, "Tomato"));
  });
  test("with only one mandi, it doesn't claim the others pay less", async () => {
    const one = buildAdvice({ ...base, items: [A] });
    expect(await phraseAdvice(one, "Tomato")).toBe("Sell at A. It's the only mandi within 100 km with a recent tomato price.");
    expect(create).not.toHaveBeenCalled();
  });
  test("no data uses the template without calling the model", async () => {
    const none = buildAdvice({ ...base, items: [] });
    expect(await phraseAdvice(none, "Tomato")).toBe(templateSentence(none, "Tomato"));
    expect(create).not.toHaveBeenCalled();
  });
});

describe("parseQuery", () => {
  test("turns the model's JSON into a query in quintals", async () => {
    understands({ crop: "tomato", quantity: 2, unit: "tonne", place: "Kolar" });
    expect(await parseQuery("2 tonnes tomato, Kolar")).toEqual({ crop: "Tomato", quantityQuintals: 20, place: "Kolar" });
  });
  test.each([
    ["nothing parsed", null],
    ["a crop we don't cover", { crop: "Mango", quantity: 2, unit: "tonne", place: "Kolar" }],
    ["a missing quantity", { crop: "Tomato", quantity: null, unit: "quintal", place: "Kolar" }],
    ["a zero quantity", { crop: "Tomato", quantity: 0, unit: "quintal", place: "Kolar" }],
    ["a blank place", { crop: "Tomato", quantity: 2, unit: "quintal", place: " " }],
  ])("returns null for %s", async (_, output) => {
    understands(output);
    expect(await parseQuery("…")).toBeNull();
  });
  test("an API error falls back to the simple reader", async () => {
    parse.mockRejectedValue(new Error("down"));
    expect(await parseQuery("2 tonnes tomato, Kolar")).toEqual({ crop: "Tomato", quantityQuintals: 20, place: "Kolar" });
  });
  test("without an API key the simple reader is used, and no call is made", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(await parseQuery("2 tonnes tomato, Kolar")).toEqual({ crop: "Tomato", quantityQuintals: 20, place: "Kolar" });
    expect(parse).not.toHaveBeenCalled();
  });
});

describe("readSimply", () => {
  test.each([
    ["20 quintals tomato near Madanapalle", { crop: "Tomato", quantityQuintals: 20, place: "Madanapalle" }],
    ["I have 1,500 kg of onions in Kolar.", { crop: "Onion", quantityQuintals: 15, place: "Kolar" }],
    ["2.5 tons potatoes from Gold Hill town", { crop: "Potato", quantityQuintals: 25, place: "Gold Hill town" }],
    ["tomato 10 quintal, Chintamani", { crop: "Tomato", quantityQuintals: 10, place: "Chintamani" }],
    ["20 quintals mango near Kolar", null],
    ["tomato near Kolar", null],
    ["20 quintals tomato", null],
    ["0 quintals tomato near Kolar", null],
    ["hello", null],
  ])("%s", (text, query) => expect(readSimply(text)).toEqual(query));
});
