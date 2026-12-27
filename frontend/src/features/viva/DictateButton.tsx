import { useEffect, useRef, useState } from 'react';
import { ErrorBox, message } from '../../shared/ui';
import { Microphone } from './microphone';

/** Speak instead of typing on a practice question. */
export function DictateButton({ onText }: { onText: (text: string) => void }) {
  const [state, setState] = useState<'idle' | 'listening' | 'writing'>('idle');
  const [error, setError] = useState('');
  const mic = useRef<Microphone | null>(null);
  const leaving = useRef<AbortController | null>(null);
  useEffect(() => () => leaving.current?.abort(), []);
  if (!Microphone.supported()) return null;

  const listen = async () => {
    const { signal } = (leaving.current = new AbortController());
    setError('');
    setState('listening');
    try {
      mic.current = await Microphone.open();
    } catch {
      setState('idle');
      setError('Allow the microphone to speak, or type instead.');
      return;
    }
    try {
      const text = await mic.current.listen({
        signal, onPause: () => {}, onHeard: () => setState('writing'),
      });
      if (text) onText(text);
    } catch (e) {
      if (!signal.aborted) setError(message(e));
    } finally {
      mic.current.close();
      mic.current = null;
      setState('idle');
    }
  };
  return (
    <>
      <button type="button" className={state === 'listening' ? 'mic on' : 'mic secondary'} disabled={state === 'writing'}
        onClick={() => (state === 'listening' ? mic.current?.finish() : void listen())}>
        {state === 'listening' ? 'Listening… tap when done' : state === 'writing' ? 'Writing it down…' : 'Speak your answer'}
      </button>
      <ErrorBox error={error} />
    </>
  );
}
