import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Page } from '../../shared/ui';
import { Examiner } from '../viva/Examiner';
import { useAuth } from '../auth/AuthContext';

export function LandingPage() {
  const { me } = useAuth();
  const [talk, setTalk] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setTalk((t) => !t), 3500);
    return () => clearInterval(id);
  }, []);
  if (me) return <Navigate to="/home" replace />;
  return (
    <div className="landing">
      <section className="hero">
        <h1>Practise your viva <em>before</em> the real one.</h1>
        <p>An examiner asks, you answer aloud, and you see exactly what you missed. Then it comes back until you know it.</p>
        <div className="row">
          <Link className="button" to="/signup">Start practising</Link>
          <Link className="button secondary" to="/login">Log in</Link>
        </div>
        <div className="proof"><span>Free to start</span><span>Speak or type</span><span>Works on your phone</span></div>
      </section>
      <div className="preview" aria-hidden="true">
        <div className="tile main"><Examiner talking={talk} /><span className="tile-name">Examiner</span></div>
        <span className="chip">Live examiner</span>
        <p className="bubble">“What is a primary key?”</p>
      </div>
    </div>
  );
}

// DRAFT text. It must be reviewed by a lawyer before public launch (docs/OPERATIONS.md).
export function PrivacyPage() {
  return (
    <Page title="Privacy notice">
      <p className="notice">Draft. Not yet reviewed by a lawyer.</p>
      <h2>What we store</h2>
      <p>Your email, a protected form of your password, your answers, ratings, revision dates and any reports you send.
        If you are under 18, also the date you turn 18 and your parent's email. We do not ask for your name.</p>
      <h2>Why</h2>
      <p>Only to run your practice: logging in, feedback, revision and showing your weak topics.
        No advertising, no tracking across sites, and we do not sell data.</p>
      <h2>Voice</h2>
      <p>If you use the microphone, your browser turns speech into text. Some browsers send the audio to their maker
        (for example Google or Microsoft) to do this. Where the browser cannot, the recording is sent through our server to
        an AI provider (Groq or Cloudflare) to be written down. We never store audio. You can always type.</p>
      <h2>Camera</h2>
      <p>The camera is optional. Its picture is only shown back to you on your own screen. It is never recorded or sent anywhere.</p>
      <h2>AI feedback</h2>
      <p>When AI feedback is on, the question and your typed answer are sent to an AI provider to check which key points you covered.
        Your email is not sent. Do not type personal details in an answer.</p>
      <h2>Cookies</h2>
      <p>Only the cookies needed to keep you logged in and to protect forms. Unsent answers and your theme are kept on your device.</p>
      <h2>How long</h2>
      <p>Unconfirmed accounts are deleted after 7 days, accounts waiting for a parent after 14 days,
        and unused accounts after 24 months. Backups expire after 30 days.</p>
      <h2>Your choices</h2>
      <p>You can download or delete your data in Settings. A parent can ask us to delete their child's account.</p>
      <p>Contact address: to be added before launch.</p>
    </Page>
  );
}

export function TermsPage() {
  return (
    <Page title="Terms of use">
      <p className="notice">Draft. Not yet reviewed by a lawyer.</p>
      <ul>
        <li>Grindly is for study practice. Answers and marking can be wrong; check important facts in your textbook.</li>
        <li>Use your own account and keep your password private.</li>
        <li>Do not try to break, overload or copy the service.</li>
        <li>Under-18s need a parent's permission.</li>
        <li>You can delete your account at any time.</li>
      </ul>
    </Page>
  );
}
