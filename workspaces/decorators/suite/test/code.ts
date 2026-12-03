import { readFileSync } from 'node:fs';
import type { Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

/** The size of what a row writes. */
export interface CodeSize {
  readonly files: number;
  /** Lines that are neither blank nor comment. */
  readonly lines: number;
}

const linesOf = (source: string): number =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => line.trim() !== '' && !line.trim().startsWith('//')).length;

/** The files of an application under `src/`, counted without blank lines and comments. */
export const sizeOf = (framework: Framework, files: readonly string[]): CodeSize => ({
  files: files.length,
  lines: files
    .map((file) => linesOf(readFileSync(`${apps.folderOf(framework)}/src/${file}`, 'utf8')))
    .reduce((sum, lines) => sum + lines, 0),
});
