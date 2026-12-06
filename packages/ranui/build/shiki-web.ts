/**
 * IIFE-only facade: keep `bundledThemes` for custom `<r-markdown highlight="...">`
 * theme pairs and omit the unused WASM engine. `highlight.ts` loads its own
 * allowlisted `@shikijs/langs/*` grammars directly, so `bundledLanguages` stays
 * empty here instead of duplicating all `shiki/bundle/web` grammars into both
 * `dist/index.iife.js` and `dist/iife/markdown.iife.js`.
 */
import { createBundledHighlighter } from 'shiki/core';
import { bundledThemes } from 'shiki/themes';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

export const bundledLanguages = {};
export const createHighlighter = createBundledHighlighter({
  langs: bundledLanguages,
  themes: bundledThemes,
  engine: () => createJavaScriptRegexEngine({ forgiving: true }),
});
