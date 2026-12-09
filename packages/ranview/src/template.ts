import { isSSR } from './env';

/**
 * Compile a static HTML fragment into a reusable `<template>` cloner.
 *
 * Mirrors SolidJS's `template()` fast path without requiring a compiler: the
 * HTML string is parsed once on first call, and every subsequent invocation
 * performs a native C++ `cloneNode(true)` rather than repeated JS→DOM
 * `createElement` / `setAttribute` / `appendChild` calls.
 */
export function template<T extends HTMLElement = HTMLElement>(html: string): () => T {
  let cached: T | null = null;
  return () => {
    if (isSSR) {
      throw new Error('ranview template() requires a browser DOM environment.');
    }
    if (!cached) {
      const tpl = document.createElement('template');
      tpl.innerHTML = html.trim();
      const root = tpl.content.firstElementChild;
      if (!root) {
        throw new Error('ranview template() requires a non-empty root HTML element.');
      }
      cached = root as T;
    }
    return cached.cloneNode(true) as T;
  };
}
