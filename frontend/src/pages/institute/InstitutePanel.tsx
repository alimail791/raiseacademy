import { useEffect, useState, FormEvent, ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Upload, Download, UserPlus, Trash2, Mail, LogOut, KeyRound, Users, MessageCircle, X, Gift, Copy } from "lucide-react";
import instituteApi, { INST_TOKEN, parseCsv } from "../../api/instituteApi";
import InstituteProgress from "./InstituteProgress";
import InstituteAllIndia from "./InstituteAllIndia";
import InstituteCareer from "./InstituteCareer";
import { payWithRazorpay, trackPurchase } from "../../utils/razorpay";
import { SITE } from "../../utils/siteInfo";

interface Institute {
  name: string; email: string; seats: number; seatsUsed: number; seatsLeft: number;
  startDate: string; endDate: string; status: string; live: boolean; billing?: "yearly" | "monthly" | "pilot";
  referralCode?: string; referralCredits?: number;
}
const MONTHLY_PLANS = [{ seats: 20, price: 3999 }, { seats: 50, price: 8999 }, { seats: 100, price: 14999 }];
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
interface Student { id: string; fullName: string; email: string; phone: string; gender: string; currentClass?: string; createdAt: string; parentEmail?: string; parentPhone?: string; }
interface Result { row: number; email: string; ok: boolean; message?: string; password?: string; emailed?: boolean; linked?: boolean; }
interface NewStudent { fullName: string; email: string; phone: string; gender: string; currentClass: string; parentEmail?: string; parentPhone?: string; }

const empty: NewStudent = { fullName: "", email: "", phone: "", gender: "", currentClass: "", parentEmail: "", parentPhone: "" };
const CLASSES = ["6", "7", "8", "9", "10", "11", "12", "Dropper"];
const fmt = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const input = "w-full rounded-lg border border-ink/15 px-3 py-2 text-sm focus:border-gold outline-none bg-white";

