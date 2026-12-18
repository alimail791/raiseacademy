import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Gift } from "lucide-react";
import Counter from "../components/Counter";
import FeaturedShortsSection from "../components/FeaturedShortsSection";
import ConceptMapSection from "../components/ConceptMapSection";
import SprintSection from "../components/SprintSection";
import { FeatureGroups, CompareTable, ParentReportSection } from "../components/YNeetSales";
import { gamesLink } from "../utils/siteInfo";
import PredictorPromo from "../components/PredictorPromo";
import QuizShortsSection from "../components/QuizShorts";


const Home = () => {
  // Sticky phone button appears once the hero's own button has scrolled away.
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    const on = () => setSticky(window.scrollY > 900);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <div>
      {/* HERO — what you get in 5 seconds: promise, 6 benefits, one button,
          and a preview of the result a student sees after a test. */}
      <section className="bg-gradient-to-b from-rise-light via-paper to-paper dark:from-ink dark:via-ink dark:to-ink border-b border-ink/10 dark:border-paper/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-10 sm:pt-12 sm:pb-16 grid lg:grid-cols-[1.1fr_0.9fr] gap-10 items-start">
          <div>
            <p className="flex flex-wrap gap-2">
              <Link to="/register" className="hidden sm:inline-flex items-center gap-1.5 bg-gold text-ink text-sm font-bold px-3 py-1.5 rounded-full">
                <Gift size={15} /> 7 DAYS FREE · then ₹99 first month
              </Link>
              <Link to="/register?junior=1" className="inline-flex items-center bg-white border border-rise text-rise-dark text-xs sm:text-sm font-bold px-3 py-1.5 rounded-full">
                FREE for Class 6–8
              </Link>
            </p>
            <h1 className="font-display text-[28px] leading-tight sm:text-5xl font-bold mt-4">
              NEET mock tests &amp; practice that <span className="text-rise-dark dark:text-gold">show you what to fix.</span>
            </h1>
            <p className="mt-4 text-[17px] sm:text-xl leading-relaxed text-ink/80 dark:text-paper/80">
              Practise NEET <b className="text-ink dark:text-paper">chapter by chapter</b>, see your <b className="text-ink dark:text-paper">All-India rank every Sunday</b>, and know exactly <b className="text-ink dark:text-paper">which chapters to fix</b>. Free for 7 days.
            </p>

            <ul className="mt-6 grid grid-cols-2 gap-2 sm:gap-3">
              {[
                { i: "⚡", b: "70,000+ Qs", t: "1,200+ tests & PYQs", bg: "bg-gold/15" },
                { i: "🏆", b: "All-India Mock", t: "every Sunday, with rank", bg: "bg-rise-light" },
                { i: "🎯", b: "Weak chapters", t: "after every test", bg: "bg-red-100" },
                { i: "📅", b: "Chapter priority", t: "what to study first", bg: "bg-blue-100" },
                { i: "💬", b: "WhatsApp", t: "doubt support", bg: "bg-green-100" },
                { i: "🎮", b: "60-sec sprint", t: "& daily puzzles", bg: "bg-purple-100" },
              ].map((f) => (
                <li key={f.b} className="flex items-center gap-2 sm:gap-3 rounded-2xl border border-ink/10 dark:border-paper/15 bg-white dark:bg-ink-light px-2.5 py-3 sm:p-4">
                  <span className={`w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-lg sm:rounded-xl grid place-items-center text-base sm:text-xl ${f.bg}`} aria-hidden="true">{f.i}</span>
                  <span className="text-[13px] sm:text-[15px] leading-snug min-w-0"><b className="block">{f.b}</b><span className="text-ink/70 dark:text-paper/70">{f.t}</span></span>
                </li>
              ))}
            </ul>

            <div className="mt-6 grid gap-3 sm:flex sm:flex-wrap">
              <Link to="/register" className="inline-flex justify-center items-center gap-2 bg-gold text-ink font-bold text-lg px-7 py-4 rounded-2xl shadow-lg shadow-gold/30 hover:bg-gold-dark transition-colors">
                Start free for 7 days <ArrowRight size={20} />
              </Link>
              <Link to="/neet-readiness" className="inline-flex justify-center items-center gap-2 bg-white dark:bg-ink-light border-2 border-rise text-rise-dark dark:text-rise font-bold px-6 py-3.5 rounded-2xl hover:bg-rise-light">
                ▶ Try a free 15-question test
              </Link>
            </div>
            <p className="mt-4 grid grid-cols-2 gap-y-1.5 text-sm text-ink/70 dark:text-paper/70">
              <span><b className="text-rise-dark">✓</b> No payment</span>
              <span><b className="text-rise-dark">✓</b> No card, no auto-charge</span>
              <span><b className="text-rise-dark">✓</b> Works on any phone</span>
              <span><b className="text-rise-dark">✓</b> From ₹299/month after</span>
            </p>
            <p className="mt-4 text-[15px] leading-relaxed">
              Which college can you get? <Link to="/neet-college-predictor" className="font-semibold text-rise-dark dark:text-gold underline">College Predictor</Link>
              {" · "}<Link to="/neet-rank-predictor" className="font-semibold text-rise-dark dark:text-gold underline">Rank Predictor</Link>
              {" · "}<Link to="/neet-practice" className="font-semibold text-rise-dark dark:text-gold underline">NEET chapter-wise PYQs</Link>
              <br />Run a coaching centre? <Link to="/institutes" className="font-semibold text-rise-dark dark:text-gold underline">Student logins at ₹1,200/year</Link>
            </p>
          </div>

          {/* Preview of a result screen (illustration, not live data). */}
          <div className="relative mx-auto w-full max-w-md lg:mt-14 rounded-[2rem] bg-ink p-5 pt-8 sm:p-7 sm:pt-10 shadow-2xl" aria-label="Example of a YNeet test result">
            <span className="absolute -top-4 right-5 z-10 bg-gold text-ink text-sm font-bold px-4 py-1.5 rounded-full shadow-lg">AIR 1,240 this Sunday</span>
            <div className="rounded-3xl bg-white text-ink shadow-xl p-5 rotate-[-1deg]">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl bg-gold/20 grid place-items-center text-xl" aria-hidden="true">📝</span>
                <span><b className="block">Mock Test · Biology</b><span className="text-sm text-ink/60">45 questions · NEET marking</span></span>
                <span className="ml-auto font-display text-2xl font-bold text-rise-dark">152<span className="text-sm text-ink/50">/180</span></span>
              </div>
              <p className="mt-5 text-xs font-bold tracking-wider text-ink/60">CHAPTER-WISE SCORE</p>
              {[
                { c: "Genetics", v: 82, col: "bg-rise" },
                { c: "Plant Physiology", v: 58, col: "bg-gold" },
                { c: "Human Reproduction", v: 35, col: "bg-red-500" },
              ].map((r) => (
                <div key={r.c} className="mt-3 flex items-center gap-3 text-sm">
                  <span className="w-36 shrink-0">{r.c}</span>
                  <span className="flex-1 h-2.5 rounded-full bg-ink/10 overflow-hidden"><span className={`block h-full rounded-full ${r.col}`} style={{ width: `${r.v}%` }} /></span>
                  <span className="w-9 text-right text-ink/70">{r.v}%</span>
                </div>
              ))}
              <p className="mt-5 rounded-xl bg-gold/15 px-4 py-3 text-sm">🎯 Practise <b>Human Reproduction</b> next: 40 questions ready</p>
            </div>
            <div className="-mt-3 ml-0 mr-8 relative rounded-2xl bg-[#DCF8C6] text-ink p-4 shadow-lg text-sm">
              <p className="text-xs font-semibold text-ink/60">WhatsApp · YNeet weekly report</p>
              <p className="mt-1">You're up <b>18 marks</b> this week 🎉 Next: Human Reproduction</p>
            </div>
          </div>
        </div>
      </section>

      {/* WHO IT'S FOR */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-center">Made for every NEET student</h2>
        <div className="mt-7 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { c: "border-t-rise", i: "🧪", h: "Class 11–12", p: "NEET and board prep together, chapter by chapter.", to: "/register" },
            { c: "border-t-gold", i: "🔁", h: "Droppers", p: "Full-syllabus mocks every week and your rank tracked over time.", to: "/register" },
            { c: "border-t-blue-500", i: "🌱", h: "Class 9–10", p: "NEET Foundation: build the basics early, from NCERT.", to: "/register" },
            { c: "border-t-green-500", i: "🎒", h: "Class 6–8", p: "Free class tests, daily puzzles, quiz and Shorts. No payment, ever.", to: "/register?junior=1" },
            { c: "border-t-purple-500", i: "👨‍👩‍👧", h: "Parents", p: "A free weekly progress report on WhatsApp.", to: "/neet-parents" },
            { c: "border-t-red-500", i: "🏫", h: "Coaching centres", p: "Student logins at ₹1,200/year, batch reports and institute ranks.", to: "/institutes" },
          ].map((c) => (
            <Link key={c.h} to={c.to} className={`rounded-2xl border border-ink/10 dark:border-paper/15 border-t-[6px] ${c.c} bg-white dark:bg-ink-light p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all`}>
              <span className="text-3xl" aria-hidden="true">{c.i}</span>
              <h3 className="font-display text-xl font-bold mt-2">{c.h}</h3>
              <p className="text-ink/70 dark:text-paper/70 mt-1">{c.p}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* RESULTS STRIP */}
      <section className="bg-ink text-paper py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 md:grid-cols-4 gap-8">
          <Counter to={1200} suffix="+" label="NEET tests" />
          <Counter to={98} suffix="" label="Chapters of free PYQs" />
          <Counter to={30} suffix="" label="Days free, no card" />
          <Counter to={8} suffix="" label="Class levels (6th to Dropper)" />
        </div>
      </section>

      {/* COLLEGE PREDICTOR — main hook for NEET 2027 aspirants */}
      <PredictorPromo />

      {/* NEET READINESS — shareable 15-question score check */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 pb-2">
        <Link to="/neet-readiness" className="block rounded-3xl bg-rise-line text-paper p-7 sm:p-9 hover:opacity-95">
          <p className="text-gold-light font-bold uppercase tracking-wider text-sm">Free · 5 minutes · No login</p>
          <p className="font-display text-2xl sm:text-3xl font-bold mt-2">What's your NEET Readiness Score?</p>
          <p className="text-paper/80 mt-2">15 NEET-level questions with NEET marking. Get your score out of 100, your weak chapters and a score card to share.</p>
          <span className="mt-4 inline-block bg-gold text-ink font-bold px-6 py-3 rounded-full">Check my score →</span>
        </Link>
      </section>

      {/* 60-SECOND SPRINT — free speed round, yesterday's questions */}
      <SprintSection />

      {/* DAILY QUIZ SHORTS — YouTube, 3 a day (hidden until one is public) */}
      <QuizShortsSection />

      {/* CONCEPT MAP OF THE WEEK — shows once a map is published */}
      <ConceptMapSection />

      {/* FREE TOOLS — short list; the full list lives on /neet-tools */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-center">More free NEET tools, no login</h2>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {[
            { label: "Chapter-wise PYQs", to: "/neet-practice" },
            { label: "Question papers by year", to: "/neet-question-papers" },
            { label: "Chapter-wise weightage", to: "/neet-chapter-wise-weightage" },
            { label: "Cutoff by state", to: "/neet-cutoff" },
            { label: "Score calculator", to: "/neet-score-calculator" },
            { label: "NCERT Biology notes", to: "/ncert-notes" },
          ].map((t) => (
            <Link key={t.to} to={t.to} className="rounded-full border border-ink/15 dark:border-paper/20 px-4 py-2 text-sm font-semibold hover:border-gold">
              {t.label}
            </Link>
          ))}
        </div>
        <p className="text-center mt-5"><Link to="/neet-tools" className="font-semibold text-rise-dark dark:text-gold underline">See all free NEET tools</Link></p>
      </section>

      <FeatureGroups heading="Everything you need for NEET, in one place" />

      <div className="border-t border-ink/10"><CompareTable /></div>

      <div className="bg-gold/10 border-y border-gold/20"><ParentReportSection /></div>

      {/* PRICES — short version; full table on /courses */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-center">Simple prices, by class</h2>
        <p className="text-center text-ink/65 dark:text-paper/65 mt-2">Start with 7 days free, then your first month is just ₹99. After that, pay only for the months you need. One-time payment, no auto-debit.</p>
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { cls: "Class 6–8", price: "Free", note: "Tests, puzzles, quiz & Shorts", to: "/register?junior=1" },
            { cls: "Class 9–10", price: "₹299/mo", note: "or ₹2,399 a year", to: "/register" },
            { cls: "Class 11–12", price: "₹399/mo", note: "or ₹3,199 a year", to: "/register", top: true },
            { cls: "Dropper", price: "₹499/mo", note: "or ₹3,999 a year", to: "/register" },
          ].map((p) => (
            <Link key={p.cls} to={p.to} className={`rounded-2xl p-5 bg-white dark:bg-ink-light hover:border-gold ${p.top ? "border-2 border-gold" : "border border-ink/10 dark:border-paper/15"}`}>
              <p className="text-sm font-semibold text-gold-deep dark:text-gold">{p.cls}</p>
              <p className="font-display text-2xl font-bold mt-1">{p.price}</p>
              <p className="text-sm text-ink/70 dark:text-paper/70 mt-1">{p.note}</p>
            </Link>
          ))}
        </div>
        {/* EXTRAS — paid add-ons, so their prices are on the home page too */}
        <div className="mt-6 grid sm:grid-cols-3 gap-4">
          {[
            { h: "NEET 2027 Sprint", price: "₹1,499", note: "One payment, everything till NEET 2027. Class 12 & droppers.", to: "/register" },
            { h: "NEET counselling help", price: "₹299 · ₹1,999 · ₹4,999", note: "Choice-filling report, MCC round support, MCC + state.", to: "/neet-college-predictor" },
            { h: "NEET PYQ books (PDF)", price: "₹199 each · ₹499 all 3", note: "Every PYQ with solutions. Chapter booklets free.", to: "/neet-pyq-books" },
          ].map((x) => (
            <Link key={x.h} to={x.to} className="rounded-2xl p-5 bg-white dark:bg-ink-light border border-ink/10 dark:border-paper/15 hover:border-gold">
              <p className="text-sm font-semibold text-gold-deep dark:text-gold">{x.h}</p>
              <p className="font-display text-xl font-bold mt-1">{x.price}</p>
              <p className="text-sm text-ink/70 dark:text-paper/70 mt-1">{x.note}</p>
            </Link>
          ))}
        </div>
        <p className="text-center mt-5"><Link to="/courses#pricing" className="font-semibold text-rise-dark underline">See all plans and what's included</Link></p>
      </section>

      {/* FREE DAILY GAMES — a no-sign-up way in for visitors not ready to register */}
      <section className="py-16 sm:py-20 bg-gold/10 border-y border-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <p className="text-gold-deep dark:text-gold font-semibold uppercase tracking-widest text-sm">New · YNeet Daily</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold mt-2">
              5 free puzzles every day, for every class.
            </h2>
            <p className="text-ink/70 mt-4 text-lg max-w-xl">
              A new set every morning, made from NCERT. Class 6–8, Class 9–10 and NEET students each get puzzles from their own syllabus and their own leaderboard. Play in 5 minutes and keep your streak.
              No sign-up needed to play.
            </p>
            <p className="text-ink/70 mt-3 max-w-xl">
              Invite 2 friends who join and get <b>1 month of YNeet free</b>.
            </p>
            <a
              href={gamesLink("home")}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-2 mt-7 bg-rise-dark text-white font-semibold px-7 py-3 rounded-full hover:bg-ink transition-colors"
            >
              Play today's puzzles <ArrowRight size={18} />
            </a>
          </div>
          <ul className="grid sm:grid-cols-2 gap-3">
            {[
              { k: "B", name: "BioWord", desc: "Guess the biology term in 6 tries", c: "#2e9d68" },
              { k: "P", name: "Pinpoint NEET", desc: "Find the NCERT chapter from 5 clues", c: "#3a6fd8" },
              { k: "Z", name: "Pathway Zip", desc: "Connect cycles and pathways in order", c: "#d64f4a" },
              { k: "Q", name: "Element Queens", desc: "Place atoms on a periodic-table grid", c: "#8457d4" },
              { k: "5", name: "Daily 5", desc: "5 NEET MCQs in 2 minutes", c: "#dd851a" },
            ].map((g) => (
              <li key={g.name} className="flex items-center gap-3 bg-white rounded-xl border border-ink/10 p-3">
                <span
                  className="w-11 h-11 shrink-0 rounded-lg grid place-items-center font-display font-bold text-white text-lg"
                  style={{ background: g.c }}
                  aria-hidden="true"
                >
                  {g.k}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{g.name}</span>
                  <span className="block text-sm text-ink/70">{g.desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* YNEET SHORTS — featured creator videos + creator recruitment */}
      <FeaturedShortsSection />

      {/* Sticky sign-up button on phones */}
      <div className={`sm:hidden fixed bottom-5 left-4 right-24 z-40 transition-all duration-300 ${sticky ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6 pointer-events-none"}`} aria-hidden={!sticky}>
        <Link to="/register" className="flex justify-center items-center gap-2 bg-gold text-ink font-bold py-3.5 rounded-full shadow-xl shadow-ink/20">
          Start free for 7 days <ArrowRight size={18} />
        </Link>
      </div>

      {/* CTA */}
      <section className="bg-rise-dark text-white py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="font-display text-3xl font-bold">Ready to raise your rank?</h2>
          <p className="mt-3 text-white/90">Enroll now and get 7 days of full access free.</p>
          <Link
            to="/register"
            className="inline-flex items-center gap-2 mt-7 bg-white text-rise-dark font-semibold px-7 py-3 rounded-full hover:bg-paper transition-colors"
          >
            Start 7 Days Free <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Home;
