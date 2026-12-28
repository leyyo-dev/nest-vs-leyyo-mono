// What each side writes: files and lines without blanks and comments, per row of the README.
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { sizeOf } from './code.ts';

describe('code', () => {
  test('[nvl-t541] the shop the editor is asked about: 101 lines in 9 files on Leyyo, 93 in 8 on NestJS; its start 23 lines in 3 files on Leyyo, 19 in 2 on NestJS', () => {
    assert.deepEqual(
      sizeOf('leyyo', [
        'leyyo/namespace.ts',
        'bikes.controller.ts',
        'bikes.service.ts',
        'price-list.ts',
        'static-price-list.ts',
        'extra.ts',
        'reserve-bike.ts',
        'reservation.ts',
        'shop.config.ts',
      ]),
      { files: 9, lines: 101 },
    );
    assert.deepEqual(
      sizeOf('nest', [
        'bikes.controller.ts',
        'bikes.service.ts',
        'price-list.ts',
        'static-price-list.ts',
        'extra.dto.ts',
        'reserve-bike.dto.ts',
        'reservation.dto.ts',
        'shop.config.ts',
      ]),
      { files: 8, lines: 93 },
    );
    assert.deepEqual(sizeOf('leyyo', ['leyyo/guard.ts', 'main.ts', 'app-setup.service.ts']), {
      files: 3,
      lines: 23,
    });
    assert.deepEqual(sizeOf('nest', ['app.module.ts', 'main.ts']), { files: 2, lines: 19 });
  });
});
