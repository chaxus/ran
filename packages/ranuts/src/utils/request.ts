import { replaceOld } from '@/utils/obj';
import { noop } from '@/utils/noop';

export type Hooks = (...args: unknown[]) => void;

export interface Options {
  requestHook: Hooks;
  responseHook: Hooks;
  errorHook: Hooks;
}

/**
 * @description: Instrument `window.fetch` so every request, response and failure reaches your
 * hooks. The original behaviour is untouched: the response is passed through and errors are
 * re-thrown.
 *
 * Returns a **restore function**. Without one, instrumenting a global is a one-way door — a
 * hot reload stacks a new wrapper on the previous one, and a test can never give the page a
 * clean `fetch` back.
 *
 * @param {Partial<Options>} options requestHook / responseHook / errorHook
 * @return {Function} restore — puts the original `fetch` back
 * @example
 * ```ts
 * const restore = handleFetchHook({ errorHook: (url, error) => report({ payload: { url } }) });
 * // on teardown
 * restore();
 * ```
 */
export const handleFetchHook = (options: Partial<Options> = {}): (() => void) => {
  if (typeof window === 'undefined') return noop;
  const { requestHook = noop, responseHook = noop, errorHook = noop } = options;
  return replaceOld(window, 'fetch', (originalFetch: unknown) => {
    if (typeof originalFetch !== 'function') return undefined;
    const original = originalFetch as typeof fetch;
    return (url: string, config?: RequestInit) => {
      requestHook(url, config);
      return original
        .apply(window, [url, config])
        .then((response: Response) => {
          responseHook(url, config, response);
          return response;
        })
        .catch((error: Error) => {
          errorHook(url, error);
          throw error;
        });
    };
  });
};

/**
 * @description: Instrument `XMLHttpRequest` (`open` / `send`) so requests, responses and
 * failures reach your hooks. Patches the prototype, so it applies to every instance.
 *
 * Returns a **restore function** that undoes both patches. See `handleFetchHook` for why that
 * matters.
 *
 * @param {Partial<Options>} options requestHook / responseHook / errorHook
 * @return {Function} restore — puts the original `open` and `send` back
 */
export const handleXhrHook = (options: Partial<Options> = {}): (() => void) => {
  if (typeof window === 'undefined' || typeof XMLHttpRequest === 'undefined') return noop;
  const proto = XMLHttpRequest.prototype;
  const { requestHook = noop, responseHook = noop, errorHook = noop } = options;

  const restoreOpen = replaceOld(proto, 'open', (originalOpen: unknown) => {
    if (typeof originalOpen !== 'function') return undefined;
    const original = originalOpen as (...args: unknown[]) => void;
    return function (this: XMLHttpRequest, ...args: unknown[]): void {
      requestHook(args);
      original.apply(this, args);
    };
  });

  const restoreSend = replaceOld(proto, 'send', (originalSend: unknown) => {
    if (typeof originalSend !== 'function') return undefined;
    const original = originalSend as (...args: unknown[]) => void;
    return function (this: XMLHttpRequest, ...args: unknown[]): void {
      // Scoped to this request via `once`, so a reused XHR object does not accumulate
      // listeners on every send.
      this.addEventListener('loadend', () => responseHook(this), { once: true });
      this.addEventListener('error', () => errorHook(this), { once: true });
      original.apply(this, args);
    };
  });

  return () => {
    restoreSend();
    restoreOpen();
  };
};

export interface FetchWithRetryOptions {
  /** Total attempts including the initial try. Defaults to 3. */
  attempts?: number;
  /** Linear backoff base in ms (attempt 1 waits `backoffMs`, attempt 2 waits `backoffMs * 2`, ...). Defaults to 500. */
  backoffMs?: number;
  /** Custom predicate deciding whether a non-OK HTTP status should be retried. Defaults to 5xx, 408, 429. */
  isTransientStatus?: (status: number) => boolean;
  /** Optional hook notified before sleeping for a retry. */
  onRetry?: (attempt: number, reason: unknown) => void;
  /** Optional RequestInit forwarded to `fetch`. */
  init?: RequestInit;
  /** Inject a custom fetch implementation (tests or host transport). */
  fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>;
}

const defaultIsTransientStatus = (status: number): boolean => status >= 500 || status === 408 || status === 429;

const sleep = (ms: number, signal?: AbortSignal | null): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });

/**
 * Fetch a URL, retrying only on network rejections or transient HTTP statuses
 * (5xx, 408, 429) without buffering the response body (streaming-safe).
 */
