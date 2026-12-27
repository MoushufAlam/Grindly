import { describe, expect, it } from 'vitest';
import { Interruption, isEcho, pauseNeeded, saysNothing, shouldCutIn } from './pacing';

describe('pacing', () => {
  it('waits longer after a few words than after a full answer', () => {
    expect(pauseNeeded(1000, '')).toBeGreaterThan(pauseNeeded(8000, ''));
  });

  it('is patient when the sentence is clearly not finished', () => {
    expect(pauseNeeded(8000, 'It is unique and')).toBeGreaterThan(pauseNeeded(8000, 'It is unique'));
  });

  it('cuts in on a long answer at a breath, or in the end without one', () => {
    expect(shouldCutIn(20_000, 1000)).toBe(false);
    expect(shouldCutIn(55_000, 0)).toBe(false);
    expect(shouldCutIn(55_000, 300)).toBe(true);
    expect(shouldCutIn(66_000, 0)).toBe(true);
  });

  it('stops for someone talking over the examiner, not for a cough', () => {
    const talk = new Interruption();
    expect([true, true, false, true, true].map((loud) => talk.heard(loud, 100))).not.toContain(true);
    expect(talk.heard(true, 100)).toBe(true);
    const coughs = new Interruption();
    const pattern = [true, true, true, false, false, false, true, true, true, false, false, false];
    expect(pattern.map((loud) => coughs.heard(loud, 100))).not.toContain(true);
  });

  it('recognises the examiner in the loudspeaker', () => {
    const question = 'What is the difference between IN and EXISTS?';
    expect(isEcho('the difference between in and', question)).toBe(true);
    expect(isEcho('In checks a list but exists checks if any row is there', question)).toBe(false);
    expect(isEcho('EXISTS', question)).toBe(false);
  });

  it('does not take "okay sir" as an answer', () => {
    expect(saysNothing('Okay, sir.')).toBe(true);
    expect(saysNothing('')).toBe(true);
    expect(saysNothing('Yes')).toBe(false);
    expect(saysNothing('Okay, it is a key')).toBe(false);
  });
});
