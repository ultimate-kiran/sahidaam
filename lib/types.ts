export type LatLon = { lat: number; lon: number };

/** label: the place a search matched, e.g. "Rayachoty, Rayachoti Mandal, Annamayya". */
export type Place = LatLon & { label?: string };

export type PriceRow = {
  state: string; district: string; market: string; commodity: string; variety: string;
  /** YYYY-MM-DD */
  arrivalDate: string;
  minPrice: number; maxPrice: number; modalPrice: number;
};

export type MandiPrice = {
  /** `${state}|${district}|${market}` */
  key: string;
  state: string; district: string; market: string; commodity: string; arrivalDate: string;
  medianModal: number; min: number; max: number;
};

export type Quote = MandiPrice & {
  distanceKm: number; gross: number; transport: number; net: number; gainVsNearest: number;
};

export type PriceSource = "live" | "snapshot";

export type Advice = {
  status: "ok" | "no_data";
  recommended: Quote | null;
  nearest: Quote | null;
  /** sorted by net, descending, max 10 */
  quotes: Quote[];
  quantityQuintals: number;
  ratePerKm: number;
  source: PriceSource;
  /** YYYY-MM-DD */
  asOf: string;
};

export type Query = { crop: string; quantityQuintals: number; place: string };
