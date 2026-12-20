import { formatDate, formatRupees } from "@/lib/format";
import type { Advice } from "@/lib/types";

export function MandiTable({ advice }: { advice: Advice }) {
  return (
    <table className="w-full text-left tabular-nums">
      <caption className="sr-only">Nearby mandis, ranked by what you take home after transport</caption>
      <thead className="text-base text-muted">
        <tr>
          <th scope="col" className="py-2 pr-2 font-semibold">Mandi</th>
          <th scope="col" className="px-2 text-right font-semibold">km</th>
          <th scope="col" className="px-2 text-right font-semibold">Price/q</th>
          <th scope="col" className="pl-2 text-right font-semibold">Take home</th>
        </tr>
      </thead>
      <tbody>
        {advice.quotes.map((q) => (
          <tr key={q.key} className={`border-t-2 border-line ${q.key === advice.recommended?.key ? "font-bold" : ""}`}>
            <td className="py-3 pr-2">
              {q.market}
              {q.key === advice.nearest?.key && (
                <span className="ml-2 inline-block rounded bg-line px-2 text-base font-normal">nearest</span>
              )}
              <span className="block text-base font-normal text-muted">{formatDate(q.arrivalDate)}</span>
            </td>
            <td className="px-2 text-right">{Math.round(q.distanceKm)}</td>
            <td className="px-2 text-right">{formatRupees(q.medianModal)}</td>
            <td className="pl-2 text-right">{formatRupees(q.net)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
