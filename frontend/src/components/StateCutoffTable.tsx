// State-wise NEET cutoff table for blog posts (e.g. /blog/neet-cutoff-2027).
// Search Console (Nov 2026): that post got thousands of impressions for
// "neet cut off 2026 for mbbs government college <state>" at position ~5 but
// almost no clicks, because it only had an All India Quota table. This table
// comes from the same live cutoff data as /neet-cutoff/<state> (never typed by
// hand) and links every state page. Prerendered: scripts/prerender.mjs passes
// the cutoff summaries to the blog posts listed in STATE_CUTOFF_POSTS.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import { useInitialPracticeData, cutoffTitleName, type CutoffState } from "../practice/practiceData";
import { marksForRank } from "../score/scoring";

export const STATE_CUTOFF_POSTS = ["neet-cutoff-2027"];
// The blog body block the table follows (backend/utils/blogUpdates.js).
export const STATE_CUTOFF_MARKER = 'class="yn-state-cutoffs"';

const fmt = (n: number) => n.toLocaleString("en-IN");

export function generalMarks(c: Pick<CutoffState, "rankType">, last: number): number | null {
  return c.rankType === "SCORE" ? last : c.rankType === "AIR" ? marksForRank(last) : null;
}

export default function StateCutoffTable() {
  const initial = useInitialPracticeData();
  const [states, setStates] = useState<CutoffState[] | null>(initial.cutoffs?.length ? initial.cutoffs : null);
  useEffect(() => {
    if (states) return;
    let alive = true;
    api.get("/predictor/cutoff-pages").then((r) => alive && setStates(r.data.states || [])).catch(() => {});
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = (states || [])
    .map((s) => ({ s, open: s.categorySummary.find((x) => x.category === "OPEN") }))
    .filter((r) => r.open);
  if (!rows.length) {
    return <p id="state-cutoffs" className="my-6"><Link to="/neet-cutoff" className="font-semibold text-rise-dark underline">See the NEET 2026 cutoff for every state →</Link></p>;
  }
  return (
    <div id="state-cutoffs" className="my-6 overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="text-left border-b border-ink/15 dark:border-paper/20">
            <th className="py-2 pr-3">State / quota</th>
            <th className="py-2 pr-3">General: last govt MBBS seat</th>
            <th className="py-2 pr-3">About (marks)</th>
            <th className="py-2">Full list</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ s, open }) => {
            const marks = generalMarks(s, open!.last);
            const unit = s.rankType === "SCORE" ? " marks" : s.rankType === "STATE" ? " (state rank)" : " (AIR)";
            return (
              <tr key={s.slug} className="border-b border-ink/5 dark:border-paper/10">
                <td className="py-2 pr-3 font-semibold">{cutoffTitleName(s)}</td>
                <td className="py-2 pr-3">{fmt(open!.last)}{unit}</td>
                <td className="py-2 pr-3">{marks ? `${s.rankType === "AIR" ? "~" : ""}${marks}` : "—"}</td>
                <td className="py-2"><Link to={`/neet-cutoff/${s.slug}`} className="text-rise-dark font-semibold hover:underline">{cutoffTitleName(s)} cutoff {s.year} →</Link></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-xs text-ink/70 dark:text-paper/70 mt-2">From official 2026 counselling data (regular rounds). Marks are estimated from All India Rank using the NEET 2026 marks-vs-rank data; states that rank by state merit list show no marks. Special seats (PwD, management/NRI, minority) are not included.</p>
    </div>
  );
}
