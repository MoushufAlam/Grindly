import { describe, expect, it } from 'vitest';
import { pauseNeeded, shouldCutIn } from './pacing';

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
});
