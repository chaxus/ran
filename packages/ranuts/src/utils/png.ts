/**
 * Zero-allocation fast-path PNG ancillary chunk validator and sanitizer.
 *
 * Drops structurally broken `cHRM` / `iCCP` chunks that trigger libpng
 * warnings while preserving valid colour profiles and raster chunks untouched.
 * Runtime: browser and Node. Zero dependencies.
 */

const PNG_SIG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CHRM_TYPE = 0x6348524d; // 'cHRM'
const ICCP_TYPE = 0x69434350; // 'iCCP'
const IEND_TYPE = 0x49454e44; // 'IEND'

const u32 = (b: Uint8Array, i: number): number =>
  ((b[i]! << 24) | (b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!) >>> 0;

const isPngAt = (bytes: Uint8Array, offset: number): boolean => {
  if (offset + 8 > bytes.length) return false;
  for (let i = 0; i < 8; i++) if (bytes[offset + i] !== PNG_SIG[i]) return false;
  return true;
};

/**
 * Return true when a `cHRM` chunk has invalid length, out-of-range coordinates,
 * or a degenerate (near-zero-area) RGB chromaticity triangle.
 */
export function isBrokenChrmChunk(data: Uint8Array): boolean {
  if (data.length !== 32) return true;
  const vals: number[] = [];
  for (let i = 0; i < 8; i++) vals.push(u32(data, i * 4) / 100_000);
  for (const v of vals) {
    if (!(v > 0) || v > 1.1) return true;
  }
  const [, , rx, ry, gx, gy, bx, by] = vals as [number, number, number, number, number, number, number, number];
  const area2 = (gx - rx) * (by - ry) - (bx - rx) * (gy - ry);
  return Math.abs(area2) < 1e-8;
}

/**
 * Return true when an `iCCP` chunk has an empty/missing keyword, unsupported
 * compression method, too-short payload, or invalid zlib header checksum.
 */
export function isBrokenIccpChunk(data: Uint8Array): boolean {
  if (data.length < 4) return true;
  let nul = -1;
  for (let i = 0; i < Math.min(data.length, 80); i++) {
    if (data[i] === 0) {
      nul = i;
      break;
    }
  }
  if (nul < 1) return true;
  if (nul + 2 >= data.length) return true;
  if (data[nul + 1] !== 0) return true;
  const compressed = data.length - (nul + 2);
  if (compressed < 32) return true;
  const cmf = data[nul + 2]!;
  const flg = data[nul + 3]!;
  if ((cmf & 0x0f) !== 8) return true;
  if (((cmf << 8) + flg) % 31 !== 0) return true;
  return false;
}

const shouldDrop = (typeCode: number, data: Uint8Array): boolean => {
  if (typeCode === CHRM_TYPE) return isBrokenChrmChunk(data);
  if (typeCode === ICCP_TYPE) return isBrokenIccpChunk(data);
  return false;
};

/**
 * Strip broken `cHRM`/`iCCP` chunks from a PNG buffer.
 * Returns `null` without allocating when all chunks are valid.
 */
export function sanitizePngChunks(png: Uint8Array): Uint8Array | null {
  if (!isPngAt(png, 0)) return null;

  let i = 8;
  let dropped = false;
  let keptBytes = 0;
  while (i + 12 <= png.length) {
    const length = u32(png, i);
    const typeCode = u32(png, i + 4);
    const total = 12 + length;
    if (i + total > png.length) break;
    if (shouldDrop(typeCode, png.subarray(i + 8, i + 8 + length))) {
      dropped = true;
    } else {
      keptBytes += total;
    }
    i += total;
    if (typeCode === IEND_TYPE) break;
  }
  if (!dropped) return null;

  const out = new Uint8Array(8 + keptBytes);
  out.set(PNG_SIG, 0);
  let pos = 8;
  i = 8;
  while (i + 12 <= png.length) {
    const length = u32(png, i);
    const typeCode = u32(png, i + 4);
    const total = 12 + length;
    if (i + total > png.length) break;
    if (!shouldDrop(typeCode, png.subarray(i + 8, i + 8 + length))) {
      out.set(png.subarray(i, i + total), pos);
      pos += total;
    }
    i += total;
    if (typeCode === IEND_TYPE) break;
  }
  return out;
}

/**
 * Scan an arbitrary binary blob for embedded PNG images and sanitize broken
 * chunks in place (trailing slack zero-filled so outer container offsets stay
 * intact). Returns the same reference when nothing changed.
 */
export function sanitizeEmbeddedPngs(input: Uint8Array): Uint8Array {
  let bytes: Uint8Array | null = null;
  let offset = 0;
  while (offset + 8 < input.length) {
    if (!isPngAt(input, offset)) {
      offset += 1;
      continue;
    }
    let i = offset + 8;
    let end = -1;
    while (i + 12 <= input.length) {
      const length = u32(input, i);
      const typeCode = u32(input, i + 4);
      const total = 12 + length;
      if (i + total > input.length) break;
      i += total;
      if (typeCode === IEND_TYPE) {
        end = i;
        break;
      }
    }
    if (end < 0) {
      offset += 1;
      continue;
    }
    const slice = input.subarray(offset, end);
    const cleaned = sanitizePngChunks(slice);
    if (cleaned && cleaned.length <= slice.length) {
      if (!bytes) bytes = input.slice();
      bytes.set(cleaned, offset);
      bytes.fill(0, offset + cleaned.length, end);
    }
    offset = end;
  }
  return bytes ?? input;
}
