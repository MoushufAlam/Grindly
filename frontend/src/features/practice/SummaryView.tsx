import { Link } from 'react-router';
import { api, type Rating } from '../../api/client';
import { SaveButton } from '../revision/SaveButton';
import { levelName } from '../viva/levels';
import { Code } from '../../shared/Code';
import { ErrorBox, Loading, Page, useLoad } from '../../shared/ui';

export const RATING_TEXT: Record<Rating, string> = { KNEW: 'Knew it', PARTLY: 'Partly', DIDNT: 'To learn' };

function climbed(from: number, to: number): string {
  if (to > from) return `You climbed from ${levelName(from)} to ${levelName(to)}.`;
  if (to < from) return `Started at ${levelName(from)}, finished at ${levelName(to)}.`;
  return `You held ${levelName(to)} level.`;
}

export function SummaryView({ sessionId }: { sessionId: number }) {
  const { data, error, loading, reload } = useLoad(() => api.summary(sessionId), [sessionId]);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} onRetry={reload} />;
  if (data.rows.length === 0) {
    return (
      <Page title="Call ended">
        <p>You left before answering, so there is nothing to mark yet.</p>
        <Link className="button" to="/home">Back to home</Link>
      </Page>
    );
  }
  const pct = Math.round(((data.knew + data.partly * 0.5) / data.rows.length) * 100);
  return (
    <Page title="Well done for practising">
      <div className="score">
        <div className="ring" style={{ '--p': pct } as React.CSSProperties}><strong>{pct}%</strong></div>
        {data.startLevel !== null && data.level !== null && <p className="climb">{climbed(data.startLevel, data.level)}</p>}
        <p className="muted">{data.title}</p>
      </div>
      <dl className="tally">
        <div className="knew"><dt>Knew it</dt><dd>{data.knew}</dd></div>
        <div className="partly"><dt>Partly</dt><dd>{data.partly}</dd></div>
        <div className="didnt"><dt>To learn</dt><dd>{data.didnt}</dd></div>
      </dl>
      {data.partly + data.didnt > 0 && <p>Missed ones are on your <Link to="/revision">revision pile</Link> and return tomorrow.</p>}
      <ul className="list">
        {data.rows.map((r, i) => (
          <li key={i} className="stack">
            <strong>{r.followUp ? '↳ ' : ''}{r.question}</strong>
            <Code code={r.code} />
            <span className={`tag ${r.rating.toLowerCase()}`}>{RATING_TEXT[r.rating]}</span>
            {r.missed.length > 0 && (
              <span>
                {r.missed.length < r.points && `You covered ${r.points - r.missed.length} of ${r.points} points. `}
                {r.rating === 'KNEW' ? 'You could add: ' : 'Look again at: '}{r.missed.join('; ')}
              </span>
            )}
            <details>
              <summary>Your answer and the model answer</summary>
              <p><strong>You said:</strong> {r.yourAnswer || 'Skipped'}</p>
              <p><strong>{r.fromAi ? 'Expected answer:' : 'Model answer:'}</strong> {r.modelAnswer}</p>
              {r.fromAi && <p className="muted">The AI asked this from your answer. It can be wrong, so check your textbook.</p>}
            </details>
            {!r.followUp && <SaveButton questionId={r.questionId} saved={r.saved} />}
          </li>
        ))}
      </ul>
      <Link className="button" to="/home">Back to home</Link>
    </Page>
  );
}
