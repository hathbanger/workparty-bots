import { defineConfig } from 'vite';

// Two pages: / is the home page (index.html), /generator.html is the Tin Can Crew generator.
export default defineConfig({
  build: { rollupOptions: { input: { index: 'index.html', generator: 'generator.html' } } },
});
