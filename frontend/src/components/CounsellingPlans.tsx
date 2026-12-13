import { useState } from "react";
import { Check, ArrowRight, ShieldCheck, KeyRound } from "lucide-react";
import api from "../api/axios";
import { payWithRazorpay, trackPurchase } from "../utils/razorpay";

// NEET counselling plans on the College Predictor: ₹299 report, ₹1,999 report +
// MCC round support, ₹4,999 complete (MCC + state). Upgrades pay the difference.
// Students from a partner institute can unlock the report with a seat code.

export type Plan = { key: "report" | "mcc" | "full"; name: string; price: number; includes: string[] };
export const DEFAULT_PLANS: Plan[] = [
  { key: "report", name: "Choice-filling report", price: 299, includes: ["Every college you can get, in the right choice-filling order", "AIQ and your home state, with closing ranks and seat types", "Printable PDF"] },
  { key: "mcc", name: "Report + MCC round support", price: 1999, includes: ["Everything in the report", "WhatsApp support through every MCC (All India Quota) round", "Help with registration, choice filling, upgrades and reporting"] },
  { key: "full", name: "Complete counselling", price: 4999, includes: ["Everything in MCC support", "WhatsApp support through your home-state rounds too", "Priority replies, documents checklist and round-by-round updates"] },
];
const RANK = { "": 0, report: 1, mcc: 2, full: 3 } as const;
const errMsg = (e: any, d: string) => e?.response?.data?.message || d;

export default function CounsellingPlans({ token, plan = "", plans = DEFAULT_PLANS, onDone }: {
  token: string; plan?: string; plans?: Plan[]; onDone: (plan: string) => void;
}) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [code, setCode] = useState("");
  const have = (plan || "") as keyof typeof RANK;
  const havePrice = plans.find((p) => p.key === have)?.price || 0;

  const buy = async (p: Plan) => {
    setBusy(p.key); setError("");
    try { (window as any).gtag?.("event", "counselling_plan_click", { plan: p.key }); } catch { /* analytics only */ }
    try {
      const o = await api.post("/predictor/report/order", { token, plan: p.key });
      if (!o.data.paid) {
        const r = await payWithRazorpay({ keyId: o.data.keyId, orderId: o.data.orderId, amount: o.data.amount, description: p.name, prefill: o.data.prefill });
        await api.post("/predictor/report/verify", { token, ...r });
        trackPurchase(o.data.rupees || p.price, `NEET counselling: ${p.name}`);
      }
      onDone(p.key);
    } catch (e: any) {
      if (e?.message !== "cancelled") setError(errMsg(e, e?.message || "Payment didn't go through."));
    } finally { setBusy(""); }
  };

  const redeem = async () => {
    setBusy("code"); setError("");
    try { await api.post("/predictor/report/redeem", { token, code }); onDone("report"); }
    catch (e) { setError(errMsg(e, "Couldn't use that code.")); }
    finally { setBusy(""); }
  };

  return (
    <div className="mt-8 rounded-3xl bg-gold/15 border border-gold/40 p-6 sm:p-8">
      <p className="font-display text-2xl font-bold">NEET counselling: get the right college, not just a list</p>
      <p className="text-sm text-ink/70 dark:text-paper/70 mt-2">
        One wrong choice order can cost you a better college. Pick the help you need. If you already have a plan, you pay only the difference to upgrade.
      </p>
      <div className="mt-5 grid md:grid-cols-3 gap-4">
        {plans.map((p) => {
          const owned = RANK[have] >= RANK[p.key];
          const pay = Math.max(0, p.price - havePrice);
          return (
            <div key={p.key} className={`rounded-2xl p-5 flex flex-col bg-paper dark:bg-ink border-2 ${p.key === "mcc" ? "border-gold" : "border-ink/10 dark:border-paper/15"}`}>
              {p.key === "mcc" && <span className="self-start text-[11px] font-bold uppercase tracking-wider bg-gold text-ink px-2 py-0.5 rounded-full mb-2">Most chosen</span>}
              <p className="font-bold">{p.name}</p>
              <p className="font-display text-3xl font-bold mt-1">₹{p.price.toLocaleString("en-IN")}</p>
              <ul className="mt-3 space-y-2 text-sm flex-1">
                {p.includes.map((t) => <li key={t} className="flex gap-2"><Check size={16} className="shrink-0 mt-0.5 text-rise-dark" />{t}</li>)}
              </ul>
              {owned ? (
                <span className="mt-4 text-sm font-bold text-rise-dark">✓ {have === p.key ? "Your plan" : "Included"}</span>
              ) : (
                <button onClick={() => buy(p)} disabled={!!busy} className="mt-4 inline-flex justify-center items-center gap-2 bg-ink text-paper dark:bg-gold dark:text-ink font-bold px-5 py-3 rounded-full disabled:opacity-60">
                  {busy === p.key ? "Opening payment…" : <>{have ? `Upgrade for ₹${pay.toLocaleString("en-IN")}` : `Get it for ₹${p.price.toLocaleString("en-IN")}`} <ArrowRight size={16} /></>}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {(have === "mcc" || have === "full") && (
        <p className="mt-4 text-sm rounded-2xl bg-rise/10 border border-rise/30 px-4 py-3">
          You're on {plans.find((p) => p.key === have)?.name}. We'll message you on WhatsApp from <b>94434 24064</b> (Raise Academy) within 24 hours. Save the number so you don't miss round updates.
        </p>
      )}
      {!have && (
        showCode ? (
          <div className="mt-4 flex flex-wrap gap-2 items-center">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Institute code, e.g. RA-7KQ2M9" aria-label="Institute code"
              className="flex-1 min-w-[200px] px-4 py-3 rounded-full border border-ink/20 dark:border-paper/25 bg-paper dark:bg-ink" />
            <button onClick={redeem} disabled={busy === "code" || code.length < 5} className="px-5 py-3 rounded-full font-bold border-2 border-ink dark:border-paper disabled:opacity-50">{busy === "code" ? "Checking…" : "Unlock report"}</button>
          </div>
        ) : (
          <button onClick={() => setShowCode(true)} className="mt-4 text-sm font-semibold underline inline-flex items-center gap-1"><KeyRound size={14} /> My institute gave me a code</button>
        )
      )}
      {error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
      <p className="text-xs text-ink/70 dark:text-paper/70 mt-3 flex items-center gap-1"><ShieldCheck size={14} /> One-time payment via Razorpay (UPI, cards, net banking). Guidance only: final allotment depends on official counselling.</p>
    </div>
  );
}
