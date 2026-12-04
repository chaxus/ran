import { afterEach, describe, expect, it, vi } from 'vitest';
import { isUrlCached, networkAllowsDownload, prefetchUrl, prefetchUrls, whenIdle } from '@/utils';

type Globals = Record<string, unknown>;
const g = globalThis as unknown as Globals;

/**
 * Override a global. defineProperty is required: in Node `navigator` is a getter-only
 * accessor, so assigning to it throws a TypeError.
 */
const stub = (values: Globals): (() => void) => {
  const saved = Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(g, key)] as const);
  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(g, key, { value, configurable: true, writable: true });
  }
  return () => {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(g, key, descriptor);
      else delete g[key];
    }
  };
};

let restore: (() => void) | null = null;

afterEach(() => {
  restore?.();
  restore = null;
  vi.restoreAllMocks();
});

describe('whenIdle', () => {
  it('uses requestIdleCallback when available', () => {
    const requestIdleCallback = vi.fn();
    restore = stub({ window: { requestIdleCallback } });
    whenIdle(() => {}, { timeout: 500 });
    expect(requestIdleCallback).toHaveBeenCalledWith(expect.any(Function), { timeout: 500 });
  });

  it('falls back to setTimeout where requestIdleCallback is missing', () => {
    vi.useFakeTimers();
    try {
      restore = stub({ window: {} });
      const cb = vi.fn();
      whenIdle(cb, { fallbackDelay: 100 });
      expect(cb).not.toHaveBeenCalled();
      vi.advanceTimersByTime(100);
      expect(cb).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('can be cancelled before the fallback fires', () => {
    vi.useFakeTimers();
    try {
      restore = stub({ window: {} });
      const cb = vi.fn();
      whenIdle(cb, { fallbackDelay: 100 })();
      vi.advanceTimersByTime(500);
      expect(cb).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('invokes requestIdleCallback and cancelIdleCallback with window as receiver', () => {
    const win = {
      requestIdleCallback(this: unknown, _cb: () => void) {
        if (this !== win) throw new TypeError('Illegal invocation');
        return 42;
      },
      cancelIdleCallback(this: unknown, handle: number) {
        if (this !== win) throw new TypeError('Illegal invocation');
        cancelled = handle;
      },
    };
    let cancelled = 0;
    restore = stub({ window: win });
    const cancel = whenIdle(() => {}, { timeout: 500 });
    cancel();
    expect(cancelled).toBe(42);
  });

  it('runs once via timeout guard when requestIdleCallback never fires', () => {
    vi.useFakeTimers();
    try {
      let idleCb: (() => void) | undefined;
      const cancelIdleCallback = vi.fn();
      const requestIdleCallback = vi.fn((cb: () => void) => {
        idleCb = cb;
        return 7;
      });
      restore = stub({ window: { requestIdleCallback, cancelIdleCallback } });
      const cb = vi.fn();
      whenIdle(cb, { timeout: 200 });
      vi.advanceTimersByTime(200);
      expect(cb).toHaveBeenCalledTimes(1);
      expect(cancelIdleCallback).toHaveBeenCalledWith(7);
      idleCb?.();
      expect(cb).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels both idle callback and timeout guard on cleanup', () => {
    vi.useFakeTimers();
    try {
      const cancelIdleCallback = vi.fn();
      const requestIdleCallback = vi.fn(() => 9);
      restore = stub({ window: { requestIdleCallback, cancelIdleCallback } });
      const cb = vi.fn();
      const cancel = whenIdle(cb, { timeout: 200 });
      cancel();
      vi.advanceTimersByTime(500);
      expect(cb).not.toHaveBeenCalled();
      expect(cancelIdleCallback).toHaveBeenCalledWith(9);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('networkAllowsDownload', () => {
  it('allows the download when nothing objects', () => {
    restore = stub({ window: {}, navigator: {} });
    expect(networkAllowsDownload()).toBe(true);
  });

  it('refuses under Data Saver', () => {
    restore = stub({ window: {}, navigator: { connection: { saveData: true } } });
    expect(networkAllowsDownload()).toBe(false);
  });

  it('refuses on a slow connection', () => {
    restore = stub({ window: {}, navigator: { connection: { effectiveType: '2g' } } });
    expect(networkAllowsDownload()).toBe(false);
    expect(networkAllowsDownload({ slowTypes: ['slow-2g'] })).toBe(true);
  });

  it('refuses when the user opted out via localStorage', () => {
    restore = stub({
      window: {},
      navigator: {},
      localStorage: { getItem: (key: string) => (key === 'off' ? '1' : null) },
    });
    expect(networkAllowsDownload({ optOutKey: 'off' })).toBe(false);
    expect(networkAllowsDownload({ optOutKey: 'other' })).toBe(true);
  });

  it('does not let a throwing localStorage block the download', () => {
    restore = stub({
      window: {},
      navigator: {},
      localStorage: {
        getItem: () => {
          throw new Error('denied');
        },
      },
    });
    expect(networkAllowsDownload({ optOutKey: 'off' })).toBe(true);
  });
});

describe('prefetch', () => {
  it('finishes reading one response before starting the next download', async () => {
    const order: string[] = [];
    let finish!: () => void;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        finish = () => controller.close();
      },
    });
    restore = stub({
      caches: { match: async () => undefined },
      fetch: async (url: string) => {
        order.push(url);
        return new Response(url === '/slow' ? body : 'done');
      },
    });
    const pending = prefetchUrls(['/slow', '/next']);
    await vi.waitFor(() => expect(order.length).toBeGreaterThan(0));
    const beforeFinish = [...order];
    finish();
    await pending;
    expect(beforeFinish).toEqual(['/slow']);
    expect(order).toEqual(['/slow', '/next']);
  });

  it('shares concurrent downloads of the same uncached URL', async () => {
    let downloads = 0;
    restore = stub({
      caches: { match: async () => undefined },
      fetch: async () => {
        downloads++;
        return new Response('asset');
      },
    });
    await Promise.all([prefetchUrl('/shared'), prefetchUrl('/shared')]);
    expect(downloads).toBe(1);
  });
  it('reports uncached when CacheStorage is unavailable', async () => {
    restore = stub({ window: {} });
    await expect(isUrlCached('/a.bin')).resolves.toBe(false);
  });

  it('skips the fetch when the URL is already cached', async () => {
    const fetch = vi.fn();
    restore = stub({ window: {}, caches: { match: async () => ({}) }, fetch });
    await prefetchUrl('/a.bin');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('fetches uncached URLs with force-cache', async () => {
    const fetch = vi.fn(async () => ({}));
    restore = stub({ window: {}, caches: { match: async () => undefined }, fetch });
    await prefetchUrl('/a.bin');
    expect(fetch).toHaveBeenCalledWith('/a.bin', { cache: 'force-cache' });
  });

  it('swallows fetch failures — a prefetch must not break the caller', async () => {
    restore = stub({
      window: {},
      caches: { match: async () => undefined },
      fetch: async () => {
        throw new Error('offline');
      },
    });
    await expect(prefetchUrl('/a.bin')).resolves.toBeUndefined();
  });

  it('fetches a list serially', async () => {
    const order: string[] = [];
    const fetch = vi.fn(async (url: string) => {
      order.push(url);
      return {};
    });
    restore = stub({ window: {}, caches: { match: async () => undefined }, fetch });
    await prefetchUrls(['/a', '/b', '/c']);
    expect(order).toEqual(['/a', '/b', '/c']);
  });

  it('hands the list to a controlling service worker instead of fetching', async () => {
    const postMessage = vi.fn();
    const fetch = vi.fn();
    restore = stub({
      window: {},
      navigator: { serviceWorker: { controller: { postMessage } } },
      caches: { match: async () => undefined },
      fetch,
    });
    await prefetchUrls(['/a', '/b'], { serviceWorkerMessage: 'precache' });
    expect(postMessage).toHaveBeenCalledWith({ type: 'precache', urls: ['/a', '/b'] });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('falls back to fetching when there is no controlling service worker', async () => {
    const fetch = vi.fn(async () => ({}));
    restore = stub({
      window: {},
      navigator: { serviceWorker: { controller: null } },
      caches: { match: async () => undefined },
      fetch,
    });
    await prefetchUrls(['/a'], { serviceWorkerMessage: 'precache' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
