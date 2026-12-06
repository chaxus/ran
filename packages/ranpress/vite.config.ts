import { builtinModules } from 'node:module';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const NODE_BUILTINS = new Set([...builtinModules, ...builtinModules.map((m) => `node:${m}`)]);
const EXTERNALS = ['marked', 'minisearch', 'shiki', 'vite'];

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    ssr: true,
    target: 'node24',
    lib: {
      entry: {
        index: resolve(import.meta.dirname, 'src/index.ts'),
        search: resolve(import.meta.dirname, 'src/search.ts'),
        'search-shared': resolve(import.meta.dirname, 'src/search-shared.ts'),
      },
      formats: ['es'],
      fileName: (_format, name) => `${name}.js`,
    },
    rollupOptions: {
      external: (id: string): boolean =>
        NODE_BUILTINS.has(id) || EXTERNALS.some((dep) => id === dep || id.startsWith(`${dep}/`)),
    },
  },
});
