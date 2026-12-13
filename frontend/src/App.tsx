import { Suspense, useEffect, useState } from "react";
import { page } from "./lazyPage";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { isAppMode, isFramed } from "./utils/appMode";
import Navbar from "./components/layout/Navbar";
import TrialBar from "./components/layout/TrialBar";
import Footer from "./components/layout/Footer";
import WhatsAppButton from "./components/layout/WhatsAppButton";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import usePageMeta from "./usePageMeta";

import Home from "./pages/Home";
const About = page(() => import("./pages/About"));
const Courses = page(() => import("./pages/Courses"));
const Help = page(() => import("./pages/Help"));
const NeetTrial = page(() => import("./pages/NeetTrial"));
const Institutes = page(() => import("./pages/Institutes"));
const Blog = page(() => import("./pages/Blog"));
const BlogPost = page(() => import("./pages/BlogPost"));

const Login = page(() => import("./pages/Login"));
const Register = page(() => import("./pages/Register"));
const ForgotPassword = page(() => import("./pages/ForgotPassword"));
const Dashboard = page(() => import("./pages/Dashboard"));
import NotFound from "./pages/NotFound";
const Practice = page(() => import("./pages/Practice"));
const PracticeChapter = page(() => import("./pages/PracticeChapter"));
const QuestionPage = page(() => import("./pages/QuestionPage"));
const SchoolHub = page(() => import("./pages/SchoolHub"));
const NeetWeightage = page(() => import("./pages/NeetWeightage"));
const NeetMostMissed = page(() => import("./pages/NeetMostMissed"));
const PyqBooks = page(() => import("./pages/PyqBooks"));
const NeetQuizShorts = page(() => import("./pages/NeetQuizShorts"));
const NeetCutoffIndex = page(() => import("./pages/NeetCutoff"), "NeetCutoffIndex");
const NeetCutoffState = page(() => import("./pages/NeetCutoff"), "NeetCutoffState");
const RegionalCutoffIndex = page(() => import("./pages/RegionalPages"), "RegionalCutoffIndex");
const RegionalCutoffState = page(() => import("./pages/RegionalPages"), "RegionalCutoffState");
const RegionalWeightage = page(() => import("./pages/RegionalPages"), "RegionalWeightage");
import { LANGS } from "./i18n/langs";
const NeetReadiness = page(() => import("./pages/NeetReadiness"));
const CareerTest = page(() => import("./pages/CareerTest"));
const CareerReport = page(() => import("./pages/CareerReport"));
const NeetCollegePredictor = page(() => import("./pages/NeetCollegePredictor"));
const NeetCounsellingHelp = page(() => import("./pages/NeetCounselling"));
const NeetCollegeReport = page(() => import("./pages/NeetCollegeReport"));
const AdminPredictor = page(() => import("./pages/admin/AdminPredictor"));
const AdminWidgets = page(() => import("./pages/admin/AdminWidgets"));
const AdminQuestionReports = page(() => import("./pages/admin/AdminQuestionReports"));
const AdminExplanations = page(() => import("./pages/admin/AdminExplanations"));
const PartnerPage = page(() => import("./pages/PartnerPage"));
const NeetCoachingIndex = page(() => import("./pages/NeetCoaching"), "NeetCoachingIndex");
const NeetCoachingCity = page(() => import("./pages/NeetCoaching"), "NeetCoachingCity");
const PartnerPoster = page(() => import("./pages/PartnerExtras"), "PartnerPoster");
const PartnerStatus = page(() => import("./pages/PartnerExtras"), "PartnerStatus");
const NeetParents = page(() => import("./pages/NeetParents"));
const PapersIndex = page(() => import("./pages/Papers"), "PapersIndex");
const PaperYear = page(() => import("./pages/Papers"), "PaperYear");
const QuestionOfTheDay = page(() => import("./pages/QuestionOfTheDay"));
const NeetExamDate = page(() => import("./pages/NeetExamDate"));
const NeetEligibility = page(() => import("./pages/Neet2027Guides"), "NeetEligibility");
const NeetSyllabus = page(() => import("./pages/Neet2027Guides"), "NeetSyllabus");
const TnCounselling = page(() => import("./pages/Neet2027Guides"), "TnCounselling");
const NeetUpdates = page(() => import("./pages/Neet2027Guides"), "NeetUpdates");
const NeetAdmitCard = page(() => import("./pages/NeetEvents"), "NeetAdmitCard");
const NeetAnswerKey = page(() => import("./pages/NeetEvents"), "NeetAnswerKey");
const NeetResult = page(() => import("./pages/NeetEvents"), "NeetResult");
const NeetCounselling = page(() => import("./pages/NeetEvents"), "NeetCounselling");
const CbseBoards = page(() => import("./pages/NeetEvents"), "CbseBoards");
const NeetRegistration = page(() => import("./pages/NeetRegistration"));
const NeetPhotoResizer = page(() => import("./pages/NeetPhotoResizer"));
const NeetScoreCalculator = page(() => import("./pages/NeetScoreCalculator"));
const NeetRankPredictor = page(() => import("./pages/NeetRankPredictor"));
const NeetCompareColleges = page(() => import("./pages/NeetCompareColleges"));
const NeetSharePromos = page(() => import("./pages/NeetSharePromos"));
const Advertise = page(() => import("./pages/Advertise"));
const SalesPartner = page(() => import("./pages/SalesPartner"));
const PartnerLogin = page(() => import("./pages/partner/PartnerLogin"));
const PartnerDashboard = page(() => import("./pages/partner/PartnerDashboard"));
const AdminSalesPartners = page(() => import("./pages/admin/AdminSalesPartners"));
const NcertIndex = page(() => import("./pages/NcertNotes"), "NcertIndex");
const NcertChapter = page(() => import("./pages/NcertNotes"), "NcertChapter");
const QotdEmbed = page(() => import("./pages/QotdEmbed"));
const PredictorEmbed = page(() => import("./pages/WidgetEmbeds"), "PredictorEmbed");
const CutoffEmbed = page(() => import("./pages/WidgetEmbeds"), "CutoffEmbed");
const WeightageEmbed = page(() => import("./pages/WidgetEmbeds"), "WeightageEmbed");
const PyqEmbed = page(() => import("./pages/WidgetEmbeds"), "PyqEmbed");
const CountdownEmbed = page(() => import("./pages/WidgetEmbeds"), "CountdownEmbed");
const QotdWidget = page(() => import("./pages/QotdWidget"));
const Privacy = page(() => import("./pages/Privacy"));
const Terms = page(() => import("./pages/Terms"));
const BrainTeaser = page(() => import("./pages/BrainTeaser"));
const AskYneet = page(() => import("./pages/AskYneet"));
const ConceptMaps = page(() => import("./pages/ConceptMaps"));
const NeetSprint = page(() => import("./pages/NeetSprint"));
const NeetShorts = page(() => import("./pages/NeetShorts"));
const NeetTools = page(() => import("./pages/NeetTools"));
const YneetLanding = page(() => import("./pages/YneetLanding"));
import { LANDING_PAGES } from "./landing/landingPages";
import BlogGuides from "./components/BlogGuides";
const NeetDailyQuiz = page(() => import("./pages/NeetDailyQuiz"));
const NeetPercentileCalculator = page(() => import("./pages/NeetPercentileCalculator"));
const NeetPhysicsFormulas = page(() => import("./pages/NeetFormulaSheet"), "NeetPhysicsFormulas");
const NeetChemistryFormulas = page(() => import("./pages/NeetFormulaSheet"), "NeetChemistryFormulas");
import { AppPriceGuard, AppLeave } from "./components/AppPriceGuard";
const Logout = page(() => import("./pages/Logout"));
const DeleteAccount = page(() => import("./pages/DeleteAccount"));

