import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Building2, MessageCircle, ShieldCheck } from "lucide-react";
import api from "../api/axios";
import { payWithRazorpay, trackPurchase } from "../utils/razorpay";
import { isAppMode } from "../utils/appMode";
import { DEFAULT_PLANS, type Plan } from "../components/CounsellingPlans";

// www.yneet.in/neet-counselling-help — NEET counselling packages for students and parents
// (bought on the College Predictor, which needs the student's rank first) and a
// self-serve order form for institutes buying counselling for a whole batch.

const errMsg = (e: any, d: string) => e?.response?.data?.message || e?.message || d;

const NeetCounselling = () => {
  const [plans, setPlans] = useState<Plan[]>(DEFAULT_PLANS);
  const [inst, setInst] = useState({ pricePerSeat: 199, minSeats: 10 });
  const [f, setF] = useState({ name: "", contactName: "", phone: "", email: "", city: "", seats: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ code: string; seats: number } | null>(null);

  useEffect(() => {
    api.get("/predictor/meta").then((r) => {
      if (r.data.plans?.length) setPlans(r.data.plans);
      if (r.data.institute) { setInst(r.data.institute); setF((x) => ({ ...x, seats: x.seats || String(r.data.institute.minSeats) })); }
    }).catch(() => setF((x) => ({ ...x, seats: x.seats || "10" })));
  }, []);

  const seats = parseInt(f.seats, 10) || 0;
  const total = seats * inst.pricePerSeat;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  const order = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const o = await api.post("/predictor/institute/order", { ...f, seats });
      const r = await payWithRazorpay({ keyId: o.data.keyId, orderId: o.data.orderId, amount: o.data.amount, description: `NEET counselling for ${seats} students`, prefill: o.data.prefill });
      const v = await api.post("/predictor/institute/verify", { id: o.data.id, ...r });
      trackPurchase(o.data.rupees, "NEET counselling: institute");
      setDone({ code: v.data.code, seats: v.data.seats });
    } catch (err: any) {
      if (err?.message !== "cancelled") setError(errMsg(err, "Payment didn't go through."));
    } finally { setBusy(false); }
  };

  const input = "w-full px-4 py-3 rounded-xl border border-ink/20 dark:border-paper/25 bg-paper dark:bg-ink";

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
      <span className="inline-block text-xs font-bold uppercase tracking-wider bg-gold/20 text-ink dark:text-paper px-3 py-1 rounded-full">MCC · State quota · MBBS & BDS</span>
      <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight mt-4">NEET counselling help</h1>
      <p className="text-lg text-ink/70 dark:text-paper/70 mt-4 max-w-3xl">
        Choice filling, rounds, upgrades, documents and deadlines: counselling is where many students lose a better college. Get a clear choice-filling order from your rank, and someone to ask on WhatsApp at every round.
      </p>

      <h2 className="font-display text-2xl font-bold mt-10">For students and parents</h2>
      <div className="mt-4 grid md:grid-cols-3 gap-4">
        {plans.map((p) => (
          <div key={p.key} className={`rounded-2xl p-5 flex flex-col border-2 ${p.key === "mcc" ? "border-gold" : "border-ink/10 dark:border-paper/15"}`}>
            <p className="font-bold">{p.name}</p>
            <p className="font-display text-3xl font-bold mt-1">₹{p.price.toLocaleString("en-IN")}</p>
            <ul className="mt-3 space-y-2 text-sm flex-1">
              {p.includes.map((t) => <li key={t} className="flex gap-2"><Check size={16} className="shrink-0 mt-0.5 text-rise-dark" />{t}</li>)}
            </ul>
          </div>
        ))}
      </div>
      <Link to="/neet-college-predictor" className="mt-6 inline-flex items-center gap-2 bg-ink text-paper dark:bg-gold dark:text-ink font-bold px-6 py-3 rounded-full">
        Enter your NEET rank to start <ArrowRight size={16} />
      </Link>
      <p className="text-sm text-ink/70 dark:text-paper/70 mt-2">New to counselling? Read the free <Link to="/neet-counselling-2027" className="underline font-semibold">NEET counselling 2027 guide</Link>. Check your colleges free on the College Predictor first, then choose a plan there. Already have a plan? You pay only the difference to upgrade.</p>

      <div className="mt-12 rounded-3xl border border-ink/10 dark:border-paper/15 p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold flex items-center gap-2"><Building2 size={22} /> For coaching institutes and schools</h2>
        <p className="text-ink/70 dark:text-paper/70 mt-2">
          Give every student in your batch a choice-filling report, and get WhatsApp support for your coordinator through the MCC and state rounds. ₹{inst.pricePerSeat} per student, minimum {inst.minSeats} students. You get one code; each student enters it on the College Predictor.
        </p>
        {isAppMode() ? (
          <p className="mt-4 text-sm">Institutes can order on the website: www.yneet.in/neet-counselling-help</p>
        ) : done ? (
          <div className="mt-5 rounded-2xl bg-rise/10 border border-rise/30 p-5">
            <p className="font-bold">Payment received. Your students' code:</p>
            <p className="font-display text-4xl font-bold mt-2 tracking-wider">{done.code}</p>
            <p className="text-sm mt-2">{done.seats} seats. Students open www.yneet.in/neet-college-predictor, enter their rank, confirm their WhatsApp number and tap "My institute gave me a code". We've emailed you the code, and we'll message your coordinator on WhatsApp within 24 hours.</p>
          </div>
        ) : (
          <form onSubmit={order} className="mt-5 grid sm:grid-cols-2 gap-4">
            <label className="grid gap-1 text-sm font-semibold">Institute name<input required minLength={3} value={f.name} onChange={set("name")} className={input} /></label>
            <label className="grid gap-1 text-sm font-semibold">City<input value={f.city} onChange={set("city")} className={input} /></label>
            <label className="grid gap-1 text-sm font-semibold">Coordinator name<input value={f.contactName} onChange={set("contactName")} className={input} /></label>
            <label className="grid gap-1 text-sm font-semibold">Coordinator WhatsApp number<input required inputMode="numeric" value={f.phone} onChange={set("phone")} placeholder="10-digit number" className={input} /></label>
            <label className="grid gap-1 text-sm font-semibold">Email (we send the code here)<input type="email" value={f.email} onChange={set("email")} className={input} /></label>
            <label className="grid gap-1 text-sm font-semibold">Number of students<input required type="number" min={inst.minSeats} max={2000} value={f.seats} onChange={set("seats")} className={input} /></label>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
              <button disabled={busy || seats < inst.minSeats} className="inline-flex items-center gap-2 bg-ink text-paper dark:bg-gold dark:text-ink font-bold px-6 py-3 rounded-full disabled:opacity-60">
                {busy ? "Opening payment…" : <>Pay ₹{total.toLocaleString("en-IN")} <ArrowRight size={16} /></>}
              </button>
              <span className="text-xs text-ink/70 dark:text-paper/70 flex items-center gap-1"><ShieldCheck size={14} /> Razorpay: UPI, cards, net banking</span>
            </div>
            {error && <p className="sm:col-span-2 text-sm font-semibold text-red-600">{error}</p>}
          </form>
        )}
      </div>

      <p className="mt-8 text-sm text-ink/70 dark:text-paper/70 flex items-start gap-2">
        <MessageCircle size={16} className="shrink-0 mt-0.5" /> Questions before you buy? WhatsApp Raise Academy on 94434 24064. Our guidance is based on last year's official closing ranks; the final allotment always depends on MCC and state counselling.
      </p>
    </div>
  );
};

export default NeetCounselling;
