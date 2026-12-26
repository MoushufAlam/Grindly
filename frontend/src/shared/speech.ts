// Speech built into the browser. We never record or store audio ourselves.
import { useCallback, useEffect, useRef, useState } from 'react';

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
  network: 'Voice needs an internet connection. You can type instead.',
};

/** Turns speech into text, passing each finished phrase to onPhrase. */
export function useDictation(onPhrase: (phrase: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const active = useRef<Recognition | null>(null);
  const phrase = useRef(onPhrase);
  phrase.current = onPhrase;

  const stop = useCallback(() => {
    const recognition = active.current;
    active.current = null;
    recognition?.stop();
    setListening(false);
    setInterim('');
  }, []);

  const start = useCallback(() => {
    const Class = recognitionClass();
    if (!Class) return;
    window.speechSynthesis?.cancel(); // do not transcribe the question being read out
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
      if (e.error === 'no-speech') return;
      setError(ERRORS[e.error] ?? 'Voice stopped working. You can type instead.');
      stop();
    };
    // Browsers stop after a pause; keep going until the student presses stop.
    recognition.onend = () => {
      if (active.current === recognition) recognition.start();
    };
    active.current = recognition;
    setError('');
    setListening(true);
    recognition.start();
  }, [stop]);

  useEffect(() => () => {
    const recognition = active.current;
    active.current = null;
    recognition?.abort();
  }, []);

  return { supported: recognitionClass() !== undefined, listening, interim, error, start, stop };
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
