// The choices sit on <html> as data-theme and data-colour. public/theme.js applies them at page load.
export const THEMES = { light: 'Light', dark: 'Dark', device: 'Device' };
export const COLOURS = { violet: 'Violet', grey: 'Grey', blue: 'Blue', green: 'Green', amber: 'Amber' };

export type Theme = keyof typeof THEMES;
export type Colour = keyof typeof COLOURS;

export function currentTheme(): Theme {
  const theme = document.documentElement.dataset.theme;
  return theme && theme in THEMES ? (theme as Theme) : 'light';
}

export function currentColour(): Colour {
  const colour = document.documentElement.dataset.colour;
  return colour && colour in COLOURS ? (colour as Colour) : 'violet';
}

export function setTheme(theme: Theme): void {
  save('theme', theme);
}

export function setColour(colour: Colour): void {
  save('colour', colour);
}

function save(name: 'theme' | 'colour', value: string): void {
  document.documentElement.dataset[name] = value;
  try {
    localStorage.setItem(name, value);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}
