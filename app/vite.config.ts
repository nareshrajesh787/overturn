import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  root: at('./'),
  base: './',
  plugins: [react()],
  server: { fs: { allow: [at('../')] } },
  build: {
    outDir: at('../dist'),
    emptyOutDir: true,
    rollupOptions: { input: { landing: at('./index.html'), clinic: at('./clinic/index.html') } },
  },
});
