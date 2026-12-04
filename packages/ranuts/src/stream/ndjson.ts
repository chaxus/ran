/**
 * Incremental newline-delimited JSON (NDJSON) parser for streaming byte or
 * string sources. Handles chunk boundaries splitting multi-byte UTF-8
 * characters or `\r\n` sequences cleanly.
 */

import type { ByteSource } from './sse.ts';

export type TextOrByteSource = ByteSource | AsyncIterable<string>;

async function* toStrings(source: TextOrByteSource): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  const asyncIterator = (source as Partial<AsyncIterable<Uint8Array | string>>)[Symbol.asyncIterator];
  if (typeof asyncIterator === 'function') {
    for await (const chunk of source as AsyncIterable<Uint8Array | string>) {
      if (typeof chunk === 'string') {
        yield chunk;
      } else {
        yield decoder.decode(chunk, { stream: true });
      }
    }
    const tail = decoder.decode();
    if (tail) yield tail;
    return;
  }

  const reader = (source as ReadableStream<Uint8Array>).getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value !== undefined) yield decoder.decode(value, { stream: true });
    }
    const tail = decoder.decode();
    if (tail) yield tail;
  } finally {
    reader.releaseLock();
  }
}

/**
 * Parse a newline-delimited JSON stream, yielding each non-empty JSON record
 * as it completes.
 */
export async function* parseNdjsonStream<T = unknown>(source: TextOrByteSource): AsyncGenerator<T> {
  let buffer = '';
  let trailingCR = false;

  for await (const raw of toStrings(source)) {
    let chunk = raw;
    if (trailingCR) {
      trailingCR = false;
      if (chunk.startsWith('\n')) chunk = chunk.slice(1);
    }
    if (!chunk) continue;

    let start = 0;
    for (let i = 0; i < chunk.length; i++) {
      const ch = chunk.charCodeAt(i);
      if (ch === 0x0a /* '\n' */ || ch === 0x0d /* '\r' */) {
        const line = (buffer + chunk.slice(start, i)).trim();
        buffer = '';
        if (line) yield JSON.parse(line) as T;
        if (ch === 0x0d) {
          if (i + 1 < chunk.length && chunk.charCodeAt(i + 1) === 0x0a) {
            i += 1;
          } else if (i + 1 === chunk.length) {
            trailingCR = true;
          }
        }
        start = i + 1;
      }
    }
    if (start < chunk.length) buffer += chunk.slice(start);
  }

  const finalLine = buffer.trim();
  if (finalLine) yield JSON.parse(finalLine) as T;
}
