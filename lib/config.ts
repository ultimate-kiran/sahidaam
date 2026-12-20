export const RADIUS_KM = 100;
export const ROAD_FACTOR = 1.3;
export const MAX_AGE_DAYS = 3;
export const DEFAULT_RATE_PER_KM = 25;
export const MIN_GAIN_RS = 300;
export const FETCH_TIMEOUT_MS = 8000;
export const CACHE_TTL_MS = 3_600_000;

export const DEMO_STATES = ["Andhra Pradesh", "Karnataka", "Tamil Nadu"];
export const DEMO_CROPS = ["Tomato", "Onion", "Potato"];

/** Today's prices. Emptied every morning, then filled as mandis report. */
export const TODAY_RESOURCE = "9ef84268-d588-465a-a308-a864a43d0070";
/** The same prices for past days, up to yesterday. */
export const HISTORY_RESOURCE = "35985678-0d79-46b4-9ed6-6f13308a1d24";
export const AI_MODEL = "claude-haiku-5-5";

/** Place searches favour this area (west, north, east, south), since many village names repeat across India. */
export const REGION_VIEWBOX = "74.0,18.5,81.0,8.0";
