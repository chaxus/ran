// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { planComponentScaffold, toPascalCase, writeComponentScaffold } from '../../bin/new-component';

describe('ranui new-component scaffolder', () => {
  it('converts kebab-case names to PascalCase and plans canonical files', () => {
    expect(toPascalCase('date-picker')).toBe('DatePicker');
    const plan = planComponentScaffold('r-status-pill');
    expect(plan.name).toBe('status-pill');
    expect(plan.tag).toBe('r-status-pill');
    expect(plan.className).toBe('StatusPill');
    expect(plan.files.map((f) => f.relativePath)).toEqual([
      'components/status-pill/index.ts',
      'components/status-pill/index.less',
      'test/unit/status-pill.contract.test.ts',
    ]);
    expect(plan.files[0]!.content).toContain("defineSSR('r-status-pill', StatusPill)");
  });

  it('rejects invalid or unsafe component names', () => {
    expect(() => planComponentScaffold('../escape')).toThrow(/Invalid component name/);
    expect(() => planComponentScaffold('Bad_Name')).toThrow(/Invalid component name/);
  });

  it('writes scaffold files and refuses to overwrite an existing component', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ranui-scaffold-'));
    try {
      const dry = writeComponentScaffold('chip', { root: dir, dryRun: true });
      expect(dry.tag).toBe('r-chip');
      expect(existsSync(join(dir, 'components/chip/index.ts'))).toBe(false);

      writeComponentScaffold('chip', { root: dir });
      expect(readFileSync(join(dir, 'components/chip/index.ts'), 'utf8')).toContain(
        'export class Chip extends RanElement',
      );
      expect(existsSync(join(dir, 'components/chip/index.less'))).toBe(true);
      expect(existsSync(join(dir, 'test/unit/chip.contract.test.ts'))).toBe(true);

      expect(() => writeComponentScaffold('chip', { root: dir })).toThrow(/already exists/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
