import { z } from "zod";
import mandis from "@/data/mandis.json";
import { buildAdvice, withDistances } from "@/lib/advice/buildAdvice";
import { parseQuery } from "@/lib/ai/parseQuery";
import { phraseAdvice } from "@/lib/ai/phrase";
import { DEFAULT_RATE_PER_KM, DEMO_CROPS, DEMO_STATES } from "@/lib/config";
import { geocodePlace } from "@/lib/geo/geocode";
import { getPrices } from "@/lib/prices/fetchPrices";
import { medianByMandi } from "@/lib/prices/normalize";
import type { LatLon, Query } from "@/lib/types";
import { toQuintals, UNITS } from "@/lib/units";

const Body = z.object({
  crop: z.string().max(60).optional(),
  quantity: z.number().optional(),
  unit: z.enum(UNITS).default("quintal"),
  place: z.string().trim().max(100).optional(),
  text: z.string().trim().max(300).optional(),
  ratePerKm: z.number().min(0).max(1000).default(DEFAULT_RATE_PER_KM),
});

type ErrorCode = "place_not_found" | "unknown_crop" | "bad_quantity" | "parse_failed";
const fail = (error: ErrorCode, message: string) => Response.json({ error, message }, { status: 422 });

const ASK_AGAIN = 'Please say crop, quantity and village, e.g. "20 quintals tomato near Madanapalle".';

async function readQuery(body: z.infer<typeof Body>): Promise<Query | Response> {
  const { crop, quantity, unit, place, text } = body;
  if (text && !crop) return (await parseQuery(text)) ?? fail("parse_failed", ASK_AGAIN);
  if (!crop || !place) return fail("parse_failed", ASK_AGAIN);
  if (!DEMO_CROPS.includes(crop)) {
    return fail("unknown_crop", `We don't cover ${crop} yet. Try ${DEMO_CROPS.join(", ")}.`);
  }
  if (!quantity || quantity <= 0) return fail("bad_quantity", "Enter a quantity greater than zero.");
  return { crop, quantityQuintals: toQuintals(quantity, unit), place };
}

export async function POST(request: Request): Promise<Response> {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("parse_failed", ASK_AGAIN);
  const query = await readQuery(parsed.data);
  if (query instanceof Response) return query;

  const [farmer, prices] = await Promise.all([geocodePlace(query.place), getPrices(query.crop, DEMO_STATES)]);
  if (!farmer) return fail("place_not_found", `Couldn't find "${query.place}". Try a nearby town.`);

  const advice = buildAdvice({
    items: withDistances(medianByMandi(prices.rows), mandis as Record<string, LatLon>, farmer),
    quantityQuintals: query.quantityQuintals, ratePerKm: parsed.data.ratePerKm,
    referenceDate: prices.asOf, source: prices.source, asOf: prices.asOf,
  });
  return Response.json({ query: { ...query, place: farmer.label ?? query.place }, advice, sentence: await phraseAdvice(advice, query.crop) });
}
