import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, type Feedback, type Item, type Next } from '../../api/client';
import { drafts } from '../../shared/drafts';
import { Code } from '../../shared/Code';
import { ErrorBox, Loading, useAction, useLoad } from '../../shared/ui';
import { DictateButton } from '../viva/DictateButton';
import { canSpeak, hush, speak } from '../viva/speaker';
import { VivaPage } from '../viva/VivaPage';
import { FeedbackView } from './FeedbackView';
import { SummaryView } from './SummaryView';

export function SessionPage() {
  const id = Number(useParams().id);
  const { data, error, loading, reload } = useLoad(() => api.next(id), [id]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data || (loading && data.sessionId !== id)) return <Loading />;
  if (data.mode === 'VIVA' || data.mode === 'CRAM') return <VivaPage key={id} sessionId={id} first={data} />;
  if (data.done) return <SummaryView sessionId={id} />;
  return <Step key={data.item?.itemId} next={data} onRated={reload} />;
}

function Step({ next, onRated }: { next: Next; onRated: () => void }) {
  const item = next.item as Item;
  const [feedback, setFeedback] = useState<Feedback | null>(next.feedback);
  useEffect(() => hush, []);
  useEffect(() => {
    document.title = `${next.title} · Grindly`;
  }, [next.title]);
  return (
    <div className="step">
      <h1 className="sr">{next.title}</h1>
      <div className="step-head">
        <Link to="/home" className="close" aria-label="Close and stop for now">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </Link>
        <progress aria-label="Session progress" value={next.answered} max={next.total} />
        <span className="count">{next.answered + 1} / {next.total}</span>
      </div>
      <div className="chips">
        <span className="chip-tag">{item.topic}</span>
        <span className={`chip-tag ${item.difficulty}`}>{item.difficulty.toLowerCase()}</span>
        {item.followUp && <span className="chip-tag">follow-up</span>}
      </div>
      <p className="question">{item.question}</p>
      <Code code={item.code} />
      {canSpeak() && !feedback && (
        <button type="button" className="link" onClick={() => void speak(item.question, undefined, api.questionVoice(next.sessionId, item.itemId))}>Hear it</button>
      )}
      {feedback
        ? <FeedbackView item={item} feedback={feedback} onRated={onRated} />
        : <AnswerBox sessionId={next.sessionId} itemId={item.itemId} onAnswered={setFeedback} />}
      <p className="stop"><Link to="/home">Stop for now</Link></p>
    </div>
  );
}

function AnswerBox({ sessionId, itemId, onAnswered }: { sessionId: number; itemId: number; onAnswered: (f: Feedback) => void }) {
  const [text, setText] = useState(() => drafts.load(itemId));
  const { busy, error, run } = useAction();
  useEffect(() => drafts.save(itemId, text), [itemId, text]);
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      void run(async () => {
        const feedback = await api.answer(sessionId, itemId, text);
        drafts.save(itemId, '');
        onAnswered(feedback);
      });
    }}>
      <DictateButton onText={(said) => setText((old) => `${old} ${said}`.trim().slice(0, 2000))} />
      <label htmlFor="answer">Your answer</label>
      <textarea id="answer" rows={7} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      <ErrorBox error={error} />
      <button type="submit" disabled={busy}>{busy ? 'Checking…' : text.trim() ? 'Submit' : 'Show answer'}</button>
    </form>
  );
}
