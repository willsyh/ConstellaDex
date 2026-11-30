import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vite';

// `npm run dev:phone` serves over HTTPS on the LAN: phones only allow the camera
// and motion sensors on secure origins.
export default defineConfig(({ mode }) => ({
  // Relative asset URLs are required when the build runs inside a native WebView.
  base: './',
  plugins: [react(), ...(mode === 'phone' ? [basicSsl()] : [])],
  server: mode === 'phone' ? { host: true } : undefined,
}));
