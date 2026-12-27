import { useState } from 'react';
import { api } from '../../api/client';
import { type Colour, COLOURS, currentColour, currentTheme, setColour, setTheme, type Theme, THEMES } from '../../shared/theme';
import { ErrorBox, Field, Form, Page, useAction } from '../../shared/ui';
import { useAuth } from '../auth/AuthContext';
import { VoicePicker } from '../viva/VoicePicker';

function ThemePicker() {
  const [colour, chooseColour] = useState(currentColour);
  const [theme, chooseTheme] = useState(currentTheme);
  return (
    <>
      <fieldset className="ways colours">
        <legend>Colour</legend>
        {(Object.keys(COLOURS) as Colour[]).map((value) => (
          <label key={value}>
            <input type="radio" name="colour" checked={colour === value} onChange={() => {
              setColour(value);
              chooseColour(value);
            }} />
            <span className="swatch">{COLOURS[value]}<i className={value} aria-hidden="true" /></span>
          </label>
        ))}
      </fieldset>
      <fieldset className="ways three">
        <legend>Theme</legend>
        {(Object.keys(THEMES) as Theme[]).map((value) => (
          <label key={value}>
            <input type="radio" name="theme" checked={theme === value} onChange={() => {
              setTheme(value);
              chooseTheme(value);
            }} />
            <span>{THEMES[value]}</span>
          </label>
        ))}
      </fieldset>
    </>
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
      <h2>Examiner's voice</h2>
      <VoicePicker />
      <h2>Account</h2>
      <button type="button" className="secondary" onClick={download} disabled={account.busy}>Download my data</button>
      <button type="button" className="secondary" onClick={() => void account.run(signOut)} disabled={account.busy}>Log out</button>
      <ErrorBox error={account.error} />
      <h2>Delete account</h2>
      <p>Removes everything, for good.</p>
      <Form button="Delete my account" danger busy={removal.busy} ready={sure} error={removal.error}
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
