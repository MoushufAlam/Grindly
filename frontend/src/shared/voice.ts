// The examiner's voice the student chose. It is kept on this device, like the theme.
const DEFAULT = 'bm_fable';
let chosen: string | null = null;

export function currentVoice(): string {
  if (chosen === null) {
    try {
      const saved = localStorage.getItem('voice');
      // It becomes part of a file address, so only the shape of a voice name is let through.
      chosen = saved && /^[a-z]{2}_[a-z]+$/.test(saved) ? saved : DEFAULT;
    } catch {
      chosen = DEFAULT;
    }
  }
  return chosen;
}

export function setVoice(id: string): void {
  chosen = id;
  try {
    localStorage.setItem('voice', id);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}

/** The second letter of a voice's name says it: "bm_fable", "af_heart". */
export function isWoman(id: string): boolean {
  return id[1] === 'f';
}
