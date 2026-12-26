// What each side writes: files and lines without blanks and comments, per row of the README.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { sizeOf } from './code.ts';

const DECORATORS = ['audited', 'report', 'export', 'roles', 'admin-only'];

describe('code', () => {
  test('[nvl-t179] the five decorators, with the category and the conflict: 42 lines in 5 files on Leyyo (38 before the definitions named their targets as a type, `leyyo generate decorator` of @leyyo/cli 2.0.183), 21 in 6 on NestJS', () => {
    const leyyo = sizeOf(
      'leyyo',
      DECORATORS.map((d) => `decorators/${d}.ts`),
    );
    const nest = sizeOf('nest', [
      ...DECORATORS.map((d) => `decorators/${d}.decorator.ts`),
      'decorators/back-office.ts',
    ]);
    assert.deepEqual(leyyo, { files: 5, lines: 42 });
    assert.deepEqual(nest, { files: 6, lines: 21 });
  });

  test('[nvl-t180] the three lookups of the start: 34 lines on Leyyo, 56 on NestJS, 58 on @golevelup/nestjs-discovery', () => {
    assert.deepEqual(sizeOf('leyyo', ['lookup/decorator-index.service.ts']), {
      files: 1,
      lines: 34,
    });
    assert.deepEqual(sizeOf('nest', ['lookup/decorator-index.service.ts']), {
      files: 1,
      lines: 56,
    });
    assert.deepEqual(sizeOf('nest', ['golevelup/golevelup-decorator-index.service.ts']), {
      files: 1,
      lines: 58,
    });
  });

  test('[nvl-t181] once per method and conflicts, written by hand on NestJS: 37 lines in two files more', () => {
    assert.deepEqual(
      sizeOf('nest', ['checked/checked-method.ts', 'checked/checked-back-office.ts']),
      { files: 2, lines: 37 },
    );
  });
});
