import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    // Same origin in development, so cookies and CSRF work without CORS.
    proxy: { '/api': process.env.API_URL ?? 'http://localhost:8080' },
  },
});
