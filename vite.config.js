import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
  envPrefix: 'VITE_', // Set VITE_API_BASE in Vercel to the backend API URL.
  build: { chunkSizeWarningLimit: 4000 },
});
