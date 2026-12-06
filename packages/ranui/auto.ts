/**
 * Ultra-lightweight (< 1 kB gzip) lazy custom-element loader for `ranui`.
 *
 * Scans the DOM for `<r-*>` tags and dynamically imports only the component chunks
 * actually present on the page, observing future DOM mutations via `MutationObserver`.
 *
 * @example
 * ```ts
 * import { startAutoLoader } from 'ranui/auto';
 * const stop = startAutoLoader();
 * ```
 */

const LOADERS: Record<string, () => Promise<unknown>> = {
  'r-attachments': () => import('./components/attachments/index.ts'),
  'r-button': () => import('./components/button/index.ts'),
  'r-card': () => import('./components/card/index.ts'),
  'r-checkbox': () => import('./components/checkbox/index.ts'),
  'r-colorpicker': () => import('./components/colorpicker/index.ts'),
  'r-content': () => import('./components/popover/content/index.ts'),
  'r-conversation': () => import('./components/conversation/index.ts'),
  'r-disclosure-row': () => import('./components/disclosure-row/index.ts'),
  'r-dropdown': () => import('./components/dropdown/index.ts'),
  'r-fan-gallery': () => import('./components/fan-gallery/index.ts'),
  'r-glass': () => import('./components/glass/index.ts'),
  'r-icon': () => import('./components/icon/index.ts'),
  'r-img': () => import('./components/image/index.ts'),
  'r-input': () => import('./components/input/index.ts'),
  'r-link': () => import('./components/link/index.ts'),
  'r-loading': () => import('./components/loading/index.ts'),
  'r-markdown': () => import('./components/markdown/index.ts'),
  'r-math': () => import('./components/math/index.ts'),
  'r-menubar': () => import('./components/menubar/index.ts'),
  'r-mermaid': () => import('./components/mermaid/index.ts'),
  'r-message': () => import('./components/message/index.ts'),
  'r-modal': () => import('./components/modal/index.ts'),
  'r-player': () => import('./components/player/index.ts'),
  'r-popover': () => import('./components/popover/index.ts'),
  'r-progress': () => import('./components/progress/index.ts'),
  'r-radar': () => import('./components/radar/index.ts'),
  'r-reasoning': () => import('./components/reasoning/index.ts'),
  'r-route': () => import('./components/route/index.ts'),
  'r-router': () => import('./components/router/index.ts'),
  'r-scratch': () => import('./components/scratch/index.ts'),
  'r-section': () => import('./components/section/index.ts'),
  'r-select': () => import('./components/select/index.ts'),
  'r-skeleton': () => import('./components/skeleton/index.ts'),
  'r-state-dot': () => import('./components/state-dot/index.ts'),
  'r-surface-switch': () => import('./components/surface-switch/index.ts'),
  'r-tab': () => import('./components/tab/index.ts'),
  'r-tabpane': () => import('./components/tabpane/index.ts'),
  'r-theme-switch': () => import('./components/theme-switch/index.ts'),
  'r-token-meter': () => import('./components/token-meter/index.ts'),
  'r-tool-card': () => import('./components/tool-card/index.ts'),
  'r-voice-button': () => import('./components/voice-button/index.ts'),
};

const pending = new Map<string, Promise<void>>();

/** Load a single `<r-*>` custom element definition on demand. Idempotent. */
export const loadElement = (tagName: string): Promise<void> => {
  const tag = tagName.toLowerCase();
  const loader = LOADERS[tag];
  if (!loader) return Promise.resolve();
  if (typeof customElements !== 'undefined' && customElements.get(tag)) return Promise.resolve();
  let task = pending.get(tag);
  if (!task) {
    task = loader()
      .then(() => undefined)
      .catch(() => {
        pending.delete(tag);
      });
    pending.set(tag, task);
  }
  return task;
};

/** Scan `root` (defaults to `document`) and load every undefined `<r-*>` tag found. */
export const hydrateElements = (root?: ParentNode): Promise<void[]> => {
  const target = root ?? (typeof document !== 'undefined' ? document : undefined);
  if (!target) return Promise.resolve([]);
  const tags = new Set<string>();
  const collect = (node: ParentNode): void => {
    if ('tagName' in node && typeof (node as Element).tagName === 'string') {
      const t = (node as Element).tagName.toLowerCase();
      if (t.startsWith('r-') && t in LOADERS) tags.add(t);
    }
    const els = node.querySelectorAll?.('*');
    if (!els) return;
    for (let i = 0; i < els.length; i++) {
      const t = els[i]!.tagName.toLowerCase();
      if (t.startsWith('r-') && t in LOADERS) tags.add(t);
    }
  };
  collect(target);
  return Promise.all([...tags].map((t) => loadElement(t)));
};

/**
 * Hydrate all `<r-*>` elements currently in `root` and automatically load any added later.
 * Returns a `disconnect()` cleanup function.
 */
export const startAutoLoader = (root?: Node): (() => void) => {
  const target = root ?? (typeof document !== 'undefined' ? document.documentElement : undefined);
  if (!target) return () => undefined;
  void hydrateElements(target as ParentNode);
  if (typeof MutationObserver === 'undefined') return () => undefined;
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const added of m.addedNodes) {
        if (added.nodeType === 1) void hydrateElements(added as ParentNode);
      }
    }
  });
  observer.observe(target, { childList: true, subtree: true });
  return () => observer.disconnect();
};

/** All `<r-*>` custom element tags supported by `ranui/auto`. */
export const AUTO_TAGS: readonly string[] = Object.keys(LOADERS);
