// The speech recognition built into some browsers. It is free and instant, but often missing
// or broken (Edge, Brave), so the recording in microphone.ts always covers for it.

interface Result { isFinal: boolean; 0: { transcript: string } }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}

let broken = false;

export interface Recogniser {
  /** What has been heard up to now. */
  soFar(): string;
  /** Stops and returns what was heard, or '' if it did not work. */
  finish(): Promise<string>;
  abort(): void;
}

export function browserRecognition(): Recogniser | null {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
  const Class = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  // Android cannot share the microphone between this and the recording.
  if (!Class || broken || /Android/i.test(navigator.userAgent)) return null;

  const recognition = new Class();
  recognition.lang = 'en-IN';
  recognition.continuous = true;
  recognition.interimResults = true;
  let earlier = '';
  let current = '';
  let running = true;
  let ended: () => void = () => {};
  const text = () => `${earlier} ${current}`.replace(/\s+/g, ' ').trim();

  recognition.onresult = (e) => {
    current = Array.from(e.results, (r) => r[0].transcript).join(' ');
  };
  recognition.onerror = (e) => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    broken = true;
    running = false;
    earlier = '';
    current = '';
  };
  recognition.onend = () => {
    if (!running) {
      ended();
      return;
    }
    // Browsers stop after a while; carry on where it left off.
    earlier = text();
    current = '';
    try {
      recognition.start();
    } catch {
      running = false;
    }
  };
  try {
    recognition.start();
  } catch {
    return null;
  }
  return {
    soFar: text,
    finish: async () => {
      if (!running) return text();
      running = false;
      await new Promise<void>((resolve) => {
        ended = resolve;
        window.setTimeout(resolve, 1200);
        recognition.stop();
      });
      return text();
    },
    abort: () => {
      running = false;
      recognition.abort();
    },
  };
}