const InstitutePanel = () => {
  const navigate = useNavigate();
  const [inst, setInst] = useState<Institute | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [form, setForm] = useState<NewStudent>(empty);
  const [csvRows, setCsvRows] = useState<NewStudent[]>([]);
  const [csvName, setCsvName] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [search, setSearch] = useState("");
  const [pw, setPw] = useState({ open: false, current: "", next: "" });
  const [tab, setTab] = useState<"progress" | "allindia" | "career" | "manage" | null>(null);
  // Login details shown on screen after add / resend / set password, so the
  // institute can share them on WhatsApp even if the email lands in spam.
  const [renewOpen, setRenewOpen] = useState(false);
  const [renewMonths, setRenewMonths] = useState(1);
  const [referral, setReferral] = useState<{ code: string; link: string; credits: number; referred: { name: string; city: string; joined: string }[] } | null>(null);
  const [paying, setPaying] = useState(false);
  const [parentFor, setParentFor] = useState<{ student: Student; email: string; phone: string } | null>(null);
  const [savingParent, setSavingParent] = useState(false);
  const [logins, setLogins] = useState<{ name: string; email: string; phone: string; password: string; emailed?: boolean }[]>([]);

  const load = async () => {
    try {
      const [me, list] = await Promise.all([instituteApi.get("/me"), instituteApi.get("/students")]);
      setInst(me.data.institute);
      instituteApi.get("/referral").then((r) => setReferral(r.data)).catch(() => {});
      setStudents(list.data.students);
    } catch (err: any) {
      if (err?.response?.status === 401) { localStorage.removeItem(INST_TOKEN); navigate("/institute/login", { replace: true }); }
      else toast.error("Could not load your panel");
    }
  };

  useEffect(() => {
    if (!localStorage.getItem(INST_TOKEN)) { navigate("/institute/login", { replace: true }); return; }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = async (rows: NewStudent[]) => {
    setBusy(true);
    setResults(null);
    try {
      const { data } = await instituteApi.post("/students", { students: rows });
      setResults(data.results);
      const fresh = (data.results as Result[]).filter((r) => r.ok && r.password).map((r) => {
        const row = rows[r.row - 1] || ({} as NewStudent);
        return { name: row.fullName || r.email, email: r.email, phone: row.phone || "", password: r.password as string, emailed: r.emailed };
      });
      if (fresh.length) setLogins((l) => [...fresh, ...l]);
      if (data.added) toast.success(`${data.added} student${data.added > 1 ? "s" : ""} added. Login details sent by email.`);
      if (data.failed) toast.error(`${data.failed} could not be added — see below.`);
      await load();
      return data.failed === 0;
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Could not add students");
      return false;
    } finally { setBusy(false); }
  };

  const addOne = async (e: FormEvent) => {
    e.preventDefault();
    if (await add([form])) setForm(empty);
  };

  const onCsv = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    file.text().then((text) => {
      const rows = parseCsv(text).map((r) => ({
        fullName: r.fullname || r.name || r.studentname || "",
        email: r.email || r.emailid || "",
        phone: r.phone || r.mobile || r.phonenumber || r.mobilenumber || "",
        gender: r.gender || "",
        currentClass: r.class || r.currentclass || r.standard || "",
        parentEmail: r.parentemail || r.parentsemail || r.fatheremail || r.motheremail || "",
        parentPhone: r.parentphone || r.parentwhatsapp || r.parentmobile || r.parentsphone || r.fatherphone || r.motherphone || "",
      })).filter((r) => r.fullName || r.email);
      if (!rows.length) { toast.error("No students found. Use the template's column names."); return; }
      setCsvRows(rows);
      setCsvName(file.name);
    });
  };

  const template = () => {
    const csv = "fullName,email,phone,gender,class,parentEmail,parentPhone\r\nPriya S,priya@example.com,9876543210,Female,12,priya.parent@example.com,9876543211\r\nArun K,arun@example.com,9876500000,Male,Dropper,,9876500001\r\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "yneet_students_template.csv";
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };

  const remove = async (s: Student) => {
    if (!window.confirm(`Remove ${s.fullName}? Their YNeet access ends now and the seat becomes free for another student.`)) return;
    try { await instituteApi.delete(`/students/${s.id}`); toast.success("Removed. Seat is free."); load(); }
    catch (err: any) { toast.error(err?.response?.data?.message || "Could not remove"); }
  };

  const resend = async (s: Student) => {
    if (!window.confirm(`Send ${s.fullName} a new password by email? Their old password will stop working.`)) return;
    try {
      const { data } = await instituteApi.post(`/students/${s.id}/resend`);
      toast.success(data.emailed ? "New login sent by email. Also shown below to share on WhatsApp." : "Email couldn't be sent. Share the login shown below.");
      setLogins((l) => [{ name: s.fullName, email: s.email, phone: s.phone, password: data.password, emailed: data.emailed }, ...l.filter((x) => x.email !== s.email)]);
    } catch (err: any) { toast.error(err?.response?.data?.message || "Could not resend"); }
  };

  const renew = async (seats: number) => {
    setPaying(true);
    try {
      const { data } = await instituteApi.post("/billing/order", { seats, months: renewMonths });
      const paid = await payWithRazorpay({ keyId: data.keyId, orderId: data.orderId, amount: data.amount, description: `Institute plan · ${seats} students · ${renewMonths} month${renewMonths > 1 ? "s" : ""}`, prefill: data.prefill });
      const { data: done } = await instituteApi.post("/billing/verify", paid);
      setInst(done.institute);
      trackPurchase(data.price, `Institute ${seats} × ${renewMonths}m (renewal)`);
      toast.success(`Renewed! Valid till ${fmt(done.institute.endDate)}.`);
      setRenewOpen(false);
      load();
      instituteApi.get("/referral").then((r) => setReferral(r.data)).catch(() => {});
    } catch (err: any) {
      if (err?.message === "cancelled") toast("Payment cancelled.");
      else toast.error(err?.response?.data?.message || err?.message || "Payment failed");
    } finally { setPaying(false); }
  };

  const saveParent = async (e: FormEvent) => {
    e.preventDefault();
    if (!parentFor) return;
    setSavingParent(true);
    try {
      const { data } = await instituteApi.put(`/students/${parentFor.student.id}/parent`, { parentEmail: parentFor.email, parentPhone: parentFor.phone });
      toast.success(data.firstReportSent ? "Saved. This week's report has been emailed to the parent." : data.parentEmail || data.parentPhone ? "Saved. Weekly reports will go to the parent." : "Parent contact removed.");
      setParentFor(null);
      load();
    } catch (err: any) { toast.error(err?.response?.data?.message || "Could not save"); }
    setSavingParent(false);
  };

  // One tap: open WhatsApp with this week's report for the parent.
  const shareReport = async (s: Student) => {
    const win = window.open("", "_blank");
    try {
      const { data } = await instituteApi.get(`/students/${s.id}/parent-report`);
      const d = String(data.parentPhone || s.parentPhone || "").replace(/\D/g, "");
      const url = `https://wa.me/${d.length === 10 ? "91" + d : d}?text=${encodeURIComponent(data.text)}`;
      if (win) win.location.href = url; else window.location.href = url;
    } catch (err: any) { win?.close(); toast.error(err?.response?.data?.message || "Could not build the report"); }
  };

  const setStudentPassword = async (s: Student) => {
    const pwd = window.prompt(`Set a new password for ${s.fullName} (at least 6 characters):`);
    if (pwd === null) return;
    if (pwd.trim().length < 6) { toast.error("Password must be at least 6 characters"); return; }
    try {
      await instituteApi.post(`/students/${s.id}/password`, { newPassword: pwd.trim() });
      toast.success("Password changed. Share it with the student.");
      setLogins((l) => [{ name: s.fullName, email: s.email, phone: s.phone, password: pwd.trim() }, ...l.filter((x) => x.email !== s.email)]);
    } catch (err: any) { toast.error(err?.response?.data?.message || "Could not change password"); }
  };

  const loginText = (x: { name: string; email: string; password: string }) =>
    `Hi ${x.name.split(" ")[0]}, your YNeet login from ${inst?.name || "your institute"}:\n\nLogin: www.yneet.in/login\nEmail: ${x.email}\nPassword: ${x.password}\n\nAfter logging in, tap "Open YNeet" to start your mock tests and practice.`;
  const waShare = (x: { name: string; email: string; phone: string; password: string }) => {
    const d = String(x.phone || "").replace(/\D/g, "");
    const num = d.length === 10 ? `91${d}` : d;
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(loginText(x))}`, "_blank", "noopener");
  };
  const copyLogin = async (x: { name: string; email: string; password: string }) => {
    try { await navigator.clipboard.writeText(loginText(x)); toast.success("Copied"); } catch { window.prompt("Copy this:", loginText(x)); }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await instituteApi.post("/change-password", { currentPassword: pw.current, newPassword: pw.next });
      toast.success("Password changed.");
      setPw({ open: false, current: "", next: "" });
    } catch (err: any) { toast.error(err?.response?.data?.message || "Could not change password"); }
  };

  const logout = () => { localStorage.removeItem(INST_TOKEN); navigate("/institute/login"); };

  if (!inst) {
    return <div className="min-h-[60vh] flex items-center justify-center"><div className="h-8 w-8 border-4 border-gold border-t-transparent rounded-full animate-spin" /></div>;
  }

  // Open on Progress once there are students to report on, otherwise on Manage.
  const activeTab = tab || (students.length ? "progress" : "manage");
  const pct = Math.min(100, Math.round((inst.seatsUsed / inst.seats) * 100));
  const daysLeft = Math.ceil((new Date(inst.endDate).getTime() - Date.now()) / 86400000);
  const shown = students.filter((s) => !search || `${s.fullName} ${s.email} ${s.phone}`.toLowerCase().includes(search.toLowerCase()));
  const failures = (results || []).filter((r) => !r.ok);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-ink/40 font-semibold">Institute panel</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{inst.name}</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setPw({ ...pw, open: !pw.open })} className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-full border border-ink/15 hover:bg-ink/5"><KeyRound size={15} /> Password</button>
          <button onClick={logout} className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-full border border-ink/15 hover:bg-ink/5"><LogOut size={15} /> Logout</button>
        </div>
      </div>

      {pw.open && (
        <form onSubmit={changePassword} className="bg-white rounded-2xl border border-ink/10 p-5 grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
          <div><label className="text-xs font-medium">Current password</label><input type="password" required className={input} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
          <div><label className="text-xs font-medium">New password (6+ characters)</label><input type="password" required minLength={6} className={input} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
          <button className="bg-ink text-paper text-sm font-semibold px-5 py-2 rounded-full">Save</button>
        </form>
      )}

      {!inst.live && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm flex flex-wrap items-center gap-3 justify-between">
          <span>{inst.status === "suspended" ? "Your institute account is suspended." : `Your plan ended on ${fmt(inst.endDate)}.`} Students can't use YNeet until it's renewed.</span>
          {(inst.billing === "monthly" || inst.billing === "pilot") && inst.status !== "suspended"
            ? <button onClick={() => setRenewOpen(true)} className="bg-red-700 text-white font-semibold px-4 py-1.5 rounded-full">{inst.billing === "pilot" ? "Choose a plan" : "Renew now"}</button>
            : <a href={`https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(`Hi YNeet, I'd like to renew the plan for ${inst.name}.`)}`} target="_blank" rel="noreferrer" className="underline font-semibold">Contact YNeet on WhatsApp</a>}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-ink/10 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          <span className="font-semibold">{inst.billing === "pilot" ? "Free pilot" : inst.billing === "monthly" ? "Monthly plan" : "Yearly pack"}</span>
          <span className="text-ink/70"> · {inst.seats} students · {inst.live ? `valid till ${fmt(inst.endDate)}` : `ended ${fmt(inst.endDate)}`}</span>
          {inst.live && inst.billing !== "yearly" && Math.ceil((new Date(inst.endDate).getTime() - Date.now()) / 86400000) <= 5 && <span className="ml-2 text-xs font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">Ends soon</span>}
        </div>
        {inst.billing === "monthly" && <button onClick={() => { setRenewMonths(1); setRenewOpen(true); }} className="text-sm font-semibold bg-gold text-ink px-4 py-2 rounded-full hover:bg-gold-dark">Renew / change plan</button>}
        {inst.billing === "pilot" && <button onClick={() => { setRenewMonths(1); setRenewOpen(true); }} className="text-sm font-semibold bg-gold text-ink px-4 py-2 rounded-full hover:bg-gold-dark">Choose a plan</button>}
      </div>

      {renewOpen && (
        <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4" onClick={() => !paying && setRenewOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-6 w-full max-w-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-bold">Renew your plan</h3>
                <p className="text-sm text-ink/70">{inst.live ? `Adds ${renewMonths} month${renewMonths > 1 ? "s" : ""} after ${fmt(inst.endDate)}.` : "Starts today."} You can also change your plan size.</p>
              </div>
              <button disabled={paying} onClick={() => setRenewOpen(false)} className="p-1 rounded hover:bg-ink/5"><X size={18} /></button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold mr-1">Months:</span>
              <button type="button" onClick={() => setRenewMonths((m) => Math.max(1, m - 1))} className="w-8 h-8 rounded-full border border-ink/20 font-bold">−</button>
              <span className="w-10 text-center font-semibold">{renewMonths}</span>
              <button type="button" onClick={() => setRenewMonths((m) => Math.min(12, m + 1))} className="w-8 h-8 rounded-full border border-ink/20 font-bold">+</button>
              {[1, 3, 6, 12].map((m) => <button type="button" key={m} onClick={() => setRenewMonths(m)} className={`text-xs px-2.5 py-1 rounded-full border ${renewMonths === m ? "bg-ink text-paper border-ink" : "border-ink/15"}`}>{m}m</button>)}
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              {MONTHLY_PLANS.map((p) => {
                const tooSmall = p.seats < inst.seatsUsed;
                const current = p.seats === inst.seats;
                const credit = (referral?.credits ?? inst.referralCredits ?? 0) > 0;
                const list = p.price * renewMonths;
                const pay = credit ? list - (p.price - Math.round(p.price * 0.6)) : list;
                return (
                  <button key={p.seats} disabled={paying || tooSmall} onClick={() => renew(p.seats)}
                    className={`text-left p-4 rounded-xl border-2 ${current ? "border-gold bg-gold-light/40" : "border-ink/10"} ${tooSmall ? "opacity-40 cursor-not-allowed" : "hover:border-gold"}`}>
                    <p className="text-sm font-semibold text-ink/70">{p.seats} students{current && " · current"}</p>
                    <p className="font-display text-2xl font-bold mt-1">{inr(pay)}{credit && <span className="block text-sm font-medium text-ink/40 line-through">{inr(list)}</span>}</p>
                    <p className="text-xs text-ink/70">{inr(p.price)} × {renewMonths} month{renewMonths > 1 ? "s" : ""}</p>
                    {credit && <p className="text-xs font-semibold text-rise-dark">Referral: 40% off one month</p>}
                    <p className="text-xs text-ink/70 mt-1">{tooSmall ? `You have ${inst.seatsUsed} students` : paying ? "Opening payment…" : "Pay & renew"}</p>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-ink/70">Secure payment by UPI, card or net banking via Razorpay. A receipt is emailed to {inst.email}.</p>
          </div>
        </div>
      )}

      {referral && (
        <div className="rounded-2xl border border-gold/50 bg-gold-light/30 px-5 py-4 flex flex-wrap items-center gap-4 justify-between">
          <div className="flex items-start gap-3 min-w-[240px] flex-1">
            <Gift className="text-gold-deep dark:text-gold shrink-0 mt-0.5" size={22} />
            <div className="text-sm">
              <p className="font-semibold">Refer &amp; earn 40% off</p>
              <p className="text-ink/70">Another coaching centre buys YNeet with your link → you get <b>40% off your next purchase</b>. Refer more, save on more renewals.</p>
              <p className="text-xs text-ink/70 mt-1">
                Your code <b className="text-ink">{referral.code}</b> · {referral.referred.length} joined · <b className="text-rise-dark">{referral.credits} discount{referral.credits === 1 ? "" : "s"} available</b>
                {referral.referred.length > 0 && <> · {referral.referred.slice(0, 3).map((r) => r.name).join(", ")}{referral.referred.length > 3 ? "…" : ""}</>}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={async () => { try { await navigator.clipboard.writeText(referral.link); toast.success("Link copied"); } catch { window.prompt("Copy your link:", referral.link); } }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-full border border-ink/15 bg-white hover:bg-ink/5"><Copy size={15} /> Copy link</button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`Hi! We use YNeet at ${inst.name} for our NEET students — full mock tests, PYQs 2016–2026, instant analysis, weekly parent reports and a live progress panel for the institute. Have a look: ${referral.link}`)}`}
              target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-full bg-[#25D366] text-white"><MessageCircle size={15} /> Share on WhatsApp</a>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-1 p-1 bg-ink/5 rounded-full w-fit max-w-full">
        {([["progress", "📊 Student progress"], ["allindia", "🏆 All-India Mock"], ["career", "🧭 Career test"], ["manage", "👥 Manage students"]] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${activeTab === k ? "bg-white shadow text-ink" : "text-ink/70 hover:text-ink"}`}>
            {label}
          </button>
        ))}
      </div>

      {activeTab === "progress" && <InstituteProgress onAddStudents={() => setTab("manage")} />}
      {activeTab === "allindia" && <InstituteAllIndia instituteName={inst?.name || "our institute"} />}
      {activeTab === "career" && <InstituteCareer instituteName={inst?.name || "our institute"} />}

      {activeTab === "manage" && (<>
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-ink/10 p-5 sm:col-span-2">
          <div className="flex justify-between text-sm"><span className="font-semibold">Seats used</span><span>{inst.seatsUsed} of {inst.seats}</span></div>
          <div className="mt-3 h-3 rounded-full bg-ink/10 overflow-hidden"><div className="h-full bg-gold" style={{ width: `${pct}%` }} /></div>
          <p className="mt-2 text-sm text-ink/70">{inst.seatsLeft} seat{inst.seatsLeft === 1 ? "" : "s"} left. Removing a student frees their seat. <b className="text-rise-dark">Class 6–8 students are free — they don't use a seat.</b></p>
        </div>
        <div className="bg-white rounded-2xl border border-ink/10 p-5">
          <p className="text-sm font-semibold">Valid till</p>
          <p className="font-display text-2xl font-bold mt-1">{fmt(inst.endDate)}</p>
          <p className="text-sm text-ink/70">{inst.live ? `${daysLeft} days left` : "Not active"}</p>
        </div>
      </div>

      {inst.live && inst.seatsLeft > 0 && (
        <div className="grid lg:grid-cols-2 gap-4">
          <form onSubmit={addOne} className="bg-white rounded-2xl border border-ink/10 p-5 space-y-3">
            <h2 className="font-semibold flex items-center gap-2"><UserPlus size={18} /> Add a student</h2>
            <input required placeholder="Full name" className={input} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <input required type="email" placeholder="Email" className={input} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <input required placeholder="Phone" className={input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <select required className={input} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="">Gender</option><option>Male</option><option>Female</option><option>Other</option>
              </select>
              <select required className={input} value={form.currentClass} onChange={(e) => setForm({ ...form, currentClass: e.target.value })}>
                <option value="">Class</option>{CLASSES.map((c) => <option key={c} value={c}>{c === "Dropper" ? c : `Class ${c}`}</option>)}
              </select>
            </div>
            <p className="text-xs font-semibold text-ink/70 pt-1">Parent (optional) — gets a weekly progress report</p>
            <div className="grid grid-cols-2 gap-3">
              <input type="email" placeholder="Parent email" className={input} value={form.parentEmail} onChange={(e) => setForm({ ...form, parentEmail: e.target.value })} />
              <input type="tel" placeholder="Parent WhatsApp no." className={input} value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} />
            </div>
            <button disabled={busy} className="w-full bg-gold text-ink font-semibold py-2.5 rounded-full hover:bg-gold-dark disabled:opacity-60">{busy ? "Adding..." : "Add student"}</button>
            <p className="text-xs text-ink/70">The student gets their login by email. If they already have a YNeet account, it's linked and they keep their password.</p>
          </form>

          <div className="bg-white rounded-2xl border border-ink/10 p-5 space-y-3">
            <h2 className="font-semibold flex items-center gap-2"><Upload size={18} /> Add many (CSV / Excel)</h2>
            <p className="text-sm text-ink/70">Columns: <b>fullName, email, phone, gender, class</b>, and optional <b>parentEmail, parentPhone</b> for weekly parent reports. In Excel use File → Save As → CSV.</p>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer flex items-center gap-1.5 text-sm font-semibold bg-ink text-paper px-4 py-2 rounded-full">
                <Upload size={15} /> Choose CSV<input type="file" accept=".csv,text/csv" className="hidden" onChange={onCsv} />
              </label>
              <button onClick={template} className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-full border border-ink/15 hover:bg-ink/5"><Download size={15} /> Template</button>
            </div>
            {csvRows.length > 0 && (
              <div className="rounded-lg bg-ink/5 p-3 text-sm space-y-2">
                <p><b>{csvName}</b>: {csvRows.length} students found.{csvRows.length > inst.seatsLeft && <span className="text-red-700"> Only {inst.seatsLeft} seats left, so the first {inst.seatsLeft} will be added.</span>}</p>
                <div className="flex gap-2">
                  <button disabled={busy} onClick={async () => { await add(csvRows); setCsvRows([]); setCsvName(""); }} className="bg-gold text-ink font-semibold px-4 py-1.5 rounded-full disabled:opacity-60">{busy ? "Adding..." : `Add ${Math.min(csvRows.length, inst.seatsLeft)} students`}</button>
                  <button onClick={() => { setCsvRows([]); setCsvName(""); }} className="px-4 py-1.5 rounded-full border border-ink/15">Cancel</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {logins.length > 0 && (
        <div className="bg-white rounded-2xl border border-gold/60 p-5 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">Student login details</p>
              <p className="text-ink/70 text-xs mt-0.5">Emails can land in spam, so share these on WhatsApp too. Shown only now — note them down if needed.</p>
            </div>
            <button onClick={() => setLogins([])} className="text-xs text-ink/70 hover:text-ink">Clear</button>
          </div>
          <ul className="mt-3 divide-y divide-ink/5">
            {logins.map((x) => (
              <li key={x.email} className="py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 justify-between">
                <div>
                  <p className="font-medium">{x.name} <span className="text-ink/70 font-normal">· {x.email}</span></p>
                  <p className="text-xs text-ink/70">Password: <code className="bg-ink/5 px-1.5 py-0.5 rounded text-ink">{x.password}</code>{x.emailed === false && <span className="text-red-700"> · email not sent</span>}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => copyLogin(x)} className="text-xs font-semibold px-3 py-1.5 rounded-full border border-ink/15 hover:bg-ink/5">Copy</button>
                  <button onClick={() => waShare(x)} className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[#25D366] text-white">WhatsApp</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {failures.length > 0 && (
        <div className="bg-white rounded-2xl border border-ink/10 p-5 text-sm">
          <p className="font-semibold text-red-700">Not added:</p>
          <ul className="mt-1 space-y-0.5">{failures.map((r) => <li key={`${r.row}-${r.email}`}>Row {r.row}{r.email ? ` (${r.email})` : ""}: {r.message}</li>)}</ul>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-ink/10">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3">
          <h2 className="font-semibold">Your students ({students.length})</h2>
          <input placeholder="Search name, email, phone" className={`${input} max-w-xs`} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm whitespace-nowrap">
            <thead className="bg-ink/5 text-left">
              <tr><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5">Email</th><th className="px-4 py-2.5">Phone</th><th className="px-4 py-2.5">Class</th><th className="px-4 py-2.5">Parent (weekly report)</th><th className="px-4 py-2.5">Joined</th><th className="px-4 py-2.5"></th></tr>
            </thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-ink/70">{students.length ? "No match." : "No students yet. Add your first student above."}</td></tr>}
              {shown.map((s) => (
                <tr key={s.id} className="border-t border-ink/5">
                  <td className="px-4 py-2.5 font-medium">{s.fullName}</td>
                  <td className="px-4 py-2.5">{s.email}</td>
                  <td className="px-4 py-2.5">{s.phone}</td>
                  <td className="px-4 py-2.5">{s.currentClass || "—"}</td>
                  <td className="px-4 py-2.5">
                    <button onClick={() => setParentFor({ student: s, email: s.parentEmail || "", phone: s.parentPhone || "" })} className="text-left hover:underline">
                      {s.parentEmail || s.parentPhone ? (
                        <span className="text-xs leading-tight block">{s.parentEmail && <span className="block">✉️ {s.parentEmail}</span>}{s.parentPhone && <span className="block">📱 {s.parentPhone}</span>}</span>
                      ) : <span className="text-xs font-semibold text-rise-dark">+ Add parent</span>}
                    </button>
                  </td>
                  <td className="px-4 py-2.5">{fmt(s.createdAt)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={() => setStudentPassword(s)} title="Set a new password" className="p-1.5 rounded hover:bg-ink/5"><KeyRound size={16} /></button>
                    <button onClick={() => resend(s)} title="Send new login by email" className="p-1.5 rounded hover:bg-ink/5"><Mail size={16} /></button>
                    <button onClick={() => remove(s)} title="Remove and free seat" className="p-1.5 rounded hover:bg-red-50 text-red-700"><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      </>)}

      {parentFor && (
        <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4" onClick={() => setParentFor(null)}>
          <form onSubmit={saveParent} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold flex items-center gap-2"><Users size={18} /> Parent of {parentFor.student.fullName}</h3>
                <p className="text-xs text-ink/70 mt-1">Every week the parent gets the progress report: days studied, tests, scores and chapters to practise.</p>
              </div>
              <button type="button" onClick={() => setParentFor(null)} className="p-1 rounded hover:bg-ink/5"><X size={18} /></button>
            </div>
            <div><label className="text-xs font-medium">Parent email (weekly email report)</label><input type="email" className={input} value={parentFor.email} onChange={(e) => setParentFor({ ...parentFor, email: e.target.value })} placeholder="parent@example.com" /></div>
            <div><label className="text-xs font-medium">Parent WhatsApp number (weekly WhatsApp report)</label><input type="tel" className={input} value={parentFor.phone} onChange={(e) => setParentFor({ ...parentFor, phone: e.target.value })} placeholder="10-digit number" /></div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button disabled={savingParent} className="bg-gold text-ink font-semibold px-5 py-2 rounded-full disabled:opacity-60">{savingParent ? "Saving..." : "Save"}</button>
              {parentFor.student.parentPhone && (
                <button type="button" onClick={() => shareReport(parentFor.student)} className="inline-flex items-center gap-1.5 bg-[#25D366] text-white font-semibold px-4 py-2 rounded-full"><MessageCircle size={15} /> Send this week's report now</button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default InstitutePanel;
