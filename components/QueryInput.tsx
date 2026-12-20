"use client";

import { useState, type FormEvent } from "react";
import { DEMO_CROPS } from "@/lib/config";
import { UNITS, type Unit } from "@/lib/units";
import { useSpeechInput } from "@/lib/voice";

export type AdviceRequest = { crop: string; quantity: number; unit: Unit; place: string } | { text: string };

const EXAMPLE: AdviceRequest = { crop: "Tomato", quantity: 20, unit: "quintal", place: "Madanapalle" };
const UNIT_LABELS: Record<Unit, string> = { quintal: "quintals", tonne: "tonnes", kg: "kg" };

const field = "h-14 w-full rounded-lg border-2 border-line bg-white px-3 text-lg";
const label = "mb-1 block font-semibold";

export function QueryInput({ onSubmit, onProblem, loading }: {
  onSubmit: (request: AdviceRequest) => void;
  onProblem: (message: string) => void;
  loading: boolean;
}) {
  const [words, setWords] = useState("");
  const voice = useSpeechInput((text) => { setWords(text); onSubmit({ text }); }, onProblem);

  function ask(e: FormEvent) {
    e.preventDefault();
    if (words.trim()) onSubmit({ text: words.trim() });
  }

  function submitForm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    onSubmit({
      crop: String(data.get("crop")),
      quantity: Number(data.get("quantity")),
      unit: data.get("unit") as Unit,
      place: String(data.get("place")).trim(),
    });
  }

  return (
    <div className="space-y-6">
      {voice.supported && (
        <button
          type="button"
          onClick={voice.listening ? voice.stop : voice.start}
          disabled={loading}
          className={`flex min-h-24 w-full items-center justify-center gap-4 rounded-2xl text-2xl font-bold text-white disabled:opacity-60 ${voice.listening ? "bg-tomato" : "bg-leaf"}`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
          {voice.listening ? "Listening… tap to stop" : "Tap to speak"}
        </button>
      )}

      <form onSubmit={ask}>
        <label htmlFor="words" className={label}>Say it in your own words</label>
        <div className="flex gap-2">
          <input id="words" value={words} onChange={(e) => setWords(e.target.value)} maxLength={300}
            placeholder="20 quintals tomato near Kolar" className={field} />
          <button type="submit" disabled={loading} className="h-14 shrink-0 rounded-lg border-2 border-leaf px-5 text-lg font-bold text-leaf disabled:opacity-60">
            Ask
          </button>
        </div>
      </form>

      <form onSubmit={submitForm} className="space-y-4 border-t-2 border-line pt-5">
        <p className="text-muted">Or fill this in</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label htmlFor="crop" className={label}>Crop</label>
            <select id="crop" name="crop" className={field}>
              {DEMO_CROPS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="quantity" className={label}>Quantity</label>
            <input id="quantity" name="quantity" type="number" inputMode="decimal" min="0.01" step="any" required className={field} />
          </div>
          <div>
            <label htmlFor="unit" className={label}>Unit</label>
            <select id="unit" name="unit" className={field}>
              {UNITS.map((u) => <option key={u} value={u}>{UNIT_LABELS[u]}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <label htmlFor="place" className={label}>Village or town</label>
            <input id="place" name="place" required maxLength={100} autoComplete="off" className={field} />
          </div>
        </div>
        <button type="submit" disabled={loading} className="h-16 w-full rounded-xl bg-leaf text-xl font-bold text-white disabled:opacity-60">
          {loading ? "Checking prices…" : "Find the best mandi"}
        </button>
      </form>

      <button type="button" onClick={() => onSubmit(EXAMPLE)} disabled={loading}
        className="min-h-12 w-full font-semibold text-leaf underline underline-offset-4 disabled:opacity-60">
        Try an example
      </button>
    </div>
  );
}
