import { aiClient, logFallback } from "@/lib/ai/client";
import { AI_MODEL, RADIUS_KM } from "@/lib/config";
import { formatRupees } from "@/lib/format";
import type { Advice } from "@/lib/types";

export function templateSentence(advice: Advice, crop: string): string {
  const { recommended, nearest } = advice;
  if (!recommended || !nearest) {
    return `No recent ${crop.toLowerCase()} prices near you. Try another crop or a nearby town.`;
  }
  if (advice.quotes.length === 1) {
    return `Sell at ${recommended.market}. It's the only mandi within ${RADIUS_KM} km with a recent ${crop.toLowerCase()} price.`;
  }
  if (recommended.key === nearest.key) {
    return `Sell at your nearest mandi, ${nearest.market}. Other mandis don't pay enough extra to cover transport.`;
  }
  return `Sell at ${recommended.market}. You'll get about ${formatRupees(recommended.gainVsNearest)} more than at ${nearest.market} after transport.`;
}

const AMOUNT_WORDS = /\b(hundred|thousand|lakh|crore|percent|per cent|double|triple|twice|half)s?\b|%/i;

/** True when every number in the sentence is one the code calculated. Amounts in words can't be checked, so they fail. */
export function numbersAreGrounded(sentence: string, advice: Advice): boolean {
  if (AMOUNT_WORDS.test(sentence)) return false;
  const allowed = new Set([advice.quantityQuintals, advice.ratePerKm]);
  for (const q of [advice.recommended, advice.nearest]) {
    if (!q) continue;
    for (const n of [q.medianModal, q.net, q.gross, q.transport, q.gainVsNearest, Math.round(q.distanceKm)]) allowed.add(n);
  }
  const numbers = sentence.replace(/,(?=\d)/g, "").match(/\d+(?:\.\d+)?/g) ?? [];
  return numbers.every((n) => allowed.has(Number(n)));
}

const SYSTEM = `You tell an Indian farmer where to sell their load, in 2 short, plain English sentences that will be read aloud.
Name the recommended mandi and say how much more money they take home than at the nearest mandi, after transport.
If the recommended mandi is the nearest one, say the others don't pay enough extra to cover transport.
Use only numbers that appear in the JSON, written exactly, with ₹ for money. Don't calculate, round, or add percentages or dates.
Reply with the sentences only.`;

/** Words the result for the farmer. Any problem with the AI's sentence means the fixed template is used. */
export async function phraseAdvice(advice: Advice, crop: string): Promise<string> {
  const fallback = templateSentence(advice, crop);
  const { recommended, nearest } = advice;
  const client = aiClient();
  if (!client || !recommended || !nearest || advice.quotes.length === 1) return fallback;
  try {
    const facts = (q: typeof recommended) => ({ mandi: q.market, distanceKm: Math.round(q.distanceKm), takeHome: q.net });
    const response = await client.messages.create({
      model: AI_MODEL,
      max_tokens: 300,
      thinking: { type: "disabled" },
      system: SYSTEM,
      messages: [{
        role: "user",
        content: JSON.stringify({
          crop, quantityQuintals: advice.quantityQuintals,
          recommended: facts(recommended), nearest: facts(nearest),
          extraOverNearest: recommended.gainVsNearest,
        }),
      }],
    });
    const sentence = response.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
    const usable = response.stop_reason === "end_turn" && sentence.includes(recommended.market) && numbersAreGrounded(sentence, advice);
    return usable ? sentence : fallback;
  } catch (error) {
    logFallback("phrasing", error);
    return fallback;
  }
}
