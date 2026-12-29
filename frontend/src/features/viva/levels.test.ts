import { afterEach, expect, test, vi } from 'vitest';
import { clockText, keepChoice, lastChoice, LEVELS } from './levels';

function storage(value: string | null) {
  const kept = { value };
  vi.stubGlobal('localStorage', {
    getItem: () => kept.value,
    setItem: (_: string, v: string) => { kept.value = v; },
  });
}
afterEach(() => vi.unstubAllGlobals());

test('remembers the last choice', () => {
  storage(null);
  expect(lastChoice()).toEqual({ level: 2, minutes: 10 });
  keepChoice({ level: 4, minutes: 5 });
  expect(lastChoice()).toEqual({ level: 4, minutes: 5 });
});

test('ignores a broken or old choice', () => {
  storage('not json');
  expect(lastChoice()).toEqual({ level: 2, minutes: 10 });
  storage('{"level":9,"minutes":7}');
  expect(lastChoice()).toEqual({ level: 2, minutes: 10 });
});

test('writes time as a clock', () => {
  expect(clockText(600)).toBe('10:00');
  expect(clockText(65)).toBe('1:05');
  expect(LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5]);
});
