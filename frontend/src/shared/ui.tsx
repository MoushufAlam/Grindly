import { type FormEvent, type InputHTMLAttributes, type ReactNode, useCallback, useEffect, useId, useState } from 'react';
import { ApiError } from '../api/client';

export function message(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}

/** Loads data for a screen, with its loading, error and retry states. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError('');
    load()
      .then((d) => live && setData(d))
      .catch((e: unknown) => live && setError(message(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading, reload };
}

/** Runs one action at a time and shows its error. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}

export function Loading() {
  return <p role="status" className="muted">Loading…</p>;
}

export function ErrorBox({ error, onRetry }: { error: string; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <div role="alert" className="error">
      <p>{error}</p>
      {onRetry && <button type="button" className="secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Field({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
      {hint && <small id={`${id}-hint`} className="muted">{hint}</small>}
    </div>
  );
}

export function Form({ onSubmit, button, busy, ready = true, danger = false, error, children }: {
  onSubmit: () => void; button: string; busy: boolean; ready?: boolean; danger?: boolean; error: string; children: ReactNode;
}) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <form onSubmit={submit}>
      {children}
      <ErrorBox error={error} />
      <button type="submit" className={danger ? 'danger' : undefined} disabled={busy || !ready}>{busy ? 'Please wait…' : button}</button>
    </form>
  );
}

export function Page({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · Grindly`;
  }, [title]);
  return (
    <>
      {lead ? <div className="hello"><p className="eyebrow">{lead}</p><h1>{title}</h1></div> : <h1>{title}</h1>}
      {children}
    </>
  );
}
