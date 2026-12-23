import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The proxy keeps API calls same-origin, so the refresh cookie works in development
const proxy = { '/api': 'https://ministorebackend-73cy.onrender.com' };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 5173, proxy },
});
