import { useState } from 'react';
import { api } from '../../api/client';
import { currentTheme, setTheme, type Theme } from '../../shared/theme';
import { ErrorBox, Field, Form, Page, useAction } from '../../shared/ui';
import { useAuth } from '../auth/AuthContext';

const THEMES: [Theme, string][] = [['light', 'Light'], ['dark', 'Dark'], ['device', 'Device']];

function ThemePicker() {
  const [theme, choose] = useState(currentTheme);
  return (
    <fieldset className="ways three">
      <legend>Theme</legend>
      {THEMES.map(([value, label]) => (
        <label key={value}>
          <input type="radio" name="theme" checked={theme === value} onChange={() => {
            setTheme(value);
            choose(value);
          }} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function SettingsPage() {
  const { me, signOut, forget } = useAuth();
  const [password, setPassword] = useState('');
  const [sure, setSure] = useState(false);
  const account = useAction();
  const removal = useAction();

  const download = () =>
    void account.run(async () => {
      const blob = new Blob([JSON.stringify(await api.exportData(), null, 2)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'grindly-data.json';
      link.click();
      URL.revokeObjectURL(link.href);
    });

  return (
    <Page title="Settings">
      <p className="muted">{me?.email}</p>
      <ThemePicker />
      <h2>Account</h2>
      <button type="button" className="secondary" onClick={download} disabled={account.busy}>Download my data</button>
      <button type="button" className="secondary" onClick={() => void account.run(signOut)} disabled={account.busy}>Log out</button>
      <ErrorBox error={account.error} />
      <h2>Delete account</h2>
      <p>Removes everything, for good.</p>
      <Form button="Delete my account" busy={removal.busy || !sure} error={removal.error}
        onSubmit={() => void removal.run(async () => {
          await api.deleteAccount(password);
          forget();
        })}>
        <Field label="Your password" type="password" autoComplete="current-password" required value={password}
          onChange={(e) => setPassword(e.target.value)} />
        <label className="check">
          <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
          <span>I understand</span>
        </label>
      </Form>
    </Page>
  );
}
