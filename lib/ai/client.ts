import Anthropic from "@anthropic-ai/sdk";

const TIMEOUT_MS = 6000;

/** Claude client, or null when no key is configured. Callers must have a non-AI fallback. */
export function aiClient(): Anthropic | null {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  return apiKey ? new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 0 }) : null;
}

export function logFallback(step: string, error: unknown) {
  console.warn(`AI ${step} fell back:`, error instanceof Error ? error.message : "unknown error");
}
