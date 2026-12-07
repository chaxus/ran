import { describe, expect, it } from 'vitest';
import {
  ZIP_STORED,
  ZipLimitError,
  crc32,
  createZip,
  inflateRaw,
  readZipEntries,
  readZipEntry,
  rewriteZip,
  validateZipSafety,
  zipHasEntry,
} from '@/utils/zip';

const text = (value: string): Uint8Array => new TextEncoder().encode(value);
const decode = (value: Uint8Array): string => new TextDecoder().decode(value);

describe('crc32', () => {
  it('matches the reference vector for "123456789"', () => {
    expect(crc32(text('123456789'))).toBe(0xcbf43926);
  });

  it('is 0 for empty input', () => {
    expect(crc32(new Uint8Array(0))).toBe(0);
  });

  it('always returns an unsigned 32-bit value', () => {
    // 'a' hashes to 0xe8b7be43, whose top bit is set — a signed implementation returns a
    // negative number here and silently corrupts the header it is written into.
    expect(crc32(text('a'))).toBe(0xe8b7be43);
    expect(crc32(text('a'))).toBeGreaterThan(0);
  });
});

describe('createZip / readZipEntries', () => {
  it('round-trips entries', async () => {
    const zip = createZip([
      { name: 'a.txt', data: 'hello' },
      { name: 'nested/b.json', data: text('{"n":1}') },
    ]);

    const entries = readZipEntries(zip);
    expect(entries.map((e) => e.name)).toEqual(['a.txt', 'nested/b.json']);
    expect(entries[0].compression).toBe(ZIP_STORED);
    expect(entries[0].uncompressedSize).toBe(5);
    expect(entries[0].crc).toBe(crc32(text('hello')));

    expect(decode((await readZipEntry(zip, 'a.txt'))!)).toBe('hello');
    expect(decode((await readZipEntry(zip, 'nested/b.json'))!)).toBe('{"n":1}');
  });

  it('reports missing entries as null rather than throwing', async () => {
    const zip = createZip([{ name: 'a.txt', data: 'hello' }]);
    expect(await readZipEntry(zip, 'nope.txt')).toBeNull();
    expect(zipHasEntry(zip, 'a.txt')).toBe(true);
    expect(zipHasEntry(zip, 'nope.txt')).toBe(false);
  });

  it('returns [] for input that is not a ZIP', () => {
    expect(readZipEntries(text('not a zip at all'))).toEqual([]);
    expect(readZipEntries(new Uint8Array(0))).toEqual([]);
  });

  it('handles an empty archive', () => {
    expect(readZipEntries(createZip([]))).toEqual([]);
  });
});

/**
 * Build a single-entry archive whose payload is DEFLATE-compressed. `createZip` only emits
 * STORED entries, so without this the inflate path — the part most likely to be wrong —
 * would never run.
 */
const deflatedZip = async (name: string, content: string): Promise<Uint8Array> => {
  const raw = text(content);
  const stream = new CompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  void writer.write(raw as Uint8Array<ArrayBuffer>);
  void writer.close();
  const reader = stream.readable.getReader();
  const parts: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) parts.push(value);
  }
  const compressed = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    compressed.set(part, at);
    at += part.length;
  }

  const nameBytes = text(name);
  const checksum = crc32(raw);
  const local = new Uint8Array(30 + nameBytes.length);
  const localView = new DataView(local.buffer);
  localView.setUint32(0, 0x04034b50, true);
  localView.setUint16(4, 20, true);
  localView.setUint16(8, 8, true); // DEFLATE
  localView.setUint32(14, checksum, true);
  localView.setUint32(18, compressed.length, true);
  localView.setUint32(22, raw.length, true);
  localView.setUint16(26, nameBytes.length, true);
  local.set(nameBytes, 30);

  const central = new Uint8Array(46 + nameBytes.length);
  const centralView = new DataView(central.buffer);
  centralView.setUint32(0, 0x02014b50, true);
  centralView.setUint16(4, 20, true);
  centralView.setUint16(6, 20, true);
  centralView.setUint16(10, 8, true);
  centralView.setUint32(16, checksum, true);
  centralView.setUint32(20, compressed.length, true);
  centralView.setUint32(24, raw.length, true);
  centralView.setUint16(28, nameBytes.length, true);
  centralView.setUint32(42, 0, true);
  central.set(nameBytes, 46);

  const cdStart = local.length + compressed.length;
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, 0x06054b50, true);
  eocdView.setUint16(8, 1, true);
  eocdView.setUint16(10, 1, true);
  eocdView.setUint32(12, central.length, true);
  eocdView.setUint32(16, cdStart, true);

  const out = new Uint8Array(cdStart + central.length + eocd.length);
  out.set(local, 0);
  out.set(compressed, local.length);
  out.set(central, cdStart);
  out.set(eocd, cdStart + central.length);
  return out;
};

