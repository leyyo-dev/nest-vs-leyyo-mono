import { createRequire } from 'node:module';
import type { Framework } from '@leyyo/nest-vs-leyyo-shared/testing';

/** What `commands/generate.cjs` of the topic exports; the suite and `measure.cjs` share it. */
interface Generator {
  /** The folder of the topic. */
  readonly TOPIC: string;
  /** The number of areas kept in `leyyo/src` and `nest/src`. */
  readonly SAMPLE_AREAS: number;
  /** The files the generator owns in an application of `count` areas, by their path. */
  generated(side: Framework, count: number): Record<string, string>;
  /** Writes both applications with `count` areas into the `.run-*` folder `out` of the topic. */
  generate(out: string, count: number): string;
  /** The code lines of a text: no blank lines, no comment lines. */
  codeLines(text: string): number;
}

/** The generator of the topic, the same code `measure.cjs` runs. */
export const generator = createRequire(import.meta.url)('../../commands/generate.cjs') as Generator;
