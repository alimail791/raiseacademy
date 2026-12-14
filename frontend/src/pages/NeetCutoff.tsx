// NEET cutoff pages: /neet-cutoff (all states) and /neet-cutoff/<state>
// (every government MBBS college's closing rank, category-wise). Same data as
// the College Predictor; prerendered at build time by scripts/prerender.mjs.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import api from "../api/axios";
import { SITE_ORIGIN } from "../seo";
import { useInitialPracticeData, cutoffMeta, cutoffTitleName, type CutoffState } from "../practice/practiceData";
import NotFound from "./NotFound";
import { RegionalLinks } from "./RegionalPages";
import { LANGS, langsForState } from "../i18n/regional";
import UpdatedOn from "../components/UpdatedOn";
import { generalMarks } from "../components/StateCutoffTable";

const fmt = (n: number | undefined) => (n === undefined ? "—" : n.toLocaleString("en-IN"));
const catLabel = (c: string) => (c === "OPEN" ? "General (Open)" : c);
const unitOf = (c: CutoffState) => (c.rankType === "SCORE" ? "NEET marks" : c.rankType === "STATE" ? "state merit rank (SR)" : "All India Rank (AIR)");
const valueWord = (c: CutoffState) => (c.rankType === "SCORE" ? "lowest mark admitted" : "closing rank");

function setMeta(title: string, description: string, path: string) {
  const url = `${SITE_ORIGIN}${path}`;
  document.title = title;
  const set = (sel: string, attr: string, val: string, make: () => HTMLElement) => {
    let el = document.head.querySelector(sel) as HTMLElement | null;
    if (!el) { el = make(); document.head.appendChild(el); }
    el.setAttribute(attr, val);
  };
  const meta = (k: string, prop = false) => () => { const e = document.createElement("meta"); e.setAttribute(prop ? "property" : "name", k); return e; };
  set('meta[name="description"]', "content", description, meta("description"));
  set('meta[name="robots"]', "content", "index, follow", meta("robots"));
  set('meta[property="og:title"]', "content", title, meta("og:title", true));
  set('meta[property="og:url"]', "content", url, meta("og:url", true));
  set('link[rel="canonical"]', "href", url, () => { const l = document.createElement("link"); l.setAttribute("rel", "canonical"); return l; });
}