describe('DEFLATE entries', () => {
  // Long enough that DEFLATE actually shrinks it, so the stored bytes really are compressed.
  const content = 'compressible '.repeat(40);

  it('inflates a deflated entry', async () => {
    const zip = await deflatedZip('doc.xml', content);
    const entry = readZipEntries(zip)[0];
    expect(entry.compression).toBe(8);
    expect(entry.compressedSize).toBeLessThan(entry.uncompressedSize);
    expect(decode((await readZipEntry(zip, 'doc.xml'))!)).toBe(content);
  });

  it('copies a deflated entry through a rewrite untouched', async () => {
    const zip = await deflatedZip('doc.xml', content);
    const out = await rewriteZip(zip, { inject: [{ name: 'added.txt', data: 'new' }] });
    const entry = readZipEntries(out).find((e) => e.name === 'doc.xml')!;
    expect(entry.compression).toBe(8); // still compressed, not re-stored
    expect(decode((await readZipEntry(out, 'doc.xml'))!)).toBe(content);
    expect(decode((await readZipEntry(out, 'added.txt'))!)).toBe('new');
  });

  it('rewrites a deflated entry as STORED', async () => {
    const zip = await deflatedZip('doc.xml', content);
    const out = await rewriteZip(zip, { transform: () => 'short' });
    const entry = readZipEntries(out)[0];
    expect(entry.compression).toBe(ZIP_STORED);
    expect(decode((await readZipEntry(out, 'doc.xml'))!)).toBe('short');
  });
});

