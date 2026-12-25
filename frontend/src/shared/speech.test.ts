import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDictation } from './speech';

class FakeRecognition {
  static last: FakeRecognition;
  starts = 0;
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  constructor() {
    FakeRecognition.last = this;
  }
  start() {
    this.starts++;
  }
  stop() {
    this.onend?.();
  }
  abort() {}
}

describe('useDictation', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('passes on finished phrases and keeps listening until stopped', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    const phrases: string[] = [];
    const { result } = renderHook(() => useDictation((p) => phrases.push(p)));
    act(() => result.current.start());
    const fake = FakeRecognition.last;
    act(() => fake.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: ' it is unique ' } }] }));
    act(() => fake.onend?.());
    expect(phrases).toEqual(['it is unique']);
    expect(fake.starts).toBe(2);
    act(() => result.current.stop());
    expect(fake.starts).toBe(2);
    expect(result.current.listening).toBe(false);
  });
});
