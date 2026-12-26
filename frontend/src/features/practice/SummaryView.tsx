import { Link } from 'react-router';
import { api, type Rating } from '../../api/client';
import { ErrorBox, Loading, Page, useLoad } from '../../shared/ui';

export const RATING_TEXT: Record<Rating, string> = { KNEW: 'Knew it', PARTLY: 'Partly', DIDNT: 'To learn' };

export function SummaryView({ sessionId }: { sessionId: number }) {
  const { data, error, loading, reload } = useLoad(() => api.summary(sessionId), [sessionId]);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <Page title="Well done for practising">
      <p>{data.title}: knew {data.knew}, partly {data.partly}, still to learn {data.didnt}.</p>
      {data.partly + data.didnt > 0 && <p>Missed ones return tomorrow.</p>}
      <ul className="list">
        {data.rows.map((r, i) => (
          <li key={i} className="stack">
            <strong>{r.followUp ? '↳ ' : ''}{r.question}</strong>
            <span className="muted">{RATING_TEXT[r.rating]}</span>
            {r.missed.length > 0 && <span>Look again at: {r.missed.join('; ')}</span>}
            <details>
              <summary>Answer</summary>
              <p className="muted">You: {r.yourAnswer || 'Skipped'}</p>
              <p>{r.modelAnswer}</p>
            </details>
          </li>
        ))}
      </ul>
      <Link className="button" to="/home">Back to home</Link>
    </Page>
  );
}
