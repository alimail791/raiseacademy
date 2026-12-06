import { Link } from "react-router-dom";

// Links from every NEET question and chapter page to the pages that rank 4–10 in
// Google with many impressions (Search Console, Dec 2026), to help them into the top 3.
const LINKS: [string, string][] = [
  ["/neet-2027-updates", "NEET 2027 latest updates (official only)"],
  ["/neet-cutoff/tamil-nadu", "Tamil Nadu NEET cutoff 2026 for govt MBBS"],
  ["/neet-cutoff/rajasthan", "Rajasthan NEET cutoff 2026 for govt MBBS"],
  ["/neet-cutoff/all-india-quota", "All India Quota NEET cutoff 2026"],
  ["/neet-college-predictor", "NEET college predictor (free)"],
  ["/neet-chapter-wise-weightage", "NEET chapter-wise weightage"],
];

export default function NeetEssentials() {
  return (
    <section className="web-only mt-10 rounded-2xl border border-ink/10 dark:border-paper/15 p-5">
      <h2 className="font-display text-lg font-bold">NEET 2027: useful pages</h2>
      <ul className="mt-3 grid sm:grid-cols-2 gap-2 text-sm">
        {LINKS.map(([to, label]) => (
          <li key={to}><Link to={to} className="text-rise-dark font-semibold hover:underline">{label}</Link></li>
        ))}
      </ul>
    </section>
  );
}
