import { defineConfig } from 'vite';

// Two pages: / is the home page (index.html), /generator.html is the robot generator.
export default defineConfig({
  build: { rollupOptions: { input: { index: 'index.html', generator: 'generator.html' } } },
});
