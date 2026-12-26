import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, type Feedback, type Next } from '../../api/client';
import { drafts } from '../../shared/drafts';
import { readAloud, useDictation } from '../../shared/speech';
import { ErrorBox, message, Page } from '../../shared/ui';
import { FeedbackView } from './SessionPage';
import { SummaryView } from './SummaryView';

/** Silence after speaking that counts as "I have finished". */
const PAUSE_MS = 3500;

interface Line { who: 'examiner' | 'you'; text: string; itemId?: number }

/** A viva as a conversation: ask aloud, listen, react, move on. */
export function VivaRoom({ first }: { first: Next }) {
  const [turn, setTurn] = useState(first);
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selfMark, setSelfMark] = useState<Feedback | null>(first.feedback);
  const [over, setOver] = useState(first.done);
  const byVoice = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  const [spokeAll, setSpokeAll] = useState(false);
  const mic = useDictation((phrase) => {
    byVoice.current = true;
    setText((old) => `${old} ${phrase}`.trim().slice(0, 2000));
  }, () => setSpokeAll(true));
  const { start, stop, cancel: cancelMic } = mic;
  const item = turn.item;
  const itemId = item?.itemId;
  const question = item?.question;

  const say = useCallback((line: string) => setLines((old) => [...old, { who: 'examiner', text: line }]), []);

  // Ask the current question, then start listening.
  useEffect(() => {
    if (!question || !itemId || over || selfMark) return;
    setLines((old) => (old.some((l) => l.itemId === itemId) ? old : [...old, { who: 'examiner', text: question, itemId }]));
    setText(drafts.load(itemId));
    byVoice.current = false;
    const hush = readAloud(question, start);
    return () => {
      hush();
      cancelMic();
    };
    // Only a new question should be asked again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  const advance = useCallback(async () => {
    const next = await api.next(turn.sessionId);
    setSelfMark(null);
    if (next.done) setOver(true);
    else setTurn(next);
  }, [turn.sessionId]);

  const send = useCallback(async (answer: string) => {
    if (!itemId) return;
    cancelMic();
    setSpokeAll(false);
    setBusy(true);
    setError('');
    try {
      const feedback = await api.answer(turn.sessionId, itemId, answer);
      drafts.save(itemId, '');
      setText('');
      setLines((old) => [...old, { who: 'you', text: answer || "I don't know." }]);
      if (!feedback.rating) {
        setSelfMark(feedback); // no AI available: the student marks this one
      } else {
        const reply = feedback.reply ?? 'Okay.';
        say(reply);
        await new Promise<void>((resolve) => void readAloud(reply, resolve));
        await advance();
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }, [advance, cancelMic, itemId, say, turn.sessionId]);

  // A recording that ended in silence is already a finished answer.
  useEffect(() => {
    if (spokeAll && text.trim() && !busy) void send(text);
  }, [spokeAll, text, busy, send]);

  // Send by itself once the student stops talking.
  useEffect(() => {
    if (!mic.listening || mic.interim || !byVoice.current || !text.trim()) return;
    const timer = window.setTimeout(() => void send(text), PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [mic.listening, mic.interim, text, send]);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest' });
  }, [lines, selfMark]);

  if (over) return <SummaryView sessionId={turn.sessionId} />;
  if (!item) return null;
  return (
    <Page title={turn.title}>
      <progress aria-label="Session progress" value={turn.answered} max={turn.total} />
      <p className="muted">{turn.answered + 1} of {turn.total}</p>
      <ol className="chat" aria-live="polite">
        {lines.map((l, i) => <li key={i} className={l.who}>{l.text}</li>)}
        {mic.interim && <li className="you pending">{mic.interim}</li>}
        {busy && !selfMark && <li className="examiner pending">…</li>}
      </ol>
      {selfMark ? (
        <FeedbackView key={selfMark.attemptId} item={item} feedback={selfMark}
          onRated={() => void advance().catch((e: unknown) => setError(message(e)))} />
      ) : (
        <form className="reply" onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}>
          {mic.supported && (
            <button type="button" className={mic.listening ? 'mic on' : 'mic'} disabled={busy || mic.transcribing}
              onClick={mic.listening ? stop : start}>
              {mic.listening ? '■ Listening… pause to send' : mic.transcribing ? 'Writing it down…' : '🎤 Speak'}
            </button>
          )}
          <textarea aria-label="Your answer" rows={3} maxLength={2000} value={text} placeholder="or type here"
            onChange={(e) => {
              // Editing by hand stops the automatic send.
              cancelMic();
              byVoice.current = false;
              setText(e.target.value);
              drafts.save(item.itemId, e.target.value);
            }} />
          <div className="row">
            <button type="submit" disabled={busy || !text.trim()}>Send</button>
            <button type="button" className="secondary" disabled={busy} onClick={() => void send('')}>I don't know</button>
          </div>
        </form>
      )}
      <ErrorBox error={mic.error || error} />
      <div ref={end} />
      <p><Link to="/home">End viva</Link></p>
    </Page>
  );
}
