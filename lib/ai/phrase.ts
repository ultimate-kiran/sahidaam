import { formatRupees } from "@/lib/format";
import type { Advice } from "@/lib/types";

export function templateSentence(advice: Advice, crop: string): string {
  const { recommended, nearest } = advice;
  if (!recommended || !nearest) {
    return `No recent ${crop.toLowerCase()} prices near you. Try another crop or a nearby town.`;
  }
  if (recommended.key === nearest.key) {
    return `Sell at your nearest mandi, ${nearest.market}. Other mandis don't pay enough extra to cover transport.`;
  }
  return `Sell at ${recommended.market} mandi. You'll get about ${formatRupees(recommended.gainVsNearest)} more than at ${nearest.market} after transport.`;
}
