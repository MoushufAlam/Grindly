import { beforeEach, describe, expect, it } from 'vitest';
import { drafts } from './drafts';

describe('drafts', () => {
  beforeEach(() => localStorage.clear());

  it('keeps an answer until it is emptied', () => {
    drafts.save(1, 'half an answer');
    expect(drafts.load(1)).toBe('half an answer');
    drafts.save(1, '');
    expect(drafts.load(1)).toBe('');
  });

  it('clears only drafts', () => {
    drafts.save(1, 'a');
    localStorage.setItem('other', 'b');
    drafts.clearAll();
    expect(drafts.load(1)).toBe('');
    expect(localStorage.getItem('other')).toBe('b');
  });
});
