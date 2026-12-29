import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client';
import { ErrorBox, Loading, Page, useLoad } from '../../shared/ui';
import { Examiner } from '../viva/Examiner';
import { currentVoice, isWoman } from '../../shared/voice';
import { SaveButton } from '../revision/SaveButton';
import { useStartSession } from '../practice/start';
import { RATING_TEXT } from '../practice/SummaryView';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Burning the midnight oil' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function HomePage() {
  const progress = useLoad(api.progress, []);
  const subjects = useLoad(api.subjects, []);
  const starter = useStartSession();
  if (progress.loading || subjects.loading) return <Loading />;
  const error = progress.error || subjects.error;
  if (error || !progress.data || !subjects.data) {
    return <ErrorBox error={error} onRetry={() => { progress.reload(); subjects.reload(); }} />;
  }
  const { continueSession, revisionDue, pile, weakTopics } = progress.data;
  return (
    <Page title="Ready for your viva?" lead={greeting()}>
      <ErrorBox error={starter.error} />
      {(continueSession || pile > 0) && (
        <div className="today">
          {continueSession && (
            <Link className="resume" to={`/session/${continueSession.sessionId}`}>
              <span><small>Pick up where you left</small>Continue: {continueSession.title}</span>
              <span className="go" aria-hidden="true">→</span>
            </Link>
          )}
          {pile > 0 && (
            <Link className="due" to="/revision">
              <span><small>Revision pile{revisionDue > 0 && ` · ${revisionDue} due today`}</small>Revise {pile} {pile === 1 ? 'question' : 'questions'}</span>
              <span className="go" aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      )}
      {subjects.data.length === 0 && <p>No questions are available yet.</p>}
      <ul className="rooms">
        {subjects.data.map((s) => (
          <li key={s.id}>
            <div className="tile-wrap"><Examiner woman={isWoman(currentVoice())} /></div>
            <div>
              <h2>{s.name} viva</h2>
              <p className="muted">Pick a level and a time. The examiner adapts to you.</p>
              <div className="row">
                <Link className="button" to={`/viva?subject=${s.id}`} aria-label={`Start ${s.name} viva`}>Start viva</Link>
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
          <ul className="list weak">
            {weakTopics.map((t) => (
              <li key={t.topicId}>
                <span className="name">{t.topic}
                  <small className="muted">{t.subject} · {t.percent}% known</small>
                  <span className="meter" aria-hidden="true"><i style={{ width: `${t.percent}%` }} /></span>
                </span>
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
            <SaveButton questionId={a.questionId} saved={a.saved} />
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
