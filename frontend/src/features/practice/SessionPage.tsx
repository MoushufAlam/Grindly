import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, type Feedback, type Item, type Next, type Rating } from '../../api/client';
import { drafts } from '../../shared/drafts';
import { canReadAloud, readAloud, stopReading, useDictation } from '../../shared/speech';
import { ErrorBox, Loading, Page, useAction, useLoad } from '../../shared/ui';
import { ReportButton } from './ReportButton';
import { SummaryView } from './SummaryView';

export function SessionPage() {
  const id = Number(useParams().id);
  const { data, error, loading, reload } = useLoad(() => api.next(id), [id]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data || (loading && data.sessionId !== id)) return <Loading />;
  if (data.done) return <SummaryView sessionId={id} />;
  return <Step key={data.item?.itemId} next={data} onRated={reload} />;
}

function Step({ next, onRated }: { next: Next; onRated: () => void }) {
  const item = next.item as Item;
  const [feedback, setFeedback] = useState<Feedback | null>(next.feedback);
  // In a viva the examiner asks out loud.
  const spoken = next.mode === 'VIVA' || next.mode === 'CRAM';
  useEffect(() => {
    if (spoken && !next.feedback) readAloud(item.question);
    return stopReading;
  }, [spoken, next.feedback, item.question]);
  return (
    <Page title={next.title}>
      <progress aria-label="Session progress" value={next.answered} max={next.total} />
      <p className="muted">
        {next.answered + 1} of {next.total} · {item.topic}{item.followUp ? ' · follow-up' : ''}
      </p>
      <p className="question">{item.question}</p>
      {canReadAloud() && !feedback && (
        <button type="button" className="link" onClick={() => readAloud(item.question)}>🔊 Hear it</button>
      )}
      {feedback
        ? <FeedbackView item={item} feedback={feedback} onRated={onRated} />
        : <AnswerBox sessionId={next.sessionId} itemId={item.itemId} onAnswered={setFeedback} />}
      <p><Link to="/home">Stop for now</Link></p>
    </Page>
  );
}

function AnswerBox({ sessionId, itemId, onAnswered }: { sessionId: number; itemId: number; onAnswered: (f: Feedback) => void }) {
  const [text, setText] = useState(() => drafts.load(itemId));
  const { busy, error, run } = useAction();
  useEffect(() => drafts.save(itemId, text), [itemId, text]);
  const mic = useDictation((phrase) => setText((old) => `${old} ${phrase}`.trim().slice(0, 2000)));
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      mic.stop();
      void run(async () => {
        const feedback = await api.answer(sessionId, itemId, text);
        drafts.save(itemId, '');
        onAnswered(feedback);
      });
    }}>
      {mic.supported && (
        <button type="button" className={mic.listening ? 'mic on' : 'mic'} onClick={mic.listening ? mic.stop : mic.start}>
          {mic.listening ? '■ Stop' : '🎤 Speak your answer'}
        </button>
      )}
      {mic.interim && <p className="muted" aria-live="polite">{mic.interim}</p>}
      <ErrorBox error={mic.error} />
      <label htmlFor="answer">Your answer</label>
      <textarea id="answer" rows={7} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      <ErrorBox error={error} />
      <button type="submit" disabled={busy}>{busy ? 'Checking…' : text.trim() ? 'Submit' : 'Show answer'}</button>
    </form>
  );
}

const RATINGS: [Rating, string][] = [['KNEW', 'Yes'], ['PARTLY', 'Partly'], ['DIDNT', 'No']];

function FeedbackView({ item, feedback, onRated }: { item: Item; feedback: Feedback; onRated: () => void }) {
  const [covered, setCovered] = useState(() => new Set(feedback.keyPoints.filter((p) => p.covered).map((p) => p.id)));
  const { busy, error, run } = useAction();
  const toggle = (pointId: number) =>
    setCovered((old) => {
      const next = new Set(old);
      if (!next.delete(pointId)) next.add(pointId);
      return next;
    });
  return (
    <section aria-label="Feedback">
      <h2>Your answer</h2>
      <p className="answer">{feedback.yourAnswer || 'Skipped'}</p>
      {feedback.keyPoints.length > 0 && (
        <fieldset>
          <legend>{feedback.aiMarked ? 'Marked by AI' : 'What did you cover?'}</legend>
          {feedback.keyPoints.map((p) => (
            <label key={p.id} className="check">
              <input type="checkbox" checked={covered.has(p.id)} onChange={() => toggle(p.id)} />
              <span>{p.text}</span>
            </label>
          ))}
        </fieldset>
      )}
      {feedback.score !== null && <p>AI estimate: {feedback.score}% of key points.</p>}
      {feedback.tip && <p className="notice">Tip: {feedback.tip}</p>}
      <h2>Model answer</h2>
      <p>{feedback.modelAnswer}</p>
      <h2>Did you know it?</h2>
      <div className="ratings">
        {RATINGS.map(([rating, label]) => (
          <button key={rating} className={rating.toLowerCase()} type="button" disabled={busy}
            onClick={() => void run(async () => {
              await api.rate(feedback.attemptId, rating, feedback.keyPoints.length ? [...covered] : undefined);
              onRated();
            })}>{label}</button>
        ))}
      </div>
      <ErrorBox error={error} />
      <ReportButton questionId={item.questionId} />
    </section>
  );
}
