import { useState } from 'react';
import { api, type Feedback, type Item, type Rating } from '../../api/client';
import { ErrorBox, useAction } from '../../shared/ui';
import { SaveButton } from '../revision/SaveButton';
import { ReportButton } from './ReportButton';

const RATINGS: [Rating, string][] = [['KNEW', 'Yes'], ['PARTLY', 'Partly'], ['DIDNT', 'No']];

const EMOJI: Record<Rating, string> = { KNEW: '😎', PARTLY: '🤔', DIDNT: '🌱' };

export function FeedbackView({ item, feedback, onRated }: { item: Item; feedback: Feedback; onRated: () => void }) {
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
      <div className="model">
        <h2>Model answer</h2>
        <p>{feedback.modelAnswer}</p>
      </div>
      <h2>Did you know it?</h2>
      <div className="ratings">
        {RATINGS.map(([rating, label]) => (
          <button key={rating} className={rating.toLowerCase()} type="button" disabled={busy}
            onClick={() => void run(async () => {
              await api.rate(feedback.attemptId, rating, feedback.keyPoints.length ? [...covered] : undefined);
              onRated();
            })}><b aria-hidden="true">{EMOJI[rating]}</b>{label}</button>
        ))}
      </div>
      <ErrorBox error={error} />
      <SaveButton questionId={item.questionId} saved={item.saved} />
      <ReportButton questionId={item.questionId} />
    </section>
  );
}
