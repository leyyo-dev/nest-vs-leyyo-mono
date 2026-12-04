// The edits of `../../edits.json`: what a developer saves in each scenario, per side, how the
// suite saves it and takes it back, and how many lines it is.
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { codeLinesOf, type Probe } from './shell.ts';

/** The lines `from` of a file replaced with the lines `to`, or the file created with `create`. */
interface Change {
  readonly file: string;
  readonly from?: readonly string[];
  readonly to?: readonly string[];
  readonly create?: readonly string[];
}

/** One save: its changes and the answer that shows it. `{{n}}` is the number of the save. */
interface Edit {
  readonly probe: Probe;
  readonly changes: readonly Change[];
}

/** The scenarios, the same on both sides. */
export type EditName =
  | 'body'
  | 'dto'
  | 'dto-forgotten'
  | 'route'
  | 'file'
  | 'file-forgotten'
  | 'type-error'
  | 'syntax-error';

/** The edits of one side. */
interface SideEdits {
  /** The answer of the state every edit starts from. */
  readonly baseline: Probe;
  /** What is written by hand after the generator to reach that state. */
  readonly setup: readonly Change[];
  readonly edits: Readonly<Record<EditName, Edit>>;
}

/** A side of the comparison. */
export type Side = 'leyyo' | 'nest';

/** Lines of code a save adds and takes out, and the files it touches. */
export interface Written {
  readonly files: number;
  readonly added: number;
  readonly removed: number;
}

const ALL = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../edits.json', import.meta.url)), 'utf8'),
) as Readonly<Record<Side, SideEdits>>;

/** The edits of a side. */
export const editsOf = (side: Side): SideEdits => ALL[side];

const fill = (lines: readonly string[], n: number): string =>
  lines.map((line) => line.replaceAll('{{n}}', String(n))).join('\n');

/** The probe of an edit for the save `n`. */
export const probeOf = (probe: Probe, n: number): Probe => ({
  path: probe.path,
  includes: probe.includes.replaceAll('{{n}}', String(n)),
});

/**
 * Saves changes in a project, one file after the other as an editor's "save all" does, and
 * returns what takes them back: the files as they were, a created file deleted.
 */
export const save = (project: string, changes: readonly Change[], n: number): (() => void) => {
  const before = new Map<string, string | undefined>();
  for (const change of changes) {
    const file = `${project}/${change.file}`;
    if (!before.has(file)) {
      before.set(file, existsSync(file) ? readFileSync(file, 'utf8') : undefined);
    }
  }
  for (const change of changes) {
    const file = `${project}/${change.file}`;
    if (change.create === undefined) {
      const text = readFileSync(file, 'utf8');
      const from = fill(change.from ?? [], n);
      // The text it replaces must be there, else the generator of the side changed.
      assert.ok(text.includes(from), `${change.file} no longer holds: ${from}`);
      writeFileSync(file, text.replace(from, fill(change.to ?? [], n)));
    } else {
      writeFileSync(file, `${fill(change.create, n)}\n`);
    }
  }
  return () => {
    for (const [file, text] of before) {
      if (text === undefined) {
        rmSync(file, { force: true });
      } else {
        writeFileSync(file, text);
      }
    }
  };
};

/** The lines of `right` that `left` does not hold, each line of `left` used once. */
const missingFrom = (left: readonly string[], right: readonly string[]): number => {
  const rest = [...left];
  let missing = 0;
  for (const line of right) {
    const index = rest.indexOf(line);
    if (index === -1) {
      missing += 1;
    } else {
      rest.splice(index, 1);
    }
  }
  return missing;
};

/** What some changes are in lines of code, without blank lines and comments. */
export const writtenOf = (changes: readonly Change[]): Written => {
  let added = 0;
  let removed = 0;
  for (const change of changes) {
    const from = codeLinesOf((change.from ?? []).join('\n'));
    const to = codeLinesOf((change.create ?? change.to ?? []).join('\n'));
    added += missingFrom(from, to);
    removed += missingFrom(to, from);
  }
  return { files: new Set(changes.map((change) => change.file)).size, added, removed };
};
