import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // The API's CORS allows only 5173, so fail instead of quietly moving to another port.
  server: { port: 5173, strictPort: true },
});
