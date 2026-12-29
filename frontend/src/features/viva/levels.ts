// Our own names for how hard a viva is and how long it lasts. The server only knows the numbers.

export interface LevelInfo { level: number; name: string; about: string }

export const LEVELS: LevelInfo[] = [
  { level: 1, name: 'Warm-up', about: 'Easy basics, with a helping hand' },
  { level: 2, name: 'Internal', about: 'Like your class teacher asking' },
  { level: 3, name: 'External', about: 'Like the real exam day' },
  { level: 4, name: 'Grill', about: 'Every answer gets a "why?"' },
  { level: 5, name: 'Topper', about: 'Hard ones, all the way down' },
];

export const TIMES = [
  { minutes: 5, name: 'Chai' },
  { minutes: 10, name: 'Class' },
  { minutes: 20, name: 'Marathon' },
];

export function levelName(level: number): string {
  return LEVELS.find((l) => l.level === level)?.name ?? '';
}

export interface Choice { level: number; minutes: number }

const KEY = 'viva-choice';
const DEFAULT: Choice = { level: 2, minutes: 10 };

/** What the student picked last time, on this device. */
export function lastChoice(): Choice {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Choice>;
    return {
      level: LEVELS.find((l) => l.level === saved.level)?.level ?? DEFAULT.level,
      minutes: TIMES.find((t) => t.minutes === saved.minutes)?.minutes ?? DEFAULT.minutes,
    };
  } catch {
    return DEFAULT;
  }
}

export function keepChoice(choice: Choice): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(choice));
  } catch {
    // Storage is blocked: they simply choose again next time.
  }
}

/** 125 becomes "2:05". */
export function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
