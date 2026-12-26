// Uses the speech recognition built into the browser. Where that does not work (often Edge),
// it records instead and the server has it transcribed. Audio is never stored.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { canRecord, record, type Recording } from './recorder';
import { message } from './ui';

interface Result { isFinal: boolean; 0: { transcript: string } }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'Allow the microphone to speak, or type instead.',
  'audio-capture': 'No microphone found. You can type instead.',
};

/** Set once the browser's own recognition has failed, so we stop trying it. */
let browserBroken = false;

/**
 * Turns speech into text, passing each finished phrase to onPhrase.
 * onFinished is called when a recording ended because the speaker went quiet.
 */
export function useDictation(onPhrase: (phrase: string) => void, onFinished?: () => void) {
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const active = useRef<Recognition | null>(null);
  const recording = useRef<Recording | null>(null);
  // Changes whenever the current recording is no longer wanted.
  const run = useRef(0);
  const phrase = useRef(onPhrase);
  phrase.current = onPhrase;
  const finished = useRef(onFinished);
  finished.current = onFinished;

  const stop = useCallback(() => {
    const recognition = active.current;
    active.current = null;
    recognition?.stop();
    recording.current?.stop();
    recording.current = null;
    setListening(false);
    setInterim('');
  }, []);

  const startRecording = useCallback(async () => {
    const mine = ++run.current;
    setListening(true);
    try {
      const next = await record((audio, bySilence) => {
        if (run.current !== mine) return;
        recording.current = null;
        setListening(false);
        if (!audio) return;
        setTranscribing(true);
        api.transcribe(audio)
          .then(({ text }) => {
            if (run.current !== mine || !text) return;
            phrase.current(text);
            if (bySilence) finished.current?.();
          })
          .catch((e: unknown) => run.current === mine && setError(message(e)))
          .finally(() => setTranscribing(false));
      });
      if (run.current !== mine) next.cancel();
      else recording.current = next;
    } catch {
      setListening(false);
      setError(ERRORS['not-allowed'] ?? '');
    }
  }, []);

  const start = useCallback(() => {
    window.speechSynthesis?.cancel(); // do not transcribe the question being read out
    setError('');
    const Class = recognitionClass();
    if (!Class || browserBroken) {
      if (canRecord()) void startRecording();
      return;
    }
    const recognition = new Class();
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (e) => {
      let pending = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i] as Result;
        if (result.isFinal) phrase.current(result[0].transcript.trim());
        else pending += result[0].transcript;
      }
      setInterim(pending);
    };
    recognition.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      stop();
      const known = ERRORS[e.error];
      if (!known && canRecord()) {
        browserBroken = true;
        void startRecording();
      } else {
        setError(known ?? 'Voice stopped working. You can type instead.');
      }
    };
    // Browsers stop after a pause; keep going until the student presses stop.
    recognition.onend = () => {
      if (active.current === recognition) recognition.start();
    };
    active.current = recognition;
    setListening(true);
    recognition.start();
  }, [startRecording, stop]);

  /** Stops and forgets anything not yet written down. */
  const cancel = useCallback(() => {
    run.current++;
    const recognition = active.current;
    active.current = null;
    recognition?.abort();
    recording.current?.cancel();
    recording.current = null;
    setListening(false);
    setInterim('');
  }, []);

  useEffect(() => cancel, [cancel]);

  const supported = recognitionClass() !== undefined || canRecord();
  return { supported, listening, transcribing, interim, error, start, stop, cancel };
}

export function canReadAloud(): boolean {
  return 'speechSynthesis' in window;
}

/** Reads text out and calls onDone when finished, or straight away if the browser cannot speak. */
export function readAloud(text: string, onDone?: () => void): () => void {
  let done = false;
  let cancelled = false;
  const finish = () => {
    if (!done && !cancelled) {
      done = true;
      onDone?.();
    }
  };
  // Some browsers never fire "end", so there is also a generous time limit.
  const timer = window.setTimeout(finish, canReadAloud() ? 3000 + text.length * 90 : 0);
  if (canReadAloud()) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.onend = finish;
    window.speechSynthesis.speak(utterance);
  }
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    stopReading();
  };
}

export function stopReading(): void {
  if (canReadAloud()) window.speechSynthesis.cancel();
}
