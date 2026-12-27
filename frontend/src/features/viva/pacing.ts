// When the examiner waits, helps, or cuts in. Times are in milliseconds.

/** Quiet time after a short answer. The student may still be thinking. */
const SHORT_ANSWER_PAUSE = 2200;
/** Quiet time after a proper answer. */
const LONG_ANSWER_PAUSE = 1700;
export const LONG_ANSWER = 4000;
/** Extra patience when the last word shows that more is coming. */
const UNFINISHED_EXTRA = 1500;
const UNFINISHED = /\b(and|but|or|so|because|since|that|which|the|a|an|is|are|was|to|of|in|for|with|like|um|uh|then|if|when)$/i;

/** From here the examiner cuts in at the student's next breath. */
export const CUT_IN_AFTER = 50_000;
/** And here without waiting for one. */
export const CUT_IN_LATEST = 65_000;
export const BREATH = 300;

/** Silence before each nudge. After the last one the examiner simply waits. */
export const NUDGES = [12_000, 25_000];

/** Talking over the examiner for this long stops them. Shorter is a cough or "mm-hm". */
const INTERRUPT_AFTER = 500;
/** A gap this long means it was only a noise. */
const INTERRUPT_GAP = 300;

/** Decides whether the student is talking over the examiner. */
export class Interruption {
  voiceMs = 0;
  private quietMs = 0;

  /** Returns true once the examiner should stop. */
  heard(loud: boolean, passedMs: number): boolean {
    if (loud) {
      this.voiceMs += passedMs;
      this.quietMs = 0;
    } else {
      this.quietMs += passedMs;
      if (this.quietMs >= INTERRUPT_GAP) this.voiceMs = 0;
    }
    return this.voiceMs >= INTERRUPT_AFTER;
  }
}

const plain = (text: string) => text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Loudspeakers can feed the examiner's own voice back into the microphone. */
export function isEcho(heard: string, said: string): boolean {
  const words = plain(heard).split(' ');
  if (words.length < 3) return false;
  const run = Math.ceil(words.length * 0.7);
  const all = ` ${plain(said)} `;
  return words.some((_, i) => i + run <= words.length && all.includes(` ${words.slice(i, i + run).join(' ')} `));
}

const NOT_AN_ANSWER = /^(?:(?:okay|ok|alright|hmm|mhm|um|uh|huh|sir|madam|sure|hi|hello|thanks|thank you)(?: |$))*$/;

/** "Okay sir" said over a question is not an answer to it. */
export function saysNothing(heard: string): boolean {
  return NOT_AN_ANSWER.test(plain(heard));
}

/** How long the examiner takes, from and to, so it never sounds like clockwork. */
export const BEATS = {
  /** Before "okay". */
  react: [50, 200],
  /** Thinking about the answer before replying to it. */
  reply: [150, 400],
  /** Between the reply and a follow-up on the same subject. */
  followUp: [150, 350],
  /** Before a new question. */
  question: [300, 650],
} as const;

/** Waits for a beat, or stops waiting when the call ends. */
export function beat(kind: keyof typeof BEATS, signal: AbortSignal): Promise<void> {
  const [from, to] = BEATS[kind];
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const timer = window.setTimeout(resolve, from + Math.random() * (to - from));
    signal.addEventListener('abort', () => {
      window.clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

export function pauseNeeded(voiceMs: number, heardSoFar: string): number {
  const base = voiceMs >= LONG_ANSWER ? LONG_ANSWER_PAUSE : SHORT_ANSWER_PAUSE;
  return UNFINISHED.test(heardSoFar.trim()) ? base + UNFINISHED_EXTRA : base;
}

export function shouldCutIn(talkedMs: number, quietMs: number): boolean {
  return talkedMs > CUT_IN_LATEST || (talkedMs > CUT_IN_AFTER && quietMs >= BREATH);
}