const AdminLayout = page(() => import("./pages/admin/AdminLayout"));
const AdminDashboard = page(() => import("./pages/admin/AdminDashboard"));
const AdminStudents = page(() => import("./pages/admin/AdminStudents"));
const AdminInstitutes = page(() => import("./pages/admin/AdminInstitutes"));
const AdminBlog = page(() => import("./pages/admin/AdminBlog"));
const InstituteLogin = page(() => import("./pages/institute/InstituteLogin"));
const InstitutePanel = page(() => import("./pages/institute/InstitutePanel"));
const InstituteForgot = page(() => import("./pages/institute/InstituteForgot"));

function App() {
  usePageMeta();
  const { pathname } = useLocation();
  // Inside the Android app: only login / sign-up, no menu, footer or prices.
  // Decided after the first render so the prerendered HTML still hydrates cleanly.
  const [appMode, setAppMode] = useState(false);
  useEffect(() => { setAppMode(isAppMode()); }, []);
  // Boxes other websites show in an <iframe>: no header, footer or chat button.
  // Institute poster / status image: no menu, so they print and screenshot cleanly.
  if (/^\/i\/[^/]+\/(poster|status)\/?$/.test(pathname)) {
    return (
      <Suspense fallback={<div className="min-h-[60vh]" />}>
        <Routes>
          <Route path="/i/:slug/poster" element={<PartnerPoster />} />
          <Route path="/i/:slug/status" element={<PartnerStatus />} />
        </Routes>
      </Suspense>
    );
  }
  if (pathname.startsWith("/embed/")) {
    return (
      <Suspense fallback={<div className="min-h-[60vh]" />}>
<Routes>
        <Route path="/embed/qotd" element={<QotdEmbed />} />
        <Route path="/embed/predictor" element={<PredictorEmbed />} />
        <Route path="/embed/cutoff" element={<CutoffEmbed />} />
        <Route path="/embed/weightage" element={<WeightageEmbed />} />
        <Route path="/embed/pyq" element={<PyqEmbed />} />
        <Route path="/embed/countdown" element={<CountdownEmbed />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
</Suspense>
    );
  }
  if (appMode) {
    // Inside the Android app (Play Store). Login / sign-up pages, plus every free
    // study page for the app's Explore screen. No site menu, footer, prices or
    // payment links (Play "consumption only"); AppPriceGuard hides any price text.
    // In the app's frame (app.yneet.in), the app draws its own top bar.
    const framed = isFramed();
    return (
      <div className="min-h-screen flex flex-col bg-white">
        <AppPriceGuard />
        {!framed && <header className="py-5 text-center font-display text-2xl font-bold">YNeet</header>}
        <main className="flex-1">
          <Suspense fallback={<div className="min-h-[60vh]" />}>
<Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/logout" element={<Logout />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/delete-account" element={<DeleteAccount />} />
            <Route path="/career-test" element={<CareerTest />} />
            <Route path="/career-test/c/:code" element={<CareerTest />} />
            <Route path="/career-test/report/:token" element={<CareerReport />} />
            <Route path="/neet-readiness" element={<NeetReadiness />} />
            <Route path="/yt" element={<NeetReadiness key="yt" source="yt" />} />
            <Route path="/neet-college-predictor" element={<NeetCollegePredictor />} />
          <Route path="/neet-cutoff" element={<NeetCutoffIndex />} />
          <Route path="/neet-cutoff/:state" element={<NeetCutoffState />} />
          {LANGS.map((l) => [
            <Route key={`${l}c`} path={`/${l}/neet-cutoff`} element={<RegionalCutoffIndex key={l} lang={l} />} />,
            <Route key={`${l}s`} path={`/${l}/neet-cutoff/:state`} element={<RegionalCutoffState key={l} lang={l} />} />,
            <Route key={`${l}w`} path={`/${l}/neet-chapter-wise-weightage`} element={<RegionalWeightage key={l} lang={l} />} />,
          ])}
            <Route path="/neet-registration" element={<NeetRegistration />} />
            <Route path="/neet-photo-resizer" element={<NeetPhotoResizer />} />
            <Route path="/neet-score-calculator" element={<NeetScoreCalculator />} />
            <Route path="/neet-rank-predictor" element={<NeetRankPredictor />} />
            <Route path="/neet-percentile-calculator" element={<NeetPercentileCalculator />} />
            <Route path="/neet-physics-formula-sheet" element={<NeetPhysicsFormulas />} />
            <Route path="/neet-chemistry-formula-sheet" element={<NeetChemistryFormulas />} />
            <Route path="/neet-compare-colleges" element={<NeetCompareColleges />} />
            <Route path="/neet-college-predictor/report" element={<NeetCollegeReport />} />
            <Route path="/neet-counselling-help" element={<NeetCounsellingHelp />} />
            <Route path="/neet-sprint" element={<NeetSprint />} />
            <Route path="/neet-question-of-the-day" element={<QuestionOfTheDay />} />
            <Route path="/neet-daily-quiz" element={<NeetDailyQuiz />} />
            <Route path="/neet-daily-quiz/:date" element={<NeetDailyQuiz />} />
            <Route path="/neet-practice" element={<Practice />} />
            <Route path="/neet-chapter-wise-weightage" element={<NeetWeightage />} />
            <Route path="/neet-most-missed-chapters" element={<NeetMostMissed />} />
            <Route path="/neet-pyq-books" element={<PyqBooks />} />
            <Route path="/neet-quiz-shorts" element={<NeetQuizShorts />} />
            <Route path="/neet-practice/:subject/:chapter" element={<PracticeChapter />} />
            <Route path="/neet-question/:slug" element={<QuestionPage />} />
            {[6, 7, 8, 9, 10].map((n) => [
              <Route key={`h${n}`} path={`/class-${n}-questions`} element={<SchoolHub classNum={n} />} />,
              <Route key={`q${n}`} path={`/class-${n}-questions/:slug`} element={<QuestionPage classNum={n} />} />,
            ])}
            <Route path="/neet-question-papers" element={<PapersIndex />} />
            <Route path="/neet-question-papers/:year" element={<PaperYear />} />
          <Route path="/neet-question-papers/:year/:subject" element={<PaperYear />} />
            <Route path="/neet-concept-maps" element={<ConceptMaps />} />
            <Route path="/ncert-notes" element={<NcertIndex />} />
            <Route path="/ncert-notes/:slug" element={<NcertChapter />} />
            <Route path="/neet-shorts" element={<NeetShorts />} />
            <Route path="/ask-yneet" element={<AskYneet />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/brain-teaser" element={<BrainTeaser />} />
            <Route path="/neet-2027-eligibility" element={<NeetEligibility />} />
            <Route path="/neet-2027-syllabus" element={<NeetSyllabus />} />
            <Route path="/neet-2027-updates" element={<NeetUpdates />} />
            <Route path="/tamil-nadu-neet-counselling-2027" element={<TnCounselling />} />
            <Route path="/neet-2027-exam-date" element={<NeetExamDate />} />
            <Route path="/neet-2027-admit-card" element={<NeetAdmitCard />} />
            <Route path="/neet-2027-answer-key" element={<NeetAnswerKey />} />
            <Route path="/neet-2027-result" element={<NeetResult />} />
            <Route path="/neet-counselling-2027" element={<NeetCounselling />} />
            <Route path="/cbse-board-exam-2027" element={<CbseBoards />} />
            <Route path="/neet-trial" element={<NeetTrial />} />
            <Route path="/neet-parents" element={<NeetParents />} />
            <Route path="/neet-tools" element={<NeetTools />} />
            <Route path="/about" element={<About />} />
            <Route path="/help" element={<Help />} />
            <Route path="*" element={<AppLeave />} />
          </Routes>
</Suspense>
        </main>
        <WhatsAppButton />
      </div>
    );
  }
  return (
    <div className="min-h-screen flex flex-col">
      <TrialBar />
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<div className="min-h-[60vh]" />}>
<Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/courses" element={<Courses />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/help" element={<Help />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/delete-account" element={<DeleteAccount />} />
          <Route path="/neet-trial" element={<NeetTrial />} />
          <Route path="/institutes" element={<Institutes />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/career-test" element={<CareerTest />} />
            <Route path="/career-test/c/:code" element={<CareerTest />} />
            <Route path="/career-test/report/:token" element={<CareerReport />} />
            <Route path="/neet-readiness" element={<NeetReadiness />} />
            <Route path="/yt" element={<NeetReadiness key="yt" source="yt" />} />
          <Route path="/neet-college-predictor" element={<NeetCollegePredictor />} />
          <Route path="/neet-cutoff" element={<NeetCutoffIndex />} />
          <Route path="/neet-cutoff/:state" element={<NeetCutoffState />} />
          {LANGS.map((l) => [
            <Route key={`${l}c`} path={`/${l}/neet-cutoff`} element={<RegionalCutoffIndex key={l} lang={l} />} />,
            <Route key={`${l}s`} path={`/${l}/neet-cutoff/:state`} element={<RegionalCutoffState key={l} lang={l} />} />,
            <Route key={`${l}w`} path={`/${l}/neet-chapter-wise-weightage`} element={<RegionalWeightage key={l} lang={l} />} />,
          ])}
          <Route path="/neet-college-predictor/report" element={<NeetCollegeReport />} />
            <Route path="/neet-counselling-help" element={<NeetCounsellingHelp />} />
          <Route path="/neet-parents" element={<NeetParents />} />
          <Route path="/neet-question-papers" element={<PapersIndex />} />
          <Route path="/neet-question-papers/:year" element={<PaperYear />} />
          <Route path="/neet-question-papers/:year/:subject" element={<PaperYear />} />
          <Route path="/neet-question-of-the-day" element={<QuestionOfTheDay />} />
          <Route path="/neet-daily-quiz" element={<NeetDailyQuiz />} />
          <Route path="/neet-daily-quiz/:date" element={<NeetDailyQuiz />} />
          <Route path="/brain-teaser" element={<BrainTeaser />} />
          <Route path="/ask-yneet" element={<AskYneet />} />
          <Route path="/neet-concept-maps" element={<ConceptMaps />} />
          <Route path="/neet-sprint" element={<NeetSprint />} />
          <Route path="/neet-shorts" element={<NeetShorts />} />
          <Route path="/neet-2027-eligibility" element={<NeetEligibility />} />
            <Route path="/neet-2027-syllabus" element={<NeetSyllabus />} />
            <Route path="/neet-2027-updates" element={<NeetUpdates />} />
            <Route path="/tamil-nadu-neet-counselling-2027" element={<TnCounselling />} />
            <Route path="/neet-2027-exam-date" element={<NeetExamDate />} />
          <Route path="/neet-2027-admit-card" element={<NeetAdmitCard />} />
          <Route path="/neet-2027-answer-key" element={<NeetAnswerKey />} />
          <Route path="/neet-2027-result" element={<NeetResult />} />
          <Route path="/neet-counselling-2027" element={<NeetCounselling />} />
          <Route path="/cbse-board-exam-2027" element={<CbseBoards />} />
          <Route path="/neet-registration" element={<NeetRegistration />} />
          <Route path="/neet-photo-resizer" element={<NeetPhotoResizer />} />
          <Route path="/neet-score-calculator" element={<NeetScoreCalculator />} />
          <Route path="/neet-rank-predictor" element={<NeetRankPredictor />} />
          <Route path="/neet-percentile-calculator" element={<NeetPercentileCalculator />} />
            <Route path="/neet-physics-formula-sheet" element={<NeetPhysicsFormulas />} />
            <Route path="/neet-chemistry-formula-sheet" element={<NeetChemistryFormulas />} />
          <Route path="/neet-compare-colleges" element={<NeetCompareColleges />} />
          <Route path="/neet-question-widget" element={<QotdWidget />} />
          <Route path="/i/:slug" element={<PartnerPage />} />
          <Route path="/neet-coaching" element={<NeetCoachingIndex />} />
          <Route path="/neet-coaching/:city" element={<NeetCoachingCity />} />
          {LANDING_PAGES.map((l) => <Route key={l.path} path={l.path} element={<YneetLanding />} />)}
          <Route path="/neet-tools" element={<NeetTools />} />
          <Route path="/neet-share" element={<NeetSharePromos />} />
          <Route path="/advertise" element={<Advertise />} />
          <Route path="/partner" element={<SalesPartner />} />
          <Route path="/partner/login" element={<PartnerLogin />} />
          <Route path="/partner/dashboard" element={<PartnerDashboard />} />
          <Route path="/ncert-notes" element={<NcertIndex />} />
          <Route path="/ncert-notes/:slug" element={<NcertChapter />} />
          <Route path="/neet-practice" element={<Practice />} />
            <Route path="/neet-chapter-wise-weightage" element={<NeetWeightage />} />
            <Route path="/neet-most-missed-chapters" element={<NeetMostMissed />} />
            <Route path="/neet-pyq-books" element={<PyqBooks />} />
            <Route path="/neet-quiz-shorts" element={<NeetQuizShorts />} />
          <Route path="/neet-practice/:subject/:chapter" element={<PracticeChapter />} />
          <Route path="/neet-question/:slug" element={<QuestionPage />} />
            {[6, 7, 8, 9, 10].map((n) => [
              <Route key={`h${n}`} path={`/class-${n}-questions`} element={<SchoolHub classNum={n} />} />,
              <Route key={`q${n}`} path={`/class-${n}-questions/:slug`} element={<QuestionPage classNum={n} />} />,
            ])}

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute adminOnly>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="students" element={<AdminStudents />} />
            <Route path="institutes" element={<AdminInstitutes />} />
            <Route path="blog" element={<AdminBlog />} />
            <Route path="predictor" element={<AdminPredictor />} />
            <Route path="widgets" element={<AdminWidgets />} />
            <Route path="question-reports" element={<AdminQuestionReports />} />
            <Route path="explanations" element={<AdminExplanations />} />
            <Route path="sales-partners" element={<AdminSalesPartners />} />
          </Route>

          <Route path="/institute/login" element={<InstituteLogin />} />
          <Route path="/institute/forgot" element={<InstituteForgot />} />
          <Route path="/institute" element={<InstitutePanel />} />

          <Route path="*" element={<NotFound />} />
        </Routes>
</Suspense>
      </main>
      <BlogGuides path={pathname} />
      <Footer />
      <WhatsAppButton />
    </div>
  );
}

export default App;
