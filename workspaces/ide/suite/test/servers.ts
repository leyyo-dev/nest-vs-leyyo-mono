import type { Framework } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import { TsServer, type Diagnostic, type Hit } from './ts-server.ts';

/** Every test of the topic may build and start a copy of an application. */
export const TEST_TIMEOUT_MS = 120_000;

/** A tsserver on an application of the topic, its project loaded through the entry point. */
export const serverOf = async (framework: Framework): Promise<TsServer> => {
  const server = new TsServer(apps.folderOf(framework));
  await server.open('src/main.ts');
  return server;
};

/** The hits as `file: text of the line`, in the order tsserver answered them. */
export const linesOf = (hits: readonly Hit[]): string[] =>
  hits.map((h) => `${h.file.replace('src/', '')}: ${h.text}`);

/**
 * The diagnostics as `TS{code}: first line of the text`. An unused import (TS6133) is left out:
 * the buffers of the tests replace a name, which leaves its import behind.
 */
const errorsOf = (diagnostics: readonly Diagnostic[]): string[] =>
  diagnostics
    .filter((d) => d.code !== 6133)
    .map((d) => `TS${String(d.code)}: ${d.text.split('\n')[0] ?? ''}`);

/**
 * The completion list after `from` of a file became `typed` in the editor, with the cursor at
 * the `|` of `typed`.
 */
export const completionsAt = (
  server: TsServer,
  file: string,
  from: string,
  typed: string,
): Promise<readonly string[]> => {
  const cursor = typed.indexOf('|');
  const to = typed.replace('|', '');
  return server.edited(file, from, to, (content) =>
    server.completions(server.place(file, to, to, cursor, content)),
  );
};

/** What the editor underlines after `from` of a file became `to`, not saved. */
export const errorsAfter = async (
  server: TsServer,
  file: string,
  from: string,
  to: string,
): Promise<string[]> =>
  errorsOf(await server.edited(file, from, to, () => server.diagnostics(file)));
