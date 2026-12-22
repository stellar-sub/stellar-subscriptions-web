import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const source = readFileSync(resolve(process.cwd(), 'lib/contracts.test.ts'), 'utf8');

describe('contracts test mock helpers (#477)', () => {
  for (const name of ['mockGetEvents', 'mockGetHealth']) {
    it(`declares ${name} exactly once`, () => {
      const defs = source.match(new RegExp(`(?:const|let|var)\\s+${name}\\s*=`, 'g')) ?? [];
      expect(defs).toHaveLength(1);
    });
  }
});