// Prerendered state pages carry only their own state's full table (other states
// as names), so anything else is fetched from the API.
export function useCutoffs(slug?: string): CutoffState[] | null | undefined {
  const initial = useInitialPracticeData();
  const has = (list?: CutoffState[]) => !!list && (slug ? !!list.find((s) => s.slug === slug)?.colleges.length : list.every((s) => s.colleges.length));
  const [states, setStates] = useState<CutoffState[] | null | undefined>(has(initial.cutoffs) ? initial.cutoffs : undefined);
  useEffect(() => {
    if (has(states || undefined)) return;
    let alive = true;
    api.get("/predictor/cutoff-pages").then((r) => alive && setStates(r.data.states || [])).catch(() => alive && setStates(null));
    return () => { alive = false; };
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps
  return states;
}

function PredictorCta() {
  return (
    <div className="my-8 rounded-2xl bg-ink text-paper p-6">
      <p className="font-display font-bold text-xl">Which colleges can you get with your rank?</p>
      <p className="text-sm text-paper/75 mt-2">Enter your NEET rank and category in the free College Predictor: All India Quota plus your state quota, Safe / Good chance / Borderline.</p>
      <Link to="/neet-college-predictor" className="mt-4 inline-flex items-center gap-2 bg-gold text-ink font-semibold px-6 py-3 rounded-full hover:bg-gold-dark">
        Open the College Predictor <ArrowRight size={16} />
      </Link>
    </div>
  );
}

function StateLinks({ states, current }: { states: CutoffState[]; current?: string }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-2 text-sm">
      {states.filter((s) => s.slug !== current).map((s) => (
        <li key={s.slug}><Link to={`/neet-cutoff/${s.slug}`} className="inline-block px-3 py-1.5 rounded-full border border-ink/15 dark:border-paper/20 hover:border-gold">{cutoffTitleName(s)}</Link></li>
      ))}
    </ul>
  );
}

export const NeetCutoffIndex = () => {
  const states = useCutoffs();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <RegionalLinks path="/neet-cutoff" langs={LANGS} />
      <p className="text-gold-deep dark:text-gold font-semibold uppercase tracking-widest text-sm">From official counselling data</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold mt-2">NEET Cutoff for Government MBBS: All India Quota & State-wise</h1>
      <UpdatedOn />
      <p className="text-ink/70 dark:text-paper/70 mt-3 text-lg">
        Closing ranks of every government MBBS college in the latest NEET counselling, category-wise, for the 15% All India Quota and each state's 85% quota. Pick your quota.
      </p>
      {states === undefined && <p className="mt-8 text-ink/70">Loading…</p>}
      {states === null && <p className="mt-8 text-ink/70">Couldn't load the cutoffs. Try the <Link to="/neet-college-predictor" className="underline font-semibold">College Predictor</Link>.</p>}
      {states && states.length > 0 && (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left border-b border-ink/15 dark:border-paper/20">
                <th className="py-2 pr-3">Quota</th><th className="py-2 pr-3">Govt MBBS colleges</th><th className="py-2 pr-3">General: last govt seat</th><th className="py-2">Ranked by</th>
              </tr>
            </thead>
            <tbody>
              {states.map((s) => {
                const open = s.categorySummary.find((x) => x.category === "OPEN");
                return (
                  <tr key={s.slug} className="border-b border-ink/5 dark:border-paper/10">
                    <td className="py-2 pr-3"><Link to={`/neet-cutoff/${s.slug}`} className="font-semibold text-rise-dark hover:underline">{cutoffTitleName(s)} cutoff {s.year}</Link></td>
                    <td className="py-2 pr-3">{s.colleges.length}</td>
                    <td className="py-2 pr-3">{fmt(open?.last)}</td>
                    <td className="py-2 text-ink/70 dark:text-paper/70">{unitOf(s)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <PredictorCta />
    </div>
  );
};

// Three state-specific questions, every number from the cutoff data (FAQPage markup on the page).
function cutoffFaqs(c: CutoffState, name: string): [string, string][] {
  const out: [string, string][] = [];
  const val = (v: number) => {
    if (c.rankType === "SCORE") return `${fmt(v)} marks`;
    const m = c.rankType === "AIR" ? generalMarks(c, v) : null;
    return `${c.rankType === "STATE" ? "state rank" : "All India Rank"} ${fmt(v)}${m ? ` (about ${m} marks)` : ""}`;
  };
  if (c.categorySummary.length) {
    out.push([
      `What was the NEET ${c.year} cutoff for government MBBS in ${name}?`,
      `In ${name} NEET ${c.year} counselling, the last government MBBS seat went at ${c.categorySummary.map((x) => `${val(x.last)} for ${catLabel(x.category)}`).join("; ")}. These are regular-round figures; seats for special groups are not included.`,
    ]);
  }
  const top = c.colleges[0];
  if (top && top.closing.OPEN !== undefined) {
    out.push([
      `Which is the most competitive government MBBS college in ${name}?`,
      `${top.college} closed at ${val(top.closing.OPEN)} for the General (Open) category in ${c.year}, the toughest of the ${c.colleges.length} government MBBS colleges in the list.`,
    ]);
  }
  out.push([
    c.code === "AIQ" ? "How is the All India Quota different from the state quota?" : `Is the ${name} cutoff the same as the All India Quota cutoff?`,
    c.code === "AIQ"
      ? "The All India Quota covers 15% of government MBBS seats in every state and is filled by MCC. The other 85% go through each state's own counselling, where the cutoff is often easier, especially for reserved categories."
      : `No. 85% of ${name}'s government MBBS seats are filled through ${name} state counselling, using the cutoffs on this page. The other 15% go through the All India Quota (MCC), which has its own, usually tougher, cutoff.`,
  ]);
  return out;
}

export const NeetCutoffState = () => {
  const { state = "" } = useParams();
  const states = useCutoffs(state);
  const c = states?.find((s) => s.slug === state);

  useEffect(() => {
    if (c) { const m = cutoffMeta(c); setMeta(m.title, m.description, `/neet-cutoff/${c.slug}`); }
  }, [c]);

  if (states === undefined) return <div className="max-w-3xl mx-auto px-4 py-20 text-ink/70">Loading…</div>;
  if (!c) return <NotFound />;

  const open = c.categorySummary.find((x) => x.category === "OPEN");
  const top = c.colleges[0];
  const name = cutoffTitleName(c);
  const higherIsHarder = c.rankType === "SCORE";
  // AIR lists: show approximate marks (from the NEET 2026 marks-vs-rank curve) next to the rank.
  const withMarks = c.rankType !== "STATE";
  const showMarksCol = c.rankType === "AIR";
  const faqs = cutoffFaqs(c, name);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <RegionalLinks path={`/neet-cutoff/${c.slug}`} langs={langsForState(c.slug)} />
      <nav className="text-sm text-ink/70 dark:text-paper/70">
        <Link to="/neet-cutoff" className="hover:underline">NEET cutoff</Link> › <span>{name}</span>
      </nav>
      <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight mt-3">{name} NEET Cutoff {c.year} for Government MBBS Colleges</h1>
      <UpdatedOn />
      <p className="text-ink/75 dark:text-paper/75 mt-3">
        In {name} NEET {c.year} counselling (up to round {c.round}), {c.colleges.length} government MBBS colleges filled seats. Cutoffs here are by {unitOf(c)}.
        {open && <> For the General (Open) category, the last government MBBS seat went at {c.rankType === "SCORE" ? "" : "rank "}<b>{fmt(open.last)}</b>{c.rankType === "SCORE" ? " marks" : ""}</>}
        {open && top && top.closing.OPEN !== undefined && <>, and the most competitive college, {top.college}, closed at <b>{fmt(top.closing.OPEN)}</b>{c.rankType === "SCORE" ? " marks" : ""}</>}.
      </p>

      {/* Quick answer: Search Console (Nov 2026) showed these pages at positions 5–7 with ~1% CTR
          for "<state> neet cut off 2026 for mbbs government college"; people want the number. */}
      <div className="mt-6 rounded-2xl bg-ink text-paper p-5">
        <p className="font-display font-bold text-lg">{name} NEET {c.year} cutoff at a glance: last government MBBS seat</p>
        <ul className="mt-2 space-y-1 text-sm">
          {c.categorySummary.map((x) => {
            const m = withMarks ? generalMarks(c, x.last) : null;
            return <li key={x.category}><b>{catLabel(x.category)}:</b> {c.rankType === "SCORE" ? `${fmt(x.last)} marks` : `rank ${fmt(x.last)}`}{m && c.rankType === "AIR" ? ` (about ${m} marks)` : ""}</li>;
          })}
        </ul>
      </div>

      <h2 className="font-display text-2xl font-bold mt-8">Category-wise cutoff for government MBBS</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b border-ink/15 dark:border-paper/20">
              <th className="py-2 pr-3">Category</th><th className="py-2 pr-3">Most competitive college</th><th className="py-2 pr-3">Last government seat</th>{showMarksCol && <th className="py-2 pr-3">About (marks)</th>}<th className="py-2">Colleges</th>
            </tr>
          </thead>
          <tbody>
            {c.categorySummary.map((x) => (
              <tr key={x.category} className="border-b border-ink/5 dark:border-paper/10">
                <td className="py-2 pr-3 font-semibold">{catLabel(x.category)}</td>
                <td className="py-2 pr-3">{fmt(x.toughest)}</td>
                <td className="py-2 pr-3">{fmt(x.last)}</td>
                {showMarksCol && <td className="py-2 pr-3">{generalMarks(c, x.last) ?? "—"}</td>}
                <td className="py-2">{x.colleges}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-ink/70 dark:text-paper/70 mt-2">{higherIsHarder ? "Higher marks = more competitive." : "Lower rank = more competitive."} Seats reserved for special groups (PwD, domicile-only, minority, management/NRI) are not included.</p>

      <h2 className="font-display text-2xl font-bold mt-10">{name} government MBBS colleges: {valueWord(c)} {c.year}</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b border-ink/15 dark:border-paper/20">
              <th className="py-2 pr-3">College</th>
              {c.categories.map((cat) => <th key={cat} className="py-2 pr-3 text-right whitespace-nowrap">{catLabel(cat)}</th>)}
            </tr>
          </thead>
          <tbody>
            {c.colleges.map((col) => (
              <tr key={col.college} className="border-b border-ink/5 dark:border-paper/10">
                <td className="py-2 pr-3">{col.college}{col.type && !/^government$/i.test(col.type) ? <span className="text-xs text-ink/70 dark:text-paper/70"> · {col.type}</span> : null}</td>
                {c.categories.map((cat) => <td key={cat} className="py-2 pr-3 text-right">{fmt(col.closing[cat])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(c.privateMbbs || c.govtBds) && (
        <section className="mt-10 space-y-2 text-ink/80 dark:text-paper/80">
          <h2 className="font-display text-2xl font-bold text-ink dark:text-paper">Private MBBS and BDS</h2>
          {c.privateMbbs && <p><b>Private MBBS (merit seats, General):</b> {c.privateMbbs.colleges} colleges, from {fmt(c.privateMbbs.toughest)} to {fmt(c.privateMbbs.last)}{c.rankType === "SCORE" ? " marks" : ""}. Fees are much higher than government colleges.</p>}
          {c.govtBds && <p><b>Government BDS (General):</b> {c.govtBds.colleges} colleges, from {fmt(c.govtBds.toughest)} to {fmt(c.govtBds.last)}{c.rankType === "SCORE" ? " marks" : ""}.</p>}
        </section>
      )}

      <PredictorCta />

      <section className="space-y-3 text-ink/80 dark:text-paper/80">
        <h2 className="font-display text-2xl font-bold text-ink dark:text-paper">How to read these cutoffs</h2>
        <p>The {valueWord(c)} is the {c.rankType === "SCORE" ? "lowest NEET mark" : "last rank"} that got a seat in that college and category in {c.year}, across the regular counselling rounds. If your {c.rankType === "SCORE" ? "mark is at or above" : "rank is at or better than"} a college's figure, you had a real chance there last year.</p>
        <p>Cutoffs move every year with the number of seats, new colleges and how hard the paper was, so use them as a guide, not a guarantee. Always check the official seat matrix and rules {c.code === "AIQ" || c.code === "DL" ? "on mcc.nic.in" : "on the state counselling website"} before choice filling. YNeet is not connected with MCC or any state counselling authority.</p>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold">{name} NEET cutoff: common questions</h2>
        <div className="mt-4 space-y-3">
          {faqs.map(([q, a]) => (
            <details key={q} className="rounded-2xl border border-ink/10 dark:border-paper/15 p-4">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 text-ink/75 dark:text-paper/75">{a}</p>
            </details>
          ))}
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org", "@type": "FAQPage",
            mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
          }).replace(/</g, "\\u003c"),
        }} />
      </section>

      {states && states.length > 1 && (
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold">NEET cutoff for other states</h2>
          <StateLinks states={states} current={c.slug} />
        </section>
      )}
    </div>
  );
};
