import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ForcePasswordChangeModal from './components/ForcePasswordChangeModal';
import ContestProctor from './components/ContestProctor';
import { useAuth } from './auth';
import { useLang } from './i18n';
import ProblemsPage from './pages/ProblemsPage';
import ProblemDetailPage from './pages/ProblemDetailPage';
import ExamsPage from './pages/ExamsPage';
import ExamDetailPage from './pages/ExamDetailPage';
import ContestsPage from './pages/ContestsPage';
import ContestDetailPage from './pages/ContestDetailPage';
import SubmissionsPage from './pages/SubmissionsPage';
import SubmissionDetailPage from './pages/SubmissionDetailPage';
import LeaderboardPage from './pages/LeaderboardPage';
import AdminPage from './pages/AdminPage';
import AuthPage from './pages/AuthPage';
import DtLvtPage from './pages/DtLvtPage';
import ProfilePage from './pages/ProfilePage';
import PrivacyPage from './pages/PrivacyPage';
import TermsPage from './pages/TermsPage';
import EulaPage from './pages/EulaPage';
import SettingsPage from './pages/SettingsPage';
import PlaygroundPage from './pages/PlaygroundPage';
import UsersPage from './pages/UsersPage';
import MarkdownLatexGuidePage from './pages/MarkdownLatexGuidePage';
import StatusPage from './pages/StatusPage';

function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user?.role === 'admin' ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { t } = useLang();
  const location = useLocation();
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-200">
      <Navbar />
      <main className="flex-1 flex flex-col">
        <div key={location.pathname} className="flex-1 flex flex-col animate-page-enter">
          <Routes>
            <Route path="/" element={<Navigate to="/problems" replace />} />
            <Route path="/problems" element={<ProblemsPage />} />
            <Route path="/problems/:id" element={<ProblemDetailPage />} />
            <Route path="/exams" element={<ExamsPage />} />
            <Route path="/exams/:id" element={<ExamDetailPage />} />
            <Route path="/contests" element={<ContestsPage />} />
            <Route path="/contests/:id" element={<ContestDetailPage />} />
            <Route path="/dt-lvt" element={<DtLvtPage />} />
            <Route path="/submissions" element={<SubmissionsPage />} />
            <Route path="/submissions/:id" element={<SubmissionDetailPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/guide" element={<MarkdownLatexGuidePage />} />
            <Route path="/cheatsheet" element={<Navigate to="/guide" replace />} />
            <Route path="/playground" element={<PlaygroundPage />} />
            <Route path="/user/:username" element={<ProfilePage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/tos" element={<Navigate to="/terms" replace />} />
            <Route path="/eula" element={<EulaPage />} />
            <Route path="/status" element={<StatusPage />} />
            <Route
              path="/admin/*"
              element={
                <AdminRoute>
                  <AdminPage />
                </AdminRoute>
              }
            />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route
              path="*"
              element={<div className="p-10 text-center text-slate-400">{t('not_found')}</div>}
            />
          </Routes>
        </div>
        <Footer />
      </main>
      <ForcePasswordChangeModal />
      <ContestProctor />
    </div>
  );
}