describe('rewriteZip', () => {
  const source = createZip([
    { name: 'keep.txt', data: 'untouched' },
    { name: 'patch.xml', data: '<a>&amp;#10;</a>' },
  ]);

  it('returns the original array when nothing matched', async () => {
    const out = await rewriteZip(source, { filter: () => false, transform: () => 'x' });
    expect(out).toBe(source);
  });

  it('returns the original array when the transform is a no-op', async () => {
    const out = await rewriteZip(source, { transform: (data) => data });
    expect(out).toBe(source);
  });

  it('replaces matching entries and leaves the rest byte-identical', async () => {
    const out = await rewriteZip(source, {
      filter: (entry) => entry.name.endsWith('.xml'),
      transform: (data) => decode(data).replace(/&amp;#10;/g, '&#10;'),
    });

    expect(out).not.toBe(source);
    expect(readZipEntries(out).map((e) => e.name)).toEqual(['keep.txt', 'patch.xml']);
    expect(decode((await readZipEntry(out, 'patch.xml'))!)).toBe('<a>&#10;</a>');
    expect(decode((await readZipEntry(out, 'keep.txt'))!)).toBe('untouched');
  });

  it('records a correct CRC and size for a rewritten entry', async () => {
    const out = await rewriteZip(source, { transform: () => 'replaced' });
    const entry = readZipEntries(out).find((e) => e.name === 'patch.xml')!;
    expect(entry.uncompressedSize).toBe(8);
    expect(entry.crc).toBe(crc32(text('replaced')));
  });

  it('appends injected entries', async () => {
    const out = await rewriteZip(source, {
      inject: [{ name: 'meta.json', data: '{"added":true}' }],
    });
    expect(readZipEntries(out).map((e) => e.name)).toEqual(['keep.txt', 'patch.xml', 'meta.json']);
    expect(decode((await readZipEntry(out, 'meta.json'))!)).toBe('{"added":true}');
  });

  it('keeps an entry whose transform throws', async () => {
    const out = await rewriteZip(source, {
      transform: (_data, entry) => {
        if (entry.name === 'patch.xml') throw new Error('boom');
        return 'rewritten';
      },
    });
    expect(decode((await readZipEntry(out, 'patch.xml'))!)).toBe('<a>&amp;#10;</a>');
    expect(decode((await readZipEntry(out, 'keep.txt'))!)).toBe('rewritten');
  });

  it('survives being rewritten repeatedly', async () => {
    let current = source;
    for (let i = 0; i < 3; i++) {
      current = await rewriteZip(current, {
        filter: (entry) => entry.name === 'patch.xml',
        transform: () => `pass-${i}`,
      });
    }
    expect(decode((await readZipEntry(current, 'patch.xml'))!)).toBe('pass-2');
    expect(decode((await readZipEntry(current, 'keep.txt'))!)).toBe('untouched');
    expect(readZipEntries(current)).toHaveLength(2);
  });

  it('clears the data-descriptor flag on entries it copies through', async () => {
    // Set general-purpose bit 3 on the first central directory record, as a streaming
    // writer would. The rebuilt archive writes no data descriptors, so the flag must not
    // survive — a strict reader would then look for sizes that are not there.
    const streamed = new Uint8Array(source);
    const eocd = streamed.length - 22;
    const cdOffset = new DataView(streamed.buffer).getUint32(eocd + 16, true);
    const view = new DataView(streamed.buffer);
    view.setUint16(cdOffset + 8, view.getUint16(cdOffset + 8, true) | 0x0008, true);

    const out = await rewriteZip(streamed, { inject: [{ name: 'x', data: 'x' }] });
    const outCd = new DataView(out.buffer).getUint32(out.length - 22 + 16, true);
    expect(new DataView(out.buffer).getUint16(outCd + 8, true) & 0x0008).toBe(0);
  });
});

describe('bounded inflateRaw / readZipEntry', () => {
  it('throws ZipLimitError when deflated output exceeds maxBytes (including declared-size lies)', async () => {
    const payload = 'A'.repeat(64 * 1024);
    const zip = await deflatedZip('lie.xml', payload);
    // Tamper with the central directory uncompressedSize so it claims only 10 bytes.
    const entry = readZipEntries(zip)[0];
    const tampered = new Uint8Array(zip);
    new DataView(tampered.buffer).setUint32(entry.centralStart + 24, 10, true);
    expect(readZipEntries(tampered)[0].uncompressedSize).toBe(10);

    await expect(readZipEntry(tampered, 'lie.xml', { maxBytes: 1024 })).rejects.toMatchObject({
      name: 'ZipLimitError',
      code: 'decompressed-size',
    });
  });

  it('succeeds when deflated output is within maxBytes', async () => {
    const payload = 'hello '.repeat(100);
    const zip = await deflatedZip('ok.xml', payload);
    const out = await readZipEntry(zip, 'ok.xml', { maxBytes: payload.length });
    expect(decode(out!)).toBe(payload);
  });

  it('enforces maxBytes on STORED entries too', async () => {
    const zip = createZip([{ name: 'big.txt', data: 'x'.repeat(200) }]);
    await expect(readZipEntry(zip, 'big.txt', { maxBytes: 100 })).rejects.toMatchObject({
      name: 'ZipLimitError',
      code: 'decompressed-size',
    });
  });

  it('enforces maxBytes directly in inflateRaw', async () => {
    const zip = await deflatedZip('raw.txt', 'z'.repeat(32 * 1024));
    const entry = readZipEntries(zip)[0];
    const compressed = zip.slice(entry.dataStart, entry.dataStart + entry.compressedSize);
    await expect(inflateRaw(compressed, { maxBytes: 512 })).rejects.toBeInstanceOf(ZipLimitError);
  });
});

describe('validateZipSafety', () => {
  it('returns parsed entries for a clean archive', () => {
    const zip = createZip([
      { name: 'word/document.xml', data: '<w:document/>' },
      { name: '[Content_Types].xml', data: '<Types/>' },
    ]);
    const entries = validateZipSafety(zip, {
      maxEntries: 10,
      maxEntryUncompressedSize: 1024,
      maxTotalUncompressedSize: 2048,
      maxCompressionRatio: 100,
    });
    expect(entries.map((e) => e.name)).toEqual(['word/document.xml', '[Content_Types].xml']);
  });

  it('rejects non-ZIP or truncated archives without EOCD', () => {
    expect(() => validateZipSafety(text('not a zip'))).toThrowError(ZipLimitError);
    try {
      validateZipSafety(text('not a zip'));
    } catch (error) {
      expect((error as ZipLimitError).code).toBe('invalid-archive');
    }
  });

  it('rejects entry count above maxEntries', () => {
    const zip = createZip([
      { name: 'a.txt', data: '1' },
      { name: 'b.txt', data: '2' },
      { name: 'c.txt', data: '3' },
    ]);
    expect(() => validateZipSafety(zip, { maxEntries: 2 })).toThrowError(
      expect.objectContaining({ code: 'entry-count' }),
    );
  });

  it('rejects overlapping entries (quoted-overlap ZIP bomb)', () => {
    // Build a 2-entry archive, then point entry 2's localOffset to entry 1's localOffset (0).
    const zip = new Uint8Array(
      createZip([
        { name: 'a.xml', data: 'payload-a' },
        { name: 'b.xml', data: 'payload-b' },
      ]),
    );
    const entries = readZipEntries(zip);
    new DataView(zip.buffer).setUint32(entries[1].centralStart + 42, entries[0].localOffset, true);

    expect(() => validateZipSafety(zip)).toThrowError(expect.objectContaining({ code: 'overlapping-entries' }));
  });

  it('rejects path traversal entries', () => {
    for (const badName of ['../evil.xml', 'word/../../etc/passwd', '/abs/path.xml', 'win\\path.xml', 'C:drive.xml']) {
      const zip = createZip([{ name: badName, data: 'x' }]);
      expect(() => validateZipSafety(zip)).toThrowError(expect.objectContaining({ code: 'path-traversal' }));
    }
  });

  it('rejects duplicate entry names', () => {
    const zip = createZip([
      { name: 'word/document.xml', data: 'first' },
      { name: 'word/document.xml', data: 'second' },
    ]);
    expect(() => validateZipSafety(zip)).toThrowError(expect.objectContaining({ code: 'duplicate-entry' }));
  });

  it('rejects declared entry size and total size over limits', () => {
    const zip = createZip([
      { name: 'a.txt', data: 'x'.repeat(60) },
      { name: 'b.txt', data: 'y'.repeat(60) },
    ]);
    expect(() => validateZipSafety(zip, { maxEntryUncompressedSize: 50 })).toThrowError(
      expect.objectContaining({ code: 'entry-size' }),
    );
    expect(() => validateZipSafety(zip, { maxEntryUncompressedSize: 100, maxTotalUncompressedSize: 100 })).toThrowError(
      expect.objectContaining({ code: 'total-size' }),
    );
  });

  it('enforces maxCompressionRatio only above minCompressionRatioSize', async () => {
    const zip = await deflatedZip('dense.xml', ' '.repeat(128 * 1024));
    // Below default 1 MiB threshold -> allowed.
    expect(validateZipSafety(zip, { maxCompressionRatio: 100 })).toHaveLength(1);
    // With lower minCompressionRatioSize -> rejected.
    expect(() => validateZipSafety(zip, { maxCompressionRatio: 100, minCompressionRatioSize: 64 * 1024 })).toThrowError(
      expect.objectContaining({ code: 'compression-ratio' }),
    );
  });
});
