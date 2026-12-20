import { formatDate, formatRupees } from "@/lib/format";
import type { Advice } from "@/lib/types";
import { speak } from "@/lib/voice";

export function AdviceCard({ advice, sentence, crop }: { advice: Advice; sentence: string; crop: string }) {
  const { recommended, nearest } = advice;
  const goFurther = recommended && nearest && recommended.key !== nearest.key;

  return (
    <section aria-live="polite" className="rounded-2xl bg-leaf p-5 text-white">
      {recommended && (
        <>
          <h2 className="text-4xl font-bold leading-tight">Sell at {recommended.market}</h2>
          {goFurther && (
            <p className="mt-2 text-xl">
              <strong className="block text-5xl font-bold text-marigold">+{formatRupees(recommended.gainVsNearest)}</strong>
              more than at {nearest.market}, your nearest mandi
            </p>
          )}
          <p className="mt-4 text-lg">
            You take home about <strong>{formatRupees(recommended.net)}</strong> after {formatRupees(recommended.transport)} transport.
          </p>
          <p className="mt-1">
            {crop} {formatRupees(recommended.medianModal)} per quintal on {formatDate(recommended.arrivalDate)}
          </p>
        </>
      )}
      <p className={recommended ? "mt-4 border-t border-white/30 pt-4 text-lg" : "text-xl"}>{sentence}</p>
      <button type="button" onClick={() => speak(sentence)} className="mt-4 h-12 rounded-lg border-2 border-white px-5 text-lg font-bold">
        Read again
      </button>
    </section>
  );
}
