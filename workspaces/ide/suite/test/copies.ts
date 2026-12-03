import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ShopApps, type Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import type { RenamePlan } from './ts-server.ts';

/** How a build of a copy ended. */
export interface BuildResult {
  readonly code: number;
  readonly output: string;
}

const TOPIC = fileURLToPath(new URL('../..', import.meta.url));
/** The compiler and the manifest step of the repository, as the applications' build scripts call them. */
const BIN = join(TOPIC, '../../node_modules/.bin');

/** Runs a command of the repository; how it ended and what it printed, never a rejection. */
const run = (command: string, args: readonly string[], cwd: string): Promise<BuildResult> =>
  new Promise((resolve) => {
    execFile(join(BIN, command), [...args], { cwd }, (error, stdout, stderr) => {
      const code = error === null ? 0 : typeof error.code === 'number' ? error.code : 1;
      resolve({ code, output: `${stdout}${stderr}` });
    });
  });

/**
 * A copy of one application in `.run-{name}-{framework}/` of the topic, as a developer's working tree after
 * an edit: the suite changes its files, builds it with the application's compiler settings and
 * starts it from its own `dist/`. The applications themselves are never changed.
 */
export class AppCopy {
  /** The folder of the copy. */
  readonly folder: string;
  /** The application that was copied. */
  readonly framework: Framework;
  private readonly _root: string;

  /**
   * @param framework - The application to copy.
   * @param name - The name of the copy, unique in the suite.
   * @param plugins - The `compilerOptions.plugins` of the copy's tsconfig, for a tsserver on it.
   */
  constructor(framework: Framework, name: string, plugins: readonly string[] = []) {
    this.framework = framework;
    this._root = join(TOPIC, `.run-${name}-${framework}`);
    this.folder = join(this._root, framework);
    rmSync(this._root, { recursive: true, force: true });
    mkdirSync(this.folder, { recursive: true });
    const source = join(TOPIC, framework);
    cpSync(join(source, 'src'), join(this.folder, 'src'), { recursive: true });
    cpSync(join(source, 'package.json'), join(this.folder, 'package.json'));
    const tsconfig = {
      extends: `../../${framework}/tsconfig.build.json`,
      compilerOptions: {
        rootDir: 'src',
        outDir: 'dist',
        ...(plugins.length === 0 ? {} : { plugins: plugins.map((p) => ({ name: p })) }),
      },
      include: ['src'],
    };
    writeFileSync(join(this.folder, 'tsconfig.json'), `${JSON.stringify(tsconfig, null, 2)}\n`);
  }

  /** The text of a file of the copy. */
  text(file: string): string {
    return readFileSync(join(this.folder, file), 'utf8');
  }

  /** Replaces a text of a file by hand, as an edit the editor does not help with. */
  edit(file: string, from: string, to: string): void {
    const text = this.text(file);
    if (!text.includes(from)) {
      throw new RangeError(`${file} has no "${from}"`);
    }
    writeFileSync(join(this.folder, file), text.replace(from, to));
  }

  /** Writes what "rename symbol" changes, as the editor does after the new name is typed. */
  apply(plan: RenamePlan, newName: string): void {
    const files = new Set(plan.edits.map((e) => e.file));
    for (const file of files) {
      const lines = this.text(file).split('\n');
      const edits = plan.edits
        .filter((e) => e.file === file)
        .sort((a, b) => b.line - a.line || b.start - a.start);
      for (const e of edits) {
        const line = lines[e.line - 1] ?? '';
        lines[e.line - 1] =
          `${line.slice(0, e.start - 1)}${e.prefix}${newName}${e.suffix}${line.slice(e.end - 1)}`;
      }
      writeFileSync(join(this.folder, file), lines.join('\n'));
    }
  }

  /**
   * Builds the copy as the application's `npm run build` does: `tsc`, and for Leyyo
   * `leyyo-build manifest` when `tsc` passed.
   */
  async build(): Promise<BuildResult> {
    const compiled = await run('tsc', ['-p', 'tsconfig.json'], this.folder);
    if (compiled.code !== 0 || this.framework === 'nest') {
      return compiled;
    }
    const manifest = await run('leyyo-build', ['manifest'], this.folder);
    return { code: manifest.code, output: `${compiled.output}${manifest.output}` };
  }

  /** The copy as the applications of a topic, to start it from its `dist/`. */
  get apps(): ShopApps {
    return new ShopApps(new URL(`file://${this._root}/`));
  }

  /** Removes the copy. */
  remove(): void {
    rmSync(this._root, { recursive: true, force: true });
  }
}
