import type { Metadata } from "next";
import Link from "next/link";
import { DEFAULT_RATE_PER_KM, DEMO_CROPS, DEMO_STATES, MAX_AGE_DAYS, MIN_GAIN_RS, RADIUS_KM, ROAD_FACTOR } from "@/lib/config";
import { formatRupees } from "@/lib/format";

export const metadata: Metadata = { title: "How SahiDaam works" };

const h2 = "text-2xl font-bold text-leaf";

export default function About() {
  return (
    <main className="mx-auto w-full max-w-xl space-y-8 px-4 py-6">
      <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-leaf underline underline-offset-4">Back to SahiDaam</Link>
      <h1 className="text-4xl font-bold">How SahiDaam works</h1>

      <section className="space-y-3">
        <h2 className={h2}>The problem</h2>
        <p>Small farmers often sell at the nearest mandi. Another mandi may pay more, but it is hard to see those prices, or to tell whether the extra money covers the transport.</p>
      </section>

      <section className="space-y-3">
        <h2 className={h2}>From price to advice</h2>
        <ol className="list-decimal space-y-2 pl-6">
          <li>Get the latest mandi prices from Agmarknet, through data.gov.in: today&apos;s, and up to {MAX_AGE_DAYS} days back for mandis that haven&apos;t reported yet.</li>
          <li>Take one price per mandi: the middle price across the varieties it reported.</li>
          <li>Estimate the road distance as the straight line × {ROAD_FACTOR}, and keep mandis within {RADIUS_KM} km.</li>
          <li>Take home = price × quantity − distance × transport cost.</li>
          <li>Recommend the best mandi only if it pays at least {formatRupees(MIN_GAIN_RS)} more than the nearest one.</li>
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className={h2}>Numbers come from code, never from AI</h2>
        <p>AI does two jobs: it reads what the farmer said, and it words the answer. If its sentence contains a number the code didn&apos;t calculate, the sentence is thrown away and a fixed one is used.</p>
      </section>

      <section className="space-y-3">
        <h2 className={h2}>What to know about the numbers</h2>
        <ul className="list-disc space-y-2 pl-6">
          <li>Prices older than {MAX_AGE_DAYS} days are not used. Every answer shows its price date.</li>
          <li>Prices are averages for the day. What you get depends on your quality and variety.</li>
          <li>Tamil Nadu&apos;s Uzhavar Sandhai farmers&apos; markets are left out. They sell small amounts at retail prices, so they would mislead a farmer with a full load.</li>
          <li>If the live feed is down, the app uses saved prices and says so.</li>
          <li>Transport starts at {formatRupees(DEFAULT_RATE_PER_KM)} per km, one way. Change it to match your vehicle.</li>
          <li>Mandi fees, loading and spoilage are not counted.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className={h2}>Today and next</h2>
        <p>This prototype covers {DEMO_CROPS.join(", ").toLowerCase()} in {DEMO_STATES.join(", ")}, in English. Next: Hindi, Telugu and Kannada, WhatsApp, and price trends.</p>
        <p className="text-base text-muted">Prices: Agmarknet, data.gov.in. Places: © OpenStreetMap contributors.</p>
      </section>
    </main>
  );
}
