import { describe, expect, it } from 'vitest';
import { isBrokenChrmChunk, isBrokenIccpChunk, sanitizeEmbeddedPngs, sanitizePngChunks } from '../../src/utils/png';

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function makeChunk(type: string, data: number[]): number[] {
  const len = data.length;
  return [
    (len >>> 24) & 0xff,
    (len >>> 16) & 0xff,
    (len >>> 8) & 0xff,
    len & 0xff,
    type.charCodeAt(0),
    type.charCodeAt(1),
    type.charCodeAt(2),
    type.charCodeAt(3),
    ...data,
    0,
    0,
    0,
    0,
  ];
}

function buildPng(chunks: Array<{ type: string; data: number[] }>): Uint8Array {
  return Uint8Array.from([
    ...PNG_SIG,
    ...makeChunk(
      'IHDR',
      Array.from({ length: 13 }, () => 0),
    ),
    ...chunks.flatMap((c) => makeChunk(c.type, c.data)),
    ...makeChunk('IEND', []),
  ]);
}

const SRGB_CHRM = [31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000].flatMap((v) => [
  (v >>> 24) & 0xff,
  (v >>> 16) & 0xff,
  (v >>> 8) & 0xff,
  v & 0xff,
]);

describe('png', () => {
  it('distinguishes broken vs valid cHRM and iCCP chunks', () => {
    expect(isBrokenChrmChunk(new Uint8Array(32))).toBe(true);
    expect(isBrokenChrmChunk(Uint8Array.from(SRGB_CHRM))).toBe(false);
    expect(isBrokenIccpChunk(Uint8Array.from([0x41, 0x00, 0x00, 0x00, 0x00]))).toBe(true);
    expect(
      isBrokenIccpChunk(
        Uint8Array.from([0x73, 0x52, 0x47, 0x42, 0x00, 0x00, 0x78, 0x9c, ...Array.from({ length: 40 }, () => 1)]),
      ),
    ).toBe(false);
  });

  it('returns null for clean PNGs and strips broken cHRM/iCCP chunks', () => {
    const clean = buildPng([{ type: 'cHRM', data: SRGB_CHRM }]);
    expect(sanitizePngChunks(clean)).toBeNull();

    const dirty = buildPng([
      { type: 'cHRM', data: Array.from({ length: 32 }, () => 0) },
      { type: 'tEXt', data: [0x58, 0x00, 0x59] },
    ]);
    const cleaned = sanitizePngChunks(dirty);
    expect(cleaned).not.toBeNull();
    expect(cleaned!.length).toBeLessThan(dirty.length);
    expect(sanitizePngChunks(cleaned!)).toBeNull();
  });

  it('sanitizes embedded PNGs in place with zero-padded slack', () => {
    const dirty = buildPng([{ type: 'cHRM', data: Array.from({ length: 32 }, () => 0) }]);
    const blob = new Uint8Array(16 + dirty.length + 16);
    blob.fill(0xaa);
    blob.set(dirty, 16);
    const out = sanitizeEmbeddedPngs(blob);
    expect(out).not.toBe(blob);
    expect(out.length).toBe(blob.length);
    expect(out.subarray(0, 16)).toEqual(blob.subarray(0, 16));
    expect(out.subarray(16 + dirty.length)).toEqual(blob.subarray(16 + dirty.length));
  });
});
