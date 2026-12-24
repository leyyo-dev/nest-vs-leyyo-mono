import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ShopApps, type Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import { generator } from './generator.ts';

/** How a command of a copy ended and what it printed, colours removed. */
export interface CommandResult {
  readonly code: number;
  readonly output: string;
}

/** Generous: the machine may be busy with other suites. */
export const TEST_TIMEOUT_MS = 180_000;

const BIN = join(generator.TOPIC, '../../node_modules/.bin');
// eslint-disable-next-line no-control-regex -- the escape sequences of a terminal are control characters
const ANSI = /\u001b\[[0-9;]*m/g;

/**
 * Both applications at a size of their own in `.run-{name}/` of the topic, as a developer's
 * working tree: the suite edits its files, builds it with the scripts of the application's
 * package.json and starts it from its own `dist/`. The applications themselves are never changed.
 */
export class Copy {
  /** Starts the built applications of the copy. */
  readonly apps: ShopApps;
  private readonly _root: string;

  /**
   * @param name - The name of the copy, unique in the suite.
   * @param areas - The number of feature areas of both applications.
   */
  constructor(name: string, areas = 2) {
    this._root = generator.generate(`.run-${name}`, areas);
    this.apps = new ShopApps(pathToFileURL(`${this._root}/`));
  }

  /** The folder of an application of the copy. */
  folderOf(side: Framework): string {
    return join(this._root, side);
  }

  /** The text of a file of the copy. */
  text(side: Framework, file: string): string {
    return readFileSync(join(this.folderOf(side), file), 'utf8');
  }

  /** Writes a file of the copy. */
  write(side: Framework, file: string, text: string): void {
    writeFileSync(join(this.folderOf(side), file), text);
  }

  /** Replaces a text of a file by hand, as a developer's edit. */
  edit(side: Framework, file: string, from: string, to: string): void {
    const text = this.text(side, file);
    if (!text.includes(from)) {
      throw new RangeError(`${file} has no "${from}"`);
    }
    this.write(side, file, text.replace(from, to));
  }

  /** Whether a file of the copy exists. */
  has(side: Framework, file: string): boolean {
    return statSync(join(this.folderOf(side), file), { throwIfNoEntry: false }) !== undefined;
  }

  /** `npm run {script}` in an application of the copy, as a developer types it. */
  npm(side: Framework, script: string): Promise<CommandResult> {
    return this._run('npm', ['run', script], side);
  }

  /**
   * A command of `node_modules/.bin` in an application of the copy, looked up as `npm exec` does
   * from the application: its own folder first, then the repository's. npm may keep a tool in
   * the workspace that declares it (`@nestjs/cli` 12.1 is installed below `build-cost/nest`, not
   * at the root).
   */
  tool(side: Framework, command: string, args: readonly string[]): Promise<CommandResult> {
    const bin = [join(generator.TOPIC, side, 'node_modules/.bin'), BIN]
      .map((folder) => join(folder, command))
      .find((path) => existsSync(path));
    return this._run(bin ?? command, args, side);
  }

  /** The files below a folder of an application, by their path in it, with the time of their last write. */
  files(side: Framework, folder: string): Map<string, number> {
    const found = new Map<string, number>();
    const root = join(this.folderOf(side), folder);
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const file = join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(file);
        } else {
          found.set(relative(root, file), statSync(file).mtimeMs);
        }
      }
    };
    if (statSync(root, { throwIfNoEntry: false }) !== undefined) {
      walk(root);
    }
    return found;
  }

  /** Removes the copy. */
  remove(): void {
    rmSync(this._root, { recursive: true, force: true });
  }

  private _run(command: string, args: readonly string[], side: Framework): Promise<CommandResult> {
    return new Promise((resolve) => {
      execFile(
        command,
        [...args],
        { cwd: this.folderOf(side), env: { ...process.env, NO_COLOR: '1' } },
        (error, stdout, stderr) => {
          const code = error === null ? 0 : typeof error.code === 'number' ? error.code : 1;
          resolve({ code, output: `${stdout}${stderr}`.replace(ANSI, '') });
        },
      );
    });
  }
}

/** The file names of a listing that end in a suffix. */
export const ending = (files: Map<string, number>, suffix: string): string[] =>
  [...files.keys()].filter((f) => f.endsWith(suffix)).sort();
