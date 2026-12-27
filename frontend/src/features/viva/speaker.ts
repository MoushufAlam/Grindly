// The examiner's voice, using the voices already on the device.

const PREFERRED = [/neerja.*natural/i, /en.IN.*natural/i, /neerja|heera|kajal|veena/i];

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

export function canSpeak(): boolean {
  return 'speechSynthesis' in window;
}

export function hush(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}

/** Says something and resolves when it has been said, or at once if stopped. */
export function speak(text: string, signal?: AbortSignal): Promise<void> {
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
