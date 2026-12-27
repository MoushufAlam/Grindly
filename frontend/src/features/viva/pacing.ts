// When the examiner waits, helps, or cuts in. Times are in milliseconds.

/** Quiet time after a short answer. The student may still be thinking. */
const SHORT_ANSWER_PAUSE = 2800;
/** Quiet time after a proper answer. */
const LONG_ANSWER_PAUSE = 2000;
const LONG_ANSWER = 4000;
/** Extra patience when the last word shows that more is coming. */
const UNFINISHED_EXTRA = 1500;
const UNFINISHED = /\b(and|but|or|so|because|since|that|which|the|a|an|is|are|was|to|of|in|for|with|like|um|uh|then|if|when)$/i;

/** From here the examiner cuts in at the student's next breath. */
export const CUT_IN_AFTER = 40_000;
/** And here without waiting for one. */
export const CUT_IN_LATEST = 55_000;
export const BREATH = 300;

/** Silence before each nudge. After the last one the examiner simply waits. */
export const NUDGES = [9_000, 20_000];

export function pauseNeeded(voiceMs: number, heardSoFar: string): number {
  const base = voiceMs >= LONG_ANSWER ? LONG_ANSWER_PAUSE : SHORT_ANSWER_PAUSE;
  return UNFINISHED.test(heardSoFar.trim()) ? base + UNFINISHED_EXTRA : base;
}

export function shouldCutIn(talkedMs: number, quietMs: number): boolean {
  return talkedMs > CUT_IN_LATEST || (talkedMs > CUT_IN_AFTER && quietMs >= BREATH);
}
