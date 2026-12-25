import { useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox, Loading, Page, useAction, useLoad } from '../../shared/ui';

export function AdminPage() {
  const [tab, setTab] = useState<'reports' | 'questions'>('reports');
  const [page, setPage] = useState(0);
  const reports = useLoad(() => api.adminReports(page), [page]);
  const questions = useLoad(() => api.adminQuestions(page), [page]);
  const action = useAction();
  const [imported, setImported] = useState<number>();
  const current = tab === 'reports' ? reports : questions;
  const reload = () => { reports.reload(); questions.reload(); };
  const act = (work: () => Promise<unknown>) => void action.run(async () => { await work(); reload(); });
  const hideButton = (questionId: number, hidden: boolean) => (
    <button type="button" className="secondary" disabled={action.busy}
      onClick={() => act(() => api.adminHide(questionId, !hidden))}>{hidden ? 'Show' : 'Hide'}</button>
  );
  return (
    <Page title="Admin">
      <div className="row">
        <button type="button" aria-pressed={tab === 'reports'} onClick={() => { setTab('reports'); setPage(0); }}>Reports</button>
        <button type="button" aria-pressed={tab === 'questions'} onClick={() => { setTab('questions'); setPage(0); }}>Questions</button>
        <button type="button" className="secondary" disabled={action.busy}
          onClick={() => act(async () => setImported((await api.adminImport()).questions))}>Re-import</button>
      </div>
      {imported !== undefined && <p role="status">Imported {imported} questions.</p>}
      <ErrorBox error={action.error || current.error} onRetry={reload} />
      {current.loading && <Loading />}
      {tab === 'reports' && reports.data && (
        <ul className="list">
          {reports.data.items.length === 0 && <li>No open reports.</li>}
          {reports.data.items.map((r) => (
            <li key={r.id} className="stack">
              <strong>{r.externalId}: {r.question}</strong>
              <span>{r.reason}{r.details ? `: ${r.details}` : ''}</span>
              <span className="row">
                {hideButton(r.questionId, r.hidden)}
                <button type="button" disabled={action.busy} onClick={() => act(() => api.adminResolve(r.id))}>Resolve</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {tab === 'questions' && questions.data && (
        <ul className="list">
          {questions.data.items.map((q) => (
            <li key={q.id} className="stack">
              <span>{q.externalId}: {q.question}</span>
              <small className="muted">{q.subject} · {q.topic} · {q.status}{q.hidden ? ' · hidden' : ''}</small>
              {hideButton(q.id, q.hidden)}
            </li>
          ))}
        </ul>
      )}
      {current.data && current.data.pages > 1 && (
        <div className="row">
          <button type="button" className="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <button type="button" className="secondary" disabled={page >= current.data.pages - 1} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </Page>
  );
}
