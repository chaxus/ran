import { describe, expect, it } from 'vitest';
import { parseNdjsonStream } from '../src/stream/index.ts';

async function* chunksOf<T>(parts: T[]): AsyncGenerator<T> {
  for (const p of parts) yield p;
}

describe('parseNdjsonStream', () => {
  it('parses NDJSON across split UTF-8 and CRLF chunk boundaries', async () => {
    const enc = new TextEncoder();
    const raw = enc.encode('{"a":1}\r\n{"b":"你好"}\n\n{"c":true}');
    // Split mid-CRLF and mid-UTF-8 character
    const parts = [raw.subarray(0, 8), raw.subarray(8, 17), raw.subarray(17)];
    const items: unknown[] = [];
    for await (const item of parseNdjsonStream(chunksOf(parts))) items.push(item);
    expect(items).toEqual([{ a: 1 }, { b: '你好' }, { c: true }]);
  });

  it('accepts AsyncIterable<string> chunks directly', async () => {
    const items: unknown[] = [];
    for await (const item of parseNdjsonStream(chunksOf(['{"x":', '1}\n{"y":2}']))) items.push(item);
    expect(items).toEqual([{ x: 1 }, { y: 2 }]);
  });
});
