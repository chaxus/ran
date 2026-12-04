import { describe, expect, it, vi } from 'vitest';
import { fetchBounded, fetchWithRetry } from '../../src/utils/request';

describe('fetchWithRetry', () => {
  it('retries transient 5xx responses and returns once ok', async () => {
    const fetchImpl = vi
      .fn<(...args: [string, RequestInit?]) => Promise<Response>>()
      .mockResolvedValueOnce(new Response('err', { status: 503 }))
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));

    const res = await fetchWithRetry('https://example.com/a', { attempts: 3, backoffMs: 1, fetchImpl });
    expect(res.status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('fails immediately on non-transient 404 without retrying', async () => {
    const fetchImpl = vi
      .fn<(...args: [string, RequestInit?]) => Promise<Response>>()
      .mockResolvedValue(new Response('missing', { status: 404 }));

    await expect(
      fetchWithRetry('https://example.com/missing', { attempts: 3, backoffMs: 1, fetchImpl }),
    ).rejects.toThrow('404');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe('fetchBounded', () => {
  it('streams chunks under the byte budget', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('hel'));
        controller.enqueue(new TextEncoder().encode('lo'));
        controller.close();
      },
    });
    const fetchImpl = vi.fn(async () => new Response(stream, { status: 200 }));
    const text = await fetchBounded(
      'https://example.com/data',
      {},
      { timeoutMs: 5000, maxBytes: 100, fetchImpl },
      async (_res, chunks) => {
        let out = '';
        const dec = new TextDecoder();
        for await (const c of chunks) out += dec.decode(c, { stream: true });
        return out + dec.decode();
      },
    );
    expect(text).toBe('hello');
  });

  it('rejects when Content-Length or streamed bytes exceed maxBytes', async () => {
    const fetchImpl = vi.fn(
      async () => new Response('0123456789', { status: 200, headers: { 'Content-Length': '10' } }),
    );
    await expect(
      fetchBounded('https://example.com/big', {}, { timeoutMs: 5000, maxBytes: 4, fetchImpl }, async (_res, chunks) => {
        for await (const _c of chunks) {
          // drain
        }
      }),
    ).rejects.toThrow(RangeError);
  });
});