export async function fetchWithRetry(url: string, options: FetchWithRetryOptions = {}): Promise<Response> {
  const attempts = options.attempts ?? 3;
  const backoffMs = options.backoffMs ?? 500;
  const isTransient = options.isTransientStatus ?? defaultIsTransientStatus;
  const fetcher = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const signal = options.init?.signal;

  for (let attempt = 1; ; attempt += 1) {
    signal?.throwIfAborted();
    let response: Response;
    try {
      response = await fetcher(url, options.init);
    } catch (error) {
      if (signal?.aborted || attempt >= attempts) throw error;
      options.onRetry?.(attempt, error);
      await sleep(backoffMs * attempt, signal);
      continue;
    }
    if (response.ok) return response;
    const failure = Object.assign(new Error(`Fetch failed for '${url}' (${response.status})`), {
      status: response.status,
    });
    if (attempt >= attempts || !isTransient(response.status)) throw failure;
    options.onRetry?.(attempt, failure);
    await sleep(backoffMs * attempt, signal);
  }
}

export interface FetchBoundedOptions {
  /** Single deadline covering headers and streaming body reads. Defaults to 300_000 ms. */
  timeoutMs?: number;
  /** Maximum response byte budget. Defaults to 8 MiB. */
  maxBytes?: number;
  /** Error message used when the timeout fires. */
  timeoutMessage?: string;
  /** Error message used when `maxBytes` is exceeded. */
  oversizeMessage?: string;
  /** Inject a custom fetch implementation (tests or host transport). */
  fetchImpl?: (url: string, init: RequestInit) => Promise<Response>;
}

/**
 * Execute `fetch` under one combined timeout and byte budget, streaming
 * `Uint8Array` chunks to `consume` while guaranteeing `ReadableStream`
 * cancellation on abort, timeout, oversize, or early consumer exit.
 */
export async function fetchBounded<T>(
  url: string,
  init: RequestInit,
  options: FetchBoundedOptions,
  consume: (response: Response, chunks: AsyncIterable<Uint8Array>, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const owner = init.signal;
  owner?.throwIfAborted();

  const timeoutMs = options.timeoutMs ?? 300_000;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) {
    throw new RangeError('timeoutMs must be a positive timer duration');
  }
  const maxBytes = options.maxBytes ?? 8 * 1024 * 1024;
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    throw new RangeError('maxBytes must be a positive safe integer');
  }

  const controller = new AbortController();
  const forwardAbort = () => controller.abort(owner?.reason);
  owner?.addEventListener('abort', forwardAbort, { once: true });

  let response: Response | undefined;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  const cancelBody = () => {
    if (reader) void reader.cancel().catch(() => {});
    else if (response?.body && !response.body.locked) void response.body.cancel().catch(() => {});
  };
  const rejectOversized = (): never => {
    const error = new RangeError(options.oversizeMessage ?? 'Response exceeds size limit');
    controller.abort(error);
    throw error;
  };

  let onAbort: () => void = () => {};
  const aborted = new Promise<never>((_resolve, reject) => {
    onAbort = () => {
      cancelBody();
      reject(controller.signal.reason);
    };
    controller.signal.addEventListener('abort', onAbort, { once: true });
  });

  const timer = setTimeout(
    () => controller.abort(new DOMException(options.timeoutMessage ?? 'Request timed out', 'TimeoutError')),
    timeoutMs,
  );

  async function* readChunks(): AsyncGenerator<Uint8Array> {
    let bytes = 0;
    if (!response!.body) {
      const buf = new Uint8Array(await response!.arrayBuffer());
      controller.signal.throwIfAborted();
      if (buf.byteLength > maxBytes) rejectOversized();
      if (buf.byteLength > 0) yield buf;
      return;
    }
    reader = response!.body.getReader();
    const activeReader = reader;
    let complete = false;
    try {
      while (true) {
        const chunk = await activeReader.read();
        controller.signal.throwIfAborted();
        if (chunk.done) {
          complete = true;
          break;
        }
        bytes += chunk.value.byteLength;
        if (bytes > maxBytes) rejectOversized();
        yield chunk.value;
      }
    } finally {
      if (!complete) void activeReader.cancel().catch(() => {});
      activeReader.releaseLock();
      reader = undefined;
    }
  }

  try {
    const request = (async () => {
      const fetcher = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
      response = await fetcher(url, { ...init, signal: controller.signal });
      if (controller.signal.aborted) cancelBody();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        cancelBody();
        throw Object.assign(new Error(`Request failed: ${response.status}`), { status: response.status });
      }
      const contentLength = Number(response.headers?.get('Content-Length'));
      if (Number.isFinite(contentLength) && contentLength > maxBytes) rejectOversized();
      const value = await consume(response, readChunks(), controller.signal);
      controller.signal.throwIfAborted();
      return value;
    })();
    return await Promise.race([request, aborted]);
  } catch (error) {
    cancelBody();
    throw error;
  } finally {
    clearTimeout(timer);
    owner?.removeEventListener('abort', forwardAbort);
    controller.signal.removeEventListener('abort', onAbort);
  }
}
