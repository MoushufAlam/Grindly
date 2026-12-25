import { useState } from 'react';
import { api, type ReportReason } from '../../api/client';
import { Form, useAction } from '../../shared/ui';

export function ReportButton({ questionId }: { questionId: number }) {
  const [reason, setReason] = useState<ReportReason>('WRONG_ANSWER');
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();
  if (sent) return <p role="status" className="muted">Thank you. We will check it.</p>;
  return (
    <details>
      <summary>Report a problem</summary>
      <Form button="Send report" busy={busy} error={error}
        onSubmit={() => void run(async () => {
          await api.report(questionId, reason, details);
          setSent(true);
        })}>
        <div className="field">
          <label htmlFor="reason">What is wrong?</label>
          <select id="reason" value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
            <option value="WRONG_ANSWER">The answer is wrong</option>
            <option value="WRONG_QUESTION">The question is wrong or unclear</option>
            <option value="UNFAIR_MARKING">The marking was unfair</option>
            <option value="OTHER">Something else</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="details">Details (optional, no personal information)</label>
          <textarea id="details" rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
        </div>
      </Form>
    </details>
  );
}
