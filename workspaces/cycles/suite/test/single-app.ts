import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ShopApps } from '@leyyo/vs-nest-shared/testing';

/** How a command of the application ended and what it printed, colours removed. */
export interface CommandResult {
  readonly code: number;
  readonly output: string;
}

const TOPIC = fileURLToPath(new URL('../..', import.meta.url));
const BIN = join(TOPIC, '../../node_modules/.bin');
// eslint-disable-next-line no-control-regex -- the escape sequences of a terminal are control characters
const ANSI = /\u001b\[[0-9;]*m/g;

/**
 * One variant of case 5 of the Leyyo application as an application of its own, in
 * `.run-{name}/leyyo` of the topic: its entry point, its folder, `src/shop` and the namespace,
 * with the package.json and the compiler settings of `leyyo/`. `leyyo extract` reads a package as one
 * application and records a class without an FQN by its name, and `leyyo/` holds an
 * `OrdersService` per variant; here it sees the two services of one variant, as in a project.
 * With a second variant in the copy it sees two classes of each name, as in `leyyo/`.
 */
export class SingleApp {
  /** Starts the built application. */
  readonly apps: ShopApps;
  /** `dist/{entry}.js` of the application. */
  readonly entry: string;
  private readonly _root: string;
  private readonly _folder: string;

  /**
   * @param name - The name of the copy, unique in the suite.
   * @param variant - The variant of case 5: `naive`, `named` or `at-start`.
   * @param second - Another variant copied next to it, with its entry point.
   */
  constructor(name: string, variant: string, second?: string) {
    this.entry = `eager.${variant}.main`;
    this._root = join(TOPIC, `.run-${name}`);
    this._folder = join(this._root, 'leyyo');
    const source = join(TOPIC, 'leyyo');
    rmSync(this._root, { recursive: true, force: true });
    mkdirSync(join(this._folder, 'src/eager'), { recursive: true });
    for (const file of ['package.json', 'tsconfig.build.json']) {
      cpSync(join(source, file), join(this._folder, file));
    }
    // One folder deeper than `leyyo/`: the shared compiler options are one step further up.
    writeFileSync(
      join(this._folder, 'tsconfig.json'),
      readFileSync(join(source, 'tsconfig.json'), 'utf8').replace(
        '"../../../tsconfig.base.json"',
        '"../../../../tsconfig.base.json"',
      ),
    );
    const parts = ['leyyo/namespace.ts', 'shop', `eager/${variant}`, `${this.entry}.ts`];
    if (second !== undefined) {
      parts.push(`eager/${second}`, `eager.${second}.main.ts`);
    }
    for (const part of parts) {
      cpSync(join(source, 'src', part), join(this._folder, 'src', part), { recursive: true });
    }
    this.apps = new ShopApps(pathToFileURL(`${this._root}/`));
  }

  /** `leyyo extract` in the application, as `npm run dev` and `npm run build` of `leyyo new` run it. */
  gen(): Promise<CommandResult> {
    return this._run(join(BIN, 'leyyo'), ['extract']);
  }

  /** `npm run build` of the application. */
  build(): Promise<CommandResult> {
    return this._run('npm', ['run', 'build']);
  }

  /** The records `leyyo extract` wrote, as the build copied them next to the code. */
  records(): Readonly<Record<string, unknown>> {
    return JSON.parse(
      readFileSync(join(this._folder, 'dist/assets/leyyo/types.json'), 'utf8'),
    ) as Record<string, unknown>;
  }

  /** The text of a file of the application; `undefined` when there is none. */
  text(file: string): string | undefined {
    try {
      return readFileSync(join(this._folder, file), 'utf8');
    } catch {
      return undefined;
    }
  }

  /** Replaces a text of a file by hand, as a developer's edit. */
  edit(file: string, from: string, to: string): void {
    const text = this.text(file);
    if (text?.includes(from) !== true) {
      throw new RangeError(`${file} has no "${from}"`);
    }
    writeFileSync(join(this._folder, file), text.replace(from, to));
  }

  /** Removes the application. */
  remove(): void {
    rmSync(this._root, { recursive: true, force: true });
  }

  private _run(command: string, args: readonly string[]): Promise<CommandResult> {
    return new Promise((resolve) => {
      execFile(
        command,
        [...args],
        { cwd: this._folder, env: { ...process.env, NO_COLOR: '1' } },
        (error, stdout, stderr) => {
          const code = error === null ? 0 : typeof error.code === 'number' ? error.code : 1;
          resolve({ code, output: `${stdout}${stderr}`.replace(ANSI, '') });
        },
      );
    });
  }
}
