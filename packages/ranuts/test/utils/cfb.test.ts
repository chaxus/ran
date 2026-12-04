import { describe, expect, it } from 'vitest';
import {
  CFB_ENDOFCHAIN,
  CFB_FREESECT,
  isOleCompound,
  listCfbEntries,
  openCfb,
  readCfbStream,
  writeCfbEntryName,
} from '../../src/utils/cfb';

const SECTOR = 512;
const FATSECT = 0xfffffffd;

function buildSyntheticCfb(streamData: Uint8Array, miniCutoff = 0, claimedSize?: number): Uint8Array {
  const sectors = Math.max(1, Math.ceil(streamData.length / SECTOR));
  const out = new Uint8Array(SECTOR * (3 + sectors));
  const view = new DataView(out.buffer);

  out.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], 0);
  view.setUint16(0x18, 0x003e, true);
  view.setUint16(0x1a, 0x0003, true);
  view.setUint16(0x1c, 0xfffe, true);
  view.setUint16(0x1e, 9, true);
  view.setUint16(0x20, 6, true);
  view.setUint32(0x2c, 1, true);
  view.setUint32(0x30, 1, true);
  view.setUint32(0x38, miniCutoff, true);
  view.setUint32(0x3c, CFB_ENDOFCHAIN, true);
  view.setUint32(0x44, CFB_ENDOFCHAIN, true);
  view.setUint32(0x4c, 0, true);
  for (let i = 1; i < 109; i++) view.setUint32(0x4c + i * 4, CFB_FREESECT, true);

  const fat = SECTOR;
  const chain: number[] = [FATSECT, CFB_ENDOFCHAIN];
  for (let s = 0; s < sectors; s++) chain.push(s + 1 < sectors ? 2 + s + 1 : CFB_ENDOFCHAIN);
  for (let i = 0; i < SECTOR / 4; i++) view.setUint32(fat + i * 4, chain[i] ?? CFB_FREESECT, true);

  const writeDir = (slot: number, name: string, type: number, start: number, size: number) => {
    const base = SECTOR * 2 + slot * 128;
    for (let i = 0; i < name.length; i++) view.setUint16(base + i * 2, name.charCodeAt(i), true);
    view.setUint16(base + 64, name.length * 2 + 2, true);
    out[base + 66] = type;
    out[base + 67] = 1;
    view.setUint32(base + 68, CFB_FREESECT, true);
    view.setUint32(base + 72, CFB_FREESECT, true);
    view.setUint32(base + 76, slot === 0 ? 1 : CFB_FREESECT, true);
    view.setUint32(base + 116, start, true);
    view.setUint32(base + 120, size, true);
  };
  writeDir(0, 'Root Entry', 5, CFB_ENDOFCHAIN, 0);
  writeDir(1, 'DataStream', 2, 2, claimedSize ?? streamData.length);
  out.set(streamData, SECTOR * 3);
  return out;
}

describe('cfb', () => {
  it('detects OLE2 signatures and rejects non-OLE bytes', () => {
    expect(isOleCompound(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))).toBe(true);
    expect(isOleCompound(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(false);
  });

  it('opens a CFB, lists entries, reads streams, and maps offsets accurately', () => {
    const payload = new Uint8Array(600);
    for (let i = 0; i < payload.length; i++) payload[i] = i & 0xff;
    const cfb = buildSyntheticCfb(payload);
    const layout = openCfb(cfb);
    expect(layout).not.toBeNull();

    const entries = listCfbEntries(layout!);
    expect(entries.map((e) => e.name)).toEqual(['Root Entry', 'DataStream']);

    const stream = readCfbStream(layout!, entries[1]!.startSector, entries[1]!.size);
    expect(stream).not.toBeNull();
    expect(stream!.bytes).toEqual(payload);
    expect(stream!.mapOffset(0)).toBe(SECTOR * 3);
    expect(stream!.mapOffset(550)).toBe(SECTOR * 3 + 550);
    expect(stream!.mapOffset(600)).toBe(-1);
  });

  it('rejects oversized claimed stream sizes and missing mini-FAT safely', () => {
    const payload = new Uint8Array([1, 2, 3, 4]);
    const oversized = buildSyntheticCfb(payload, 0, 0x40000000);
    const layout1 = openCfb(oversized)!;
    expect(readCfbStream(layout1, 2, 0x40000000)).toBeNull();

    const miniWithoutFat = buildSyntheticCfb(payload, 4096);
    const layout2 = openCfb(miniWithoutFat)!;
    expect(readCfbStream(layout2, 2, payload.length)).toBeNull();
  });

  it('rewrites directory entry names in place', () => {
    const cfb = buildSyntheticCfb(new Uint8Array([1, 2, 3, 4]));
    const layout = openCfb(cfb)!;
    const entry = listCfbEntries(layout)[1]!;
    const copy = cfb.slice();
    writeCfbEntryName(new DataView(copy.buffer), entry.entryOffset, 'datastream');
    const updated = listCfbEntries(openCfb(copy)!)[1]!;
    expect(updated.name).toBe('datastream');
  });
});
