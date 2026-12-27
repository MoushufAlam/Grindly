import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Feedback, type Next } from '../../api/client';
import { drafts } from '../../shared/drafts';
import { message } from '../../shared/ui';
import { commandIn, type Command } from './commands';
import type { Microphone } from './microphone';
import { hush, speak } from './speaker';

export type Phase = 'speaking' | 'listening' | 'thinking';

/** What the examiner is saying now, for captions. */
export interface Line { reply: string; question: string }

interface Options {
  first: Next;
  /** Null when the student chose to type. */
  mic: Microphone | null;
  sound: boolean;
  onOver: () => void;
}

/**
 * The conversation: greet, ask, listen, react, move on. It is one async loop, so there is a
 * single place that decides what happens next. Leaving the page aborts it.
 */
export function useCall({ first, mic, sound, onOver }: Options) {
  const [turn, setTurn] = useState(first);
  const [phase, setPhase] = useState<Phase>('speaking');
  const [line, setLine] = useState<Line>({ reply: '', question: '' });
  const [pause, setPause] = useState(0);
  const [error, setError] = useState('');
  const [selfMark, setSelfMark] = useState<Feedback | null>(null);
  // Whatever the loop is waiting for the student to do.
  const answerNow = useRef<((said: string | Command) => void) | null>(null);
  const carryOn = useRef<(() => void) | null>(null);
  const soundOn = useRef(sound);
  soundOn.current = sound;
  const over = useRef(onOver);
  over.current = onOver;

  useEffect(() => {
    if (!sound) hush();
  }, [sound]);

  useEffect(() => {
    const leaving = new AbortController();
    const { signal } = leaving;

    const untilStudentActs = () =>
      new Promise<void>((resolve, reject) => {
        carryOn.current = resolve;
        signal.addEventListener('abort', () => reject(signal.reason as Error), { once: true });
      });

    /** Keeps the student's answer safe through a lost connection: they press "try again". */
    const reliably = async <T,>(work: () => Promise<T>): Promise<T> => {
      for (;;) {
        try {
          const result = await work();
          signal.throwIfAborted();
          return result;
        } catch (e) {
          signal.throwIfAborted();
          setError(message(e));
          await untilStudentActs();
          setError('');
        }
      }
    };

    const say = async (text: string, next: Line) => {
      setLine(next);
      // When typing there is no need to wait for the voice.
      if (!mic) {
        if (soundOn.current) void speak(text, signal);
        return;
      }
      setPhase('speaking');
      await speak(text, signal);
      signal.throwIfAborted();
    };

    const hear = async (): Promise<string | Command> => {
      setPhase('listening');
      const pressed = new Promise<string | Command>((resolve, reject) => {
        answerNow.current = resolve;
        signal.addEventListener('abort', () => reject(signal.reason as Error), { once: true });
      });
      if (!mic) return pressed;
      const stopListening = new AbortController();
      try {
        const spoken = mic.listen({ onPause: setPause, onHeard: () => setPhase('thinking'), signal: AbortSignal.any([signal, stopListening.signal]) });
        const said = await Promise.race([pressed, spoken]);
        return commandIn(said) ?? said;
      } finally {
        stopListening.abort();
        answerNow.current = null;
      }
    };

    const markYourself = async (feedback: Feedback) => {
      setSelfMark(feedback);
      await untilStudentActs();
      setSelfMark(null);
    };

    const converse = async () => {
      let next = first;
      let reply = !mic ? '' : first.answered > 0
        ? 'Welcome back. Let us continue.'
        : 'Hello, and welcome. I will ask you some questions. Take your time, and answer in your own words.';
      while (!next.done && next.item) {
        const { itemId, question } = next.item;
        setTurn(next);
        if (next.feedback) {
          await markYourself(next.feedback);
          next = await reliably(() => api.next(first.sessionId));
          continue;
        }
        if (mic && reply) await say(reply, { reply, question: '' });
        await say(mic ? question : `${reply} ${question}`, { reply, question });

        let answer: string | null = null;
        while (answer === null) {
          let said: string | Command;
          try {
            said = await hear();
          } catch (e) {
            signal.throwIfAborted();
            setError(message(e));
            await untilStudentActs();
            setError('');
            continue;
          }
          if (said === 'repeat') await say(question, { reply: '', question });
          else if (said === 'skip') answer = '';
          else if (said.trim()) answer = said.trim().slice(0, 2000);
          else await say('Sorry, I did not catch that. Could you say it again?', { reply: 'Sorry, I did not catch that.', question });
        }

        setPhase('thinking');
        const spokenAnswer = answer;
        const feedback = await reliably(() => api.answer(first.sessionId, itemId, spokenAnswer));
        drafts.save(itemId, '');
        reply = feedback.reply ?? (feedback.rating ? 'Okay.' : '');
        if (!feedback.rating) await markYourself(feedback); // no AI available
        next = await reliably(() => api.next(first.sessionId));
      }
      if (mic) {
        if (reply) await say(reply, { reply, question: '' });
        const bye = 'That was the last question. Thank you, and well done.';
        await say(bye, { reply: bye, question: '' });
      }
      over.current();
    };

    converse().catch((e: unknown) => {
      if (!signal.aborted) setError(message(e));
    });
    return () => leaving.abort();
    // One call is one conversation; it does not restart while it runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const answer = useCallback((said: string | Command) => answerNow.current?.(said), []);
  const resume = useCallback(() => carryOn.current?.(), []);
  return { turn, phase, line, pause, error, selfMark, answer, resume };
}
