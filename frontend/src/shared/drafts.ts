// Typed answers are kept on this device until the server has them.
const PREFIX = 'draft:';

export const drafts = {
  load(itemId: number): string {
    try {
      return localStorage.getItem(PREFIX + itemId) ?? '';
    } catch {
      return '';
    }
  },
  save(itemId: number, text: string): void {
    try {
      if (text) localStorage.setItem(PREFIX + itemId, text);
      else localStorage.removeItem(PREFIX + itemId);
    } catch {
      // Storage can be full or blocked; typing still works.
    }
  },
  clearAll(): void {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
    } catch {
      // Nothing to clear if storage is blocked.
    }
  },
};
