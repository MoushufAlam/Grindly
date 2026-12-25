import { type ReactNode, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { api } from '../../api/client';
import { ErrorBox, Field, Form, Page, useAction } from '../../shared/ui';
import { useAuth } from './AuthContext';

export function LoginPage() {
  const { me, reload } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  if (me) return <Navigate to="/home" replace />;
  return (
    <Page title="Log in">
      <Form button="Log in" busy={busy} error={error}
        onSubmit={() => void run(async () => {
          await api.login(email, password);
          await reload();
        })}>
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Form>
      <p className="aside"><Link to="/forgot-password">Forgot password?</Link></p>
      <p className="aside">New here? <Link to="/signup">Create an account</Link></p>
    </Page>
  );
}

function isUnder18(birthDate: string): boolean {
  if (!birthDate) return false;
  const adult = new Date(birthDate);
  adult.setFullYear(adult.getFullYear() + 18);
  return adult > new Date();
}

export function SignUpPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [done, setDone] = useState('');
  const { busy, error, run } = useAction();
  const minor = isUnder18(birthDate);
  if (done) {
    return (
      <Page title="Check your email">
        <p>{done}</p>
        {minor && <p>We also asked your parent to approve. You can practise once they do.</p>}
        <p><Link to="/login">Go to log in</Link></p>
      </Page>
    );
  }
  return (
    <Page title="Create an account">
      <Form button="Sign up" busy={busy} error={error}
        onSubmit={() => void run(async () => {
          const reply = await api.register({ email, password, birthDate, guardianEmail: minor ? guardianEmail : undefined });
          setDone(reply.message);
        })}>
        <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="new-password" required minLength={10} maxLength={72}
          hint="At least 10 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
        <Field label="Date of birth" type="date" required max={new Date().toISOString().slice(0, 10)}
          value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
        {minor && (
          <Field label="A parent's email" type="email" required hint="We need their permission because you are under 18."
            value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} />
        )}
      </Form>
      <p className="aside">Already have an account? <Link to="/login">Log in</Link></p>
      <p className="aside small">By signing up you accept the <Link to="/terms">terms</Link> and <Link to="/privacy">privacy notice</Link>.</p>
    </Page>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();
  return (
    <Page title="Reset your password">
      {sent ? <p>If that address has an account, we sent a link. It works for 30 minutes.</p> : (
        <Form button="Send link" busy={busy} error={error}
          onSubmit={() => void run(async () => {
            await api.forgotPassword(email);
            setSent(true);
          })}>
          <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Form>
      )}
    </Page>
  );
}

/** Emailed links carry their token after '#'. */
function useLinkToken(): string {
  return new URLSearchParams(useLocation().hash.slice(1)).get('token') ?? '';
}

export function ResetPasswordPage() {
  const token = useLinkToken();
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  const navigate = useNavigate();
  return (
    <Page title="Choose a new password">
      <Form button="Save password" busy={busy} error={error}
        onSubmit={() => void run(async () => {
          await api.resetPassword(token, password);
          void navigate('/login');
        })}>
        <Field label="New password" type="password" autoComplete="new-password" required minLength={10} maxLength={72}
          hint="At least 10 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
      </Form>
      <p><Link to="/forgot-password">Ask for a new link</Link></p>
    </Page>
  );
}

// A button, not automatic: some email scanners open links by themselves.
export function VerifyEmailPage() {
  const token = useLinkToken();
  const { me, reload } = useAuth();
  const [done, setDone] = useState(false);
  const [email, setEmail] = useState('');
  const [resent, setResent] = useState(false);
  const { busy, error, run } = useAction();
  if (done) {
    return (
      <Page title="Email confirmed">
        <p><Link to={me ? '/home' : '/login'}>Continue</Link></p>
      </Page>
    );
  }
  return (
    <Page title="Confirm your email">
      <button type="button" disabled={busy || !token}
        onClick={() => void run(async () => {
          await api.verifyEmail(token);
          await reload();
          setDone(true);
        })}>Confirm my email</button>
      <ErrorBox error={error} />
      <details>
        <summary>Link expired?</summary>
        {resent ? <p>If that account needs it, a new link is on its way.</p> : (
          <Form button="Send a new link" busy={busy} error=""
            onSubmit={() => void run(async () => {
              await api.resendVerification(email);
              setResent(true);
            })}>
            <Field label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Form>
        )}
      </details>
    </Page>
  );
}

export function ConsentPage() {
  const token = useLinkToken();
  const [result, setResult] = useState('');
  const { busy, error, run } = useAction();
  if (result) return <Page title="Thank you"><p>{result}</p></Page>;
  return (
    <Page title="Permission for your child">
      <p>A child gave your email address because they want to use Grindly, an app for practising study questions.</p>
      <p>If you approve, we store their email, password, answers and progress so they can practise and revise. We show no ads.
        Typed answers may be checked by an AI service, without their name or email. Read the <Link to="/privacy">privacy notice</Link>.</p>
      <p>If you refuse, the account is deleted now.</p>
      <button type="button" disabled={busy || !token}
        onClick={() => void run(async () => {
          await api.approveConsent(token);
          setResult('Your child can now practise.');
        })}>I am their parent and I approve</button>
      <button type="button" className="secondary" disabled={busy || !token}
        onClick={() => void run(async () => {
          await api.refuseConsent(token);
          setResult('The account has been deleted.');
        })}>Refuse and delete</button>
      <ErrorBox error={error} />
    </Page>
  );
}

export function RequireUser({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { me, reload, signOut } = useAuth();
  const [resent, setResent] = useState(false);
  const { busy, error, run } = useAction();
  if (!me) return <Navigate to="/login" replace />;
  if (admin && me.role !== 'ADMIN') return <Navigate to="/home" replace />;
  return (
    <>
      {(!me.emailVerified || me.consentPending) && (
        <div className="notice" role="status">
          {!me.emailVerified && <p>Confirm your email to start practising. We sent a link to {me.email}.</p>}
          {me.consentPending && <p>Waiting for your parent to approve.</p>}
          {!me.emailVerified && !resent && (
            <button type="button" className="secondary" disabled={busy}
              onClick={() => void run(async () => {
                await api.resendVerification(me.email);
                setResent(true);
              })}>Send the link again</button>
          )}
          <button type="button" className="secondary" onClick={() => void run(reload)}>I have done it</button>
          <button type="button" className="link" onClick={() => void run(signOut)}>Log out</button>
          <ErrorBox error={error} />
        </div>
      )}
      {children}
    </>
  );
}
