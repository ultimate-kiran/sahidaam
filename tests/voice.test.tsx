import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import Home from "@/app/page";
import { buildAdvice } from "@/lib/advice/buildAdvice";
import { base } from "./helpers";

class FakeRecognition {
  static last: FakeRecognition;
  lang = ""; interimResults = true;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn(); stop = vi.fn();
  constructor() { FakeRecognition.last = this; }
}
const speak = vi.fn();

beforeEach(() => {
  speak.mockReset();
  vi.stubGlobal("speechSynthesis", { speak, cancel: vi.fn() });
  vi.stubGlobal("SpeechSynthesisUtterance", class { lang = ""; constructor(public text: string) {} });
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({
    query: { crop: "Tomato", quantityQuintals: 20, place: "Madanapalle" }, advice: buildAdvice(base), sentence: "Sell at B mandi.",
  })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test("no mic button when the browser can't listen; typing still works", async () => {
  render(<Home />);
  expect(screen.queryByRole("button", { name: /speak/i })).toBeNull();
  fireEvent.change(screen.getByLabelText("Say it in your own words"), { target: { value: "20 quintals tomato near Kolar" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
  expect(await screen.findByRole("heading", { name: "Sell at B" })).toBeTruthy();
});

test("speaking asks the question and reads the answer aloud", async () => {
  vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "Tap to speak" }));
  expect(FakeRecognition.last.lang).toBe("en-IN");
  expect(FakeRecognition.last.start).toHaveBeenCalled();
  act(() => FakeRecognition.last.onresult?.({ results: [[{ transcript: "20 quintals tomato near Madanapalle" }]] }));
  expect(await screen.findByRole("heading", { name: "Sell at B" })).toBeTruthy();
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))).toMatchObject({ text: "20 quintals tomato near Madanapalle" });
  expect(speak.mock.calls[0][0]).toMatchObject({ text: "Sell at B mandi.", lang: "en-IN" });

  fireEvent.click(screen.getByRole("button", { name: "Read again" }));
  expect(speak).toHaveBeenCalledTimes(2);
});

test("a blocked microphone is explained", () => {
  vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "Tap to speak" }));
  act(() => { FakeRecognition.last.onerror?.({ error: "not-allowed" }); FakeRecognition.last.onend?.(); });
  expect(screen.getByRole("alert").textContent).toContain("microphone is blocked");
  expect(screen.getByRole("button", { name: "Tap to speak" })).toBeTruthy();
});
