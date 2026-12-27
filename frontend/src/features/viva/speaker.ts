// The examiner's voice: a natural recorded one, or the device's own voice when that is not available.
import { currentVoice } from '../../shared/voice';
import lines from './lines.json';

export type LineName = keyof typeof lines;
/** Recorded speech: a file address, or audio still on its way from the server. */
type Clip = string | Promise<Blob>;

const CLIP_WAIT_MS = 7000;
const PREFERRED = [/neerja.*natural/i, /en.IN.*natural/i, /neerja|heera|kajal|veena/i];

const player = typeof Audio === 'undefined' ? null : new Audio();
/** Set when the natural voice failed, so the examiner does not change voice at every line. */
let deviceOnly = false;

/** Called when a call starts: gives the natural voice another chance. */
export function resetVoice(): void {
  deviceOnly = false;
}

export function lineText(name: LineName): string {
  return lines[name];
}

/** Says one of the examiner's fixed lines. */
export function speakLine(name: LineName, signal?: AbortSignal): Promise<void> {
  return speak(lines[name], signal, `/voice/${currentVoice()}/${name}.mp3`);
}

/** Lets the student hear a voice before choosing it. */
export async function sampleVoice(id: string): Promise<void> {
  resetVoice();
  await speak(lines.sample, undefined, `/voice/${id}/sample.mp3`);
}

export function canSpeak(): boolean {
  return 'speechSynthesis' in window;
}

export function hush(): void {
  player?.pause();
  if (canSpeak()) window.speechSynthesis.cancel();
}

/** Says something and resolves when it has been said, or at once if stopped. */
export async function speak(text: string, signal?: AbortSignal, clip?: Clip): Promise<void> {
  if (signal?.aborted) return;
  if (clip && player && !deviceOnly) {
    let made = '';
    try {
      const address = typeof clip === 'string' ? clip : (made = URL.createObjectURL(await soon(clip)));
      if (signal?.aborted) return;
      await play(player, address, signal);
      return;
    } catch {
      deviceOnly = true;
    } finally {
      if (made) URL.revokeObjectURL(made);
    }
  }
  await speakOnDevice(text, signal);
}

function soon<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('Too slow')), CLIP_WAIT_MS);
    work.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}

function play(audio: HTMLAudioElement, address: string, signal?: AbortSignal): Promise<void> {
  hush();
  return new Promise((resolve, reject) => {
    const over = new AbortController();
    const settle = (finish: () => void) => () => {
      over.abort();
      finish();
    };
    // "pause" also covers being stopped by hush().
    audio.src = address;
    audio.addEventListener('ended', settle(resolve), { signal: over.signal });
    audio.addEventListener('error', settle(() => reject(new Error('Cannot play'))), { signal: over.signal });
    signal?.addEventListener('abort', () => audio.pause(), { signal: over.signal });
    audio.play().then(
      () => audio.addEventListener('pause', settle(resolve), { signal: over.signal }),
      settle(() => (signal?.aborted ? resolve() : reject(new Error('Cannot play')))),
    );
  });
}

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const indian = voices.filter((v) => /^en.IN/i.test(v.lang));
  for (const wanted of PREFERRED) {
    const match = indian.find((v) => wanted.test(`${v.lang} ${v.name}`));
    if (match) return match;
  }
  return indian[0]
    ?? voices.find((v) => /^en/i.test(v.lang) && /natural/i.test(v.name))
    ?? voices.find((v) => /^en/i.test(v.lang))
    ?? null;
}

function speakOnDevice(text: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (!canSpeak() || signal?.aborted) {
      resolve();
      return;
    }
    const finish = () => {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
      resolve();
    };
    const stop = () => {
      hush();
      finish();
    };
    // Some browsers never report the end of speech, so there is also a generous limit.
    const timer = window.setTimeout(finish, 3000 + text.length * 95);
    signal?.addEventListener('abort', stop, { once: true });
    hush();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? 'en-IN';
    utterance.rate = 0.97;
    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
  });
}
