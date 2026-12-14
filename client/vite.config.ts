import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Makes the "@/" alias from tsconfig.app.json work in Vite too
  resolve: { tsconfigPaths: true },
});
