import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client';
import { ErrorBox, Loading, Page, useLoad } from '../../shared/ui';
import { Examiner } from '../viva/Examiner';
import { useStartSession } from '../practice/start';
import { RATING_TEXT } from '../practice/SummaryView';

export function HomePage() {
  const progress = useLoad(api.progress, []);
  const subjects = useLoad(api.subjects, []);
  const starter = useStartSession();
  if (progress.loading || subjects.loading) return <Loading />;
  const error = progress.error || subjects.error;
  if (error || !progress.data || !subjects.data) {
    return <ErrorBox error={error} onRetry={() => { progress.reload(); subjects.reload(); }} />;
  }
  const { continueSession, revisionDue, weakTopics } = progress.data;
  return (
    <Page title="Ready for your viva?">
      <ErrorBox error={starter.error} />
      {(continueSession || revisionDue > 0) && (
        <div className="row today">
          {continueSession && (
            <Link className="button secondary" to={`/session/${continueSession.sessionId}`}>Continue: {continueSession.title}</Link>
          )}
          {revisionDue > 0 && (
            <button type="button" className="secondary" disabled={starter.busy} onClick={() => starter.start({ mode: 'REVISION' })}>
              Revise {revisionDue} due
            </button>
          )}
        </div>
      )}
      {subjects.data.length === 0 && <p>No questions are available yet.</p>}
      <ul className="rooms">
        {subjects.data.map((s) => (
          <li key={s.id}>
            <Examiner />
            <div>
              <h2>{s.name} viva</h2>
              <p className="muted">10 questions with an examiner, spoken or typed.</p>
              <div className="row">
                <button type="button" disabled={starter.busy} aria-label={`Start ${s.name} viva`}
                  onClick={() => starter.start({ mode: 'CRAM', subjectId: s.id })}>Start viva</button>
                <button type="button" className="secondary" disabled={starter.busy} aria-label={`Quick try of ${s.name}`}
                  onClick={() => starter.start({ mode: 'CRAM', subjectId: s.id, size: 2 })}>Quick try: 2 questions</button>
                <Link className="button secondary" to={`/subjects/${s.id}`} aria-label={`${s.name} topics`}>Choose a topic</Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {weakTopics.length > 0 && (
        <>
          <h2>Worth another go</h2>
          <ul className="list">
            {weakTopics.map((t) => (
              <li key={t.topicId}>
                <span>{t.topic}<small className="muted"> · {t.subject} · {t.percent}%</small></span>
                <button type="button" className="secondary" disabled={starter.busy} aria-label={`Practise ${t.topic}`}
                  onClick={() => starter.start({ mode: 'PRACTICE', topicId: t.topicId })}>Practise</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  );
}

export function HistoryPage() {
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useLoad(() => api.history(page), [page]);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <Page title="History">
      {data.items.length === 0 && <p>Nothing yet. <Link to="/home">Start practising</Link>.</p>}
      <ul className="list">
        {data.items.map((a) => (
          <li key={a.attemptId} className="stack">
            <span>{a.question}</span>
            <small className="muted">
              {a.topic} · {a.rating ? RATING_TEXT[a.rating] : 'Not rated'} · {new Date(a.at).toLocaleDateString()}
            </small>
          </li>
        ))}
      </ul>
      {data.pages > 1 && (
        <div className="row">
          <button type="button" className="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Newer</button>
          <button type="button" className="secondary" disabled={page >= data.pages - 1} onClick={() => setPage(page + 1)}>Older</button>
        </div>
      )}
    </Page>
  );
}
