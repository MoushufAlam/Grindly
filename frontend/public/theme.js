// Runs before the page is drawn, so a dark page never flashes white. The choice is saved by src/shared/theme.ts.
try {
  document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light';
} catch {
  // Storage is blocked: the light theme is used.
}
