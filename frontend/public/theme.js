// Runs before the page is drawn, so a dark page never flashes white. The choices are saved by src/shared/theme.ts.
try {
  document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light';
  document.documentElement.dataset.colour = localStorage.getItem('colour') || 'violet';
} catch {
  // Storage is blocked: the light violet theme is used.
}
