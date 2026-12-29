import { useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox, useAction } from '../../shared/ui';

/** Puts a question on the revision pile, or takes the bookmark off again. */
export function SaveButton({ questionId, saved: first }: { questionId: number; saved: boolean }) {
  const [saved, setSaved] = useState(first);
  const { busy, error, run } = useAction();
  return (
    <>
      <button type="button" className={saved ? 'save on' : 'save'} aria-pressed={saved} disabled={busy}
        onClick={() => void run(async () => {
          await (saved ? api.unsave(questionId) : api.save(questionId));
          setSaved(!saved);
        })}>
        <svg viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M6 4h12v16l-6-4.5L6 20z" /></svg>
        {saved ? 'Saved' : 'Save for later'}
      </button>
      <ErrorBox error={error} />
    </>
  );
}
