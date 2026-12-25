import { type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router';
import { useAuth } from './features/auth/AuthContext';
import { ConsentPage, ForgotPasswordPage, LoginPage, RequireUser, ResetPasswordPage, SignUpPage, VerifyEmailPage } from './features/auth/pages';
import { AdminPage } from './features/admin/AdminPage';
import { SettingsPage } from './features/pages/SettingsPage';
import { LandingPage, PrivacyPage, TermsPage } from './features/pages/static';
import { SessionPage } from './features/practice/SessionPage';
import { TopicsPage } from './features/practice/start';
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
            <NavLink to="/home">Home</NavLink>
            <NavLink to="/history">History</NavLink>
            <NavLink to="/settings">Settings</NavLink>
            {me.role === 'ADMIN' && <NavLink to="/admin">Admin</NavLink>}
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
