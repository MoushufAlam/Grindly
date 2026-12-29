import { type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router';
import { useAuth } from './features/auth/AuthContext';
import { ConsentPage, ForgotPasswordPage, LoginPage, RequireUser, ResetPasswordPage, SignUpPage, VerifyEmailPage } from './features/auth/pages';
import { AdminPage } from './features/admin/AdminPage';
import { SettingsPage } from './features/pages/SettingsPage';
import { LandingPage, PrivacyPage, TermsPage } from './features/pages/static';
import { SessionPage } from './features/practice/SessionPage';
import { TopicsPage } from './features/practice/start';
import { RevisionPage } from './features/revision/RevisionPage';
import { SetupPage } from './features/viva/SetupPage';
import { HistoryPage, HomePage } from './features/progress/pages';
import { Page } from './shared/ui';

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

function Icon({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

export function App() {
  const { me } = useAuth();
  const online = useOnline();
  const signedIn = (page: ReactNode) => <RequireUser>{page}</RequireUser>;
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header>
        <Link to="/" className="brand"><span aria-hidden="true">G</span>Grindly</Link>
        {me && (
          <nav aria-label="Main">
            <NavLink to="/home"><Icon d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />Home</NavLink>
            <NavLink to="/revision"><Icon d="M6 4h12v16l-6-4.5L6 20z" />Revise</NavLink>
            <NavLink to="/history"><Icon d="M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5" />History</NavLink>
            <NavLink to="/settings"><Icon d="M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6" />Settings</NavLink>
            {me.role === 'ADMIN' && <NavLink to="/admin"><Icon d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />Admin</NavLink>}
          </nav>
        )}
      </header>
      {!online && <p className="notice" role="status">You are offline. What you type is kept on this device.</p>}
      <main id="main">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/consent" element={<ConsentPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/home" element={signedIn(<HomePage />)} />
          <Route path="/subjects/:subjectId" element={signedIn(<TopicsPage />)} />
          <Route path="/viva" element={signedIn(<SetupPage />)} />
          <Route path="/revision" element={signedIn(<RevisionPage />)} />
          <Route path="/session/:id" element={signedIn(<SessionPage />)} />
          <Route path="/history" element={signedIn(<HistoryPage />)} />
          <Route path="/settings" element={signedIn(<SettingsPage />)} />
          <Route path="/admin" element={<RequireUser admin><AdminPage /></RequireUser>} />
          <Route path="*" element={<Page title="Page not found"><p><Link to="/">Go to the start</Link></p></Page>} />
        </Routes>
      </main>
      <footer>
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
      </footer>
    </>
  );
}
