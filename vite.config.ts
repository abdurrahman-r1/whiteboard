import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'katex-vendor',
              test: /node_modules[\\/]katex/,
            },
          ],
        },
      },
    },
  },
});
