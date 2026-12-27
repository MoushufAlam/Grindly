import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Feedback, type Next } from '../../api/client';
import { drafts } from '../../shared/drafts';
import { message } from '../../shared/ui';
import { commandIn, type Command } from './commands';
import { beat } from './pacing';
import type { Microphone } from './microphone';
import { hush, type LineName, lineText, resetVoice, speak, speakLine } from './speaker';

export type Phase = 'speaking' | 'listening' | 'thinking';

/** What the examiner is saying now, for captions. */
export interface Line { reply: string; question: string }

const ACKS: LineName[] = ['ok1', 'ok2', 'ok3', 'ok4'];
const STOPS: LineName[] = ['stop1', 'stop2'];
const NUDGE_LINES: LineName[] = ['time', 'stuck'];

function oneOf(names: LineName[]): LineName {
  return names[Math.floor(Math.random() * names.length)] as LineName;
}

/** Starts fetching speech early. A failure is dealt with when it is played. */
function early(clip: Promise<Blob>): Promise<Blob> {
  clip.catch(() => {});
  return clip;
}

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
    resetVoice();
    /** The short "okay" said while the answer is being marked. */
    let acknowledged = Promise.resolve();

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

    const say = async (text: string, clip: Promise<Blob>, next: Line) => {
      await acknowledged;
      signal.throwIfAborted();
      setLine(next);
      setPhase('speaking');
      await speak(text, signal, clip);
      signal.throwIfAborted();
    };

    const sayReply = async (reply: string, clip: Promise<Blob>) => {
      await acknowledged;
      await beat('reply', signal);
      await say(reply, clip, { reply, question: '' });
    };

    const sayLine = async (name: LineName, question = '') => {
      await acknowledged;
      signal.throwIfAborted();
      setLine({ reply: lineText(name), question });
      setPhase('speaking');
      await speakLine(name, signal);
      signal.throwIfAborted();
    };

    const hear = async (question: string): Promise<string | Command> => {
      setPhase('listening');
      const pressed = new Promise<string | Command>((resolve, reject) => {
        answerNow.current = resolve;
        signal.addEventListener('abort', () => reject(signal.reason as Error), { once: true });
      });
      if (!mic) return pressed;
      const stopListening = new AbortController();
      try {
        const quiet = AbortSignal.any([signal, stopListening.signal]);
        const spoken = mic.listen({
          signal: quiet,
          onPause: setPause,
          onHeard: (cutIn) => {
            setPhase('thinking');
            // Not every time, or it sounds like a machine.
            if (cutIn) acknowledged = speakLine(oneOf(STOPS), signal);
            else if (Math.random() < 0.6) {
              acknowledged = beat('react', signal).then(() => speakLine(oneOf(ACKS), signal));
            }
          },
          onSilence: async (nudge) => {
            const name = NUDGE_LINES[nudge];
            if (!name) return;
            setPhase('speaking');
            setLine({ reply: lineText(name), question });
            await speakLine(name, quiet);
            if (!quiet.aborted) setPhase('listening');
          },
        });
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
      let reply = '';
      let replyClip: Promise<Blob> | null = null;
      let greeting: LineName | null = first.answered > 0 ? 'back' : 'welcome';
      while (!next.done && next.item) {
        const { itemId, question } = next.item;
        setTurn(next);
        if (next.feedback) {
          await markYourself(next.feedback);
          next = await reliably(() => api.next(first.sessionId));
          continue;
        }
        const wantsVoice = mic !== null || soundOn.current;
        const questionClip = wantsVoice ? early(api.questionVoice(first.sessionId, itemId)) : null;
        if (mic) {
          if (greeting) await sayLine(greeting);
          if (reply && replyClip) await sayReply(reply, replyClip);
          if (!greeting) await beat(next.item.followUp ? 'followUp' : 'question', signal);
          if (questionClip) await say(question, questionClip, { reply, question });
        } else {
          setLine({ reply, question });
          // When typing there is no need to wait for the voice.
          if (questionClip) void speak(question, signal, questionClip);
        }
        greeting = null;

        let answer: string | null = null;
        while (answer === null) {
          let said: string | Command;
          try {
            said = await hear(question);
          } catch (e) {
            signal.throwIfAborted();
            setError(message(e));
            await untilStudentActs();
            setError('');
            continue;
          }
          if (said === 'repeat') await say(question, early(api.questionVoice(first.sessionId, itemId)), { reply: '', question });
          else if (said === 'skip') answer = '';
          else if (said.trim()) answer = said.trim().slice(0, 2000);
          else await sayLine('again', question);
        }

        setPhase('thinking');
        const spokenAnswer = answer;
        const feedback = await reliably(() => api.answer(first.sessionId, itemId, spokenAnswer));
        drafts.save(itemId, '');
        reply = feedback.reply ?? '';
        replyClip = mic && reply ? early(api.replyVoice(feedback.attemptId)) : null;
        if (!feedback.rating) await markYourself(feedback); // no AI available
        next = await reliably(() => api.next(first.sessionId));
      }
      if (mic) {
        if (reply && replyClip) await sayReply(reply, replyClip);
        await beat('question', signal);
        await sayLine('bye');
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
