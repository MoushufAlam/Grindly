// When the examiner waits, helps, or cuts in. Times are in milliseconds.

/** Quiet time after a short answer. The student may still be thinking. */
const SHORT_ANSWER_PAUSE = 3500;
/** Quiet time after a proper answer. */
const LONG_ANSWER_PAUSE = 2800;
const LONG_ANSWER = 4000;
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

/** How long the examiner takes, from and to, so it never sounds like clockwork. */
export const BEATS = {
  /** Before "okay". */
  react: [250, 500],
  /** Thinking about the answer before replying to it. */
  reply: [600, 1100],
  /** Between the reply and a follow-up on the same subject. */
  followUp: [500, 800],
  /** Before a new question. */
  question: [1100, 1700],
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
