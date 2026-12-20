"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AdviceCard } from "@/components/AdviceCard";
import { MandiTable } from "@/components/MandiTable";
import { QueryInput, type AdviceRequest } from "@/components/QueryInput";
import { DEFAULT_RATE_PER_KM } from "@/lib/config";
import { formatDate } from "@/lib/format";
import type { Advice, Query } from "@/lib/types";
import { speak } from "@/lib/voice";

type Answer = { query: Query; advice: Advice; sentence: string };

export default function Home() {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [problem, setProblem] = useState("");
  const [loading, setLoading] = useState(false);
  const [rate, setRate] = useState(String(DEFAULT_RATE_PER_KM));
  const lastRequest = useRef<AdviceRequest | null>(null);
  const top = useRef<HTMLElement>(null);

  // Answers and problems show at the top, but the buttons that ask are further down a phone screen.
  useEffect(() => {
    if (answer || problem) top.current?.scrollIntoView?.();
  }, [answer, problem]);

  async function ask(request: AdviceRequest) {
    lastRequest.current = request;
    setLoading(true);
    setProblem("");
    try {
      const res = await fetch("/api/advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...request, ratePerKm: Number(rate) }),
      });
      const body = await res.json();
      if (res.ok) {
        setAnswer(body);
        speak(body.sentence);
      } else {
        setAnswer(null);
        setProblem(body.message ?? "Something went wrong. Please try again.");
      }
    } catch {
      setAnswer(null);
      setProblem("Couldn't get prices. Check your internet and try again.");
    } finally {
      setLoading(false);
    }
  }

  function updateRate(e: FormEvent) {
    e.preventDefault();
    if (lastRequest.current) ask(lastRequest.current);
  }

  const advice = answer?.advice;

  return (
    <main ref={top} className="mx-auto w-full max-w-xl space-y-6 px-4 py-6">
      <header>
        <h1 className="text-3xl font-bold text-leaf">SahiDaam</h1>
        <p className="text-xl">Find the mandi where you take home the most.</p>
      </header>

      {problem && <p role="alert" className="rounded-lg border-2 border-tomato p-4 text-lg font-semibold">{problem}</p>}

      {answer && advice && (
        <div className="space-y-5">
          {advice.source === "snapshot" && (
            <p className="rounded-lg bg-marigold px-4 py-3 font-semibold">
              {advice.status === "ok" ? `Showing saved prices from ${formatDate(advice.asOf)}` : "Live prices aren't available right now."}
            </p>
          )}
          <p className="text-lg">
            {`For ${answer.query.quantityQuintals} quintals of ${answer.query.crop.toLowerCase()} from ${answer.query.place}`}
          </p>
          <AdviceCard advice={advice} sentence={answer.sentence} crop={answer.query.crop} />
          {advice.status === "ok" && (
            <>
              <MandiTable advice={advice} />
              <form onSubmit={updateRate} className="flex items-end gap-3">
                <div className="grow">
                  <label htmlFor="rate" className="mb-1 block font-semibold">Transport cost (₹ per km)</label>
                  <input id="rate" type="number" inputMode="decimal" min="0" max="1000" step="any" required value={rate}
                    onChange={(e) => setRate(e.target.value)} className="h-14 w-full rounded-lg border-2 border-line px-3 text-lg" />
                </div>
                <button type="submit" disabled={loading} className="h-14 rounded-lg border-2 border-leaf px-5 text-lg font-bold text-leaf disabled:opacity-60">
                  Update
                </button>
              </form>
              <p className="text-base text-muted">
                Distances are estimates. Prices: Agmarknet, data.gov.in.
              </p>
            </>
          )}
        </div>
      )}

      <QueryInput onSubmit={ask} onProblem={setProblem} loading={loading} />

      <footer className="border-t-2 border-line pt-4">
        <Link href="/about" className="inline-flex min-h-11 items-center font-semibold text-leaf underline underline-offset-4">How it works</Link>
      </footer>
    </main>
  );
}
