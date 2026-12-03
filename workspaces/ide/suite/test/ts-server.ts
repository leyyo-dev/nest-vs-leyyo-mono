import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

/** A place in a file as tsserver writes it: both numbers start at 1. */
export interface Place {
  readonly file: string;
  readonly line: number;
  readonly offset: number;
}

/** A place tsserver answered, with the text of its line. */
export interface Hit {
  /** The file, relative to the folder of the project. */
  readonly file: string;
  readonly line: number;
  /** The text of the line, trimmed. */
  readonly text: string;
}

/** A diagnostic of a file. */
export interface Diagnostic {
  readonly line: number;
  readonly code: number;
  readonly text: string;
  readonly category: string;
  readonly source: string | undefined;
}

/** What a rename would change: every place, by file. */
export interface RenamePlan {
  readonly canRename: boolean;
  /** Why not, when it cannot. */
  readonly message: string | undefined;
  readonly edits: readonly RenameEdit[];
}

/** One replaced span of a rename. */
export interface RenameEdit {
  readonly file: string;
  readonly line: number;
  readonly start: number;
  readonly end: number;
  readonly prefix: string;
  readonly suffix: string;
}

interface Answer {
  readonly type: string;
  readonly request_seq?: number;
  readonly success?: boolean;
  readonly message?: string;
  readonly body?: unknown;
}

interface Span {
  readonly file: string;
  readonly start: { readonly line: number; readonly offset: number };
  readonly end: { readonly line: number; readonly offset: number };
}

const TSSERVER = createRequire(import.meta.url).resolve('typescript/lib/tsserver.js');
const ANSWER_TIMEOUT_MS = 60_000;
/** How tsserver answers a question it has nothing for, e.g. a completion list with no entry. */
const NOTHING = 'No content available.';

/**
 * A real `tsserver` of the repository's TypeScript on one project folder, spoken to over its
 * standard input and output as an editor does (VS Code, IntelliJ).
 */
export class TsServer {
  private readonly _child: ChildProcess;
  private readonly _waiting = new Map<number, (answer: Answer) => void>();
  private _buffer = Buffer.alloc(0);
  private _seq = 0;

  /** The folder of the project: its `tsconfig.json` and `src/`. */
  readonly folder: string;

  /** @param folder - The folder of the project. */
  constructor(folder: string) {
    this.folder = folder;
    this._child = spawn(
      process.execPath,
      [TSSERVER, '--disableAutomaticTypingAcquisition', '--suppressDiagnosticEvents'],
      { cwd: folder, stdio: ['pipe', 'pipe', 'ignore'] },
    );
    this._child.stdout?.on('data', (chunk: Buffer) => {
      this._buffer = Buffer.concat([this._buffer, chunk]);
      this._read();
    });
  }

  /** The absolute path of a file of the project. */
  path(file: string): string {
    return join(this.folder, file);
  }

  /** The text of a file of the project on disk. */
  text(file: string): string {
    return readFileSync(this.path(file), 'utf8');
  }

  /**
   * The place of `target` inside the first `anchor` of a file (the anchor itself without a
   * target), plus `skip` characters. With `content`, in that text instead of the file's.
   */
  place(file: string, anchor: string, target = anchor, skip = 0, content?: string): Place {
    const text = content ?? this.text(file);
    const at = text.indexOf(anchor);
    const inner = anchor.indexOf(target);
    if (at < 0 || inner < 0) {
      throw new RangeError(`${file} has no "${anchor}" with "${target}"`);
    }
    const before = text.slice(0, at + inner + skip);
    const line = before.split('\n').length;
    return { file, line, offset: before.length - before.lastIndexOf('\n') };
  }

  /** Opens a file as an editor does; with `content`, as a buffer that differs from the disk. */
  async open(file: string, content?: string): Promise<void> {
    await this._request('updateOpen', {
      openFiles: [
        { file: this.path(file), ...(content === undefined ? {} : { fileContent: content }) },
      ],
    });
  }

  /** Closes a buffer, so the file on disk counts again. */
  async close(file: string): Promise<void> {
    await this._request('updateOpen', { closedFiles: [this.path(file)] });
  }

  /**
   * Asks with a buffer that differs from the disk: the file with `from` replaced by `to`, as
   * typed in the editor and not saved. `ask` gets the text of the buffer.
   */
  async edited<T>(
    file: string,
    from: string,
    to: string,
    ask: (content: string) => Promise<T>,
  ): Promise<T> {
    const text = this.text(file);
    if (!text.includes(from)) {
      throw new RangeError(`${file} has no "${from}"`);
    }
    const content = text.replace(from, to);
    await this.open(file, content);
    try {
      return await ask(content);
    } finally {
      await this.close(file);
    }
  }

  /** "Go to definition" at a place. */
  async definition(place: Place): Promise<readonly Hit[]> {
    return this._hits(await this._request('definition', this._args(place)));
  }

  /** "Go to implementation" at a place. */
  async implementation(place: Place): Promise<readonly Hit[]> {
    return this._hits(await this._request('implementation', this._args(place)));
  }

  /** "Find all references" at a place, the definition included. */
  async references(place: Place): Promise<readonly Hit[]> {
    const body = (await this._request('references', this._args(place))) as
      { readonly refs: readonly Span[] } | undefined;
    return this._hits(body?.refs ?? []);
  }

  /** What "rename symbol" at a place would change; nothing is written. */
  async rename(place: Place): Promise<RenamePlan> {
    const body = (await this._request('rename', {
      ...this._args(place),
      findInComments: false,
      findInStrings: false,
    })) as {
      readonly info: { readonly canRename: boolean; readonly localizedErrorMessage?: string };
      readonly locs: readonly {
        readonly file: string;
        readonly locs: readonly (Span & { prefixText?: string; suffixText?: string })[];
      }[];
    };
    const edits = body.locs.flatMap((group) =>
      group.locs.map((l) => ({
        file: this._relative(group.file),
        line: l.start.line,
        start: l.start.offset,
        end: l.end.offset,
        prefix: l.prefixText ?? '',
        suffix: l.suffixText ?? '',
      })),
    );
    return {
      canRename: body.info.canRename,
      message: body.info.localizedErrorMessage,
      edits,
    };
  }

  /** The names the completion list offers at a place. */
  async completions(place: Place): Promise<readonly string[]> {
    const body = (await this._request('completionInfo', this._args(place))) as
      { readonly entries: readonly { readonly name: string }[] } | undefined;
    return (body?.entries ?? []).map((e) => e.name);
  }

  /** The semantic diagnostics of a file: what the editor underlines. */
  async diagnostics(file: string): Promise<readonly Diagnostic[]> {
    const body = (await this._request('semanticDiagnosticsSync', {
      file: this.path(file),
    })) as readonly {
      readonly start: { readonly line: number };
      readonly code: number;
      readonly text: string;
      readonly category: string;
      readonly source?: string;
    }[];
    return body.map((d) => ({
      line: d.start.line,
      code: d.code,
      text: d.text,
      category: d.category,
      source: d.source,
    }));
  }

  /** "Go to symbol in workspace": the symbols whose name matches. */
  async symbols(search: string, file: string): Promise<readonly string[]> {
    const body = (await this._request('navto', {
      searchValue: search,
      file: this.path(file),
    })) as readonly { readonly name: string }[];
    return body.map((s) => s.name);
  }

  /** Stops the server and waits until it is gone. */
  stop(): Promise<void> {
    if (this._child.exitCode !== null || this._child.signalCode !== null) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this._child.once('exit', () => {
        resolve();
      });
      this._child.kill('SIGTERM');
    });
  }

  private _args(place: Place): Record<string, unknown> {
    return { file: this.path(place.file), line: place.line, offset: place.offset };
  }

  private _relative(file: string): string {
    return file.startsWith(`${this.folder}/`) ? file.slice(this.folder.length + 1) : file;
  }

  /** The spans as places with the text of their line, as it is on disk. */
  private _hits(spans: unknown): readonly Hit[] {
    return ((spans ?? []) as readonly Span[]).map((s) => ({
      file: this._relative(s.file),
      line: s.start.line,
      text: (readFileSync(s.file, 'utf8').split('\n')[s.start.line - 1] ?? '').trim(),
    }));
  }

  private _request(command: string, args: Record<string, unknown>): Promise<unknown> {
    const seq = ++this._seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._waiting.delete(seq);
        reject(new RangeError(`tsserver did not answer ${command}`));
      }, ANSWER_TIMEOUT_MS);
      this._waiting.set(seq, (answer) => {
        clearTimeout(timer);
        if (answer.success === false && answer.message === NOTHING) {
          resolve(undefined);
        } else if (answer.success === false) {
          reject(new RangeError(`tsserver refused ${command}: ${answer.message ?? ''}`));
        } else {
          resolve(answer.body);
        }
      });
      this._child.stdin?.write(
        `${JSON.stringify({ seq, type: 'request', command, arguments: args })}\n`,
      );
    });
  }

  /** Takes the complete messages out of the buffer: `Content-Length: N`, an empty line, N bytes. */
  private _read(): void {
    for (;;) {
      const headerEnd = this._buffer.indexOf('\r\n\r\n');
      if (headerEnd < 0) {
        return;
      }
      const length = Number(
        /Content-Length: (\d+)/.exec(this._buffer.toString('utf8', 0, headerEnd))?.[1],
      );
      const start = headerEnd + 4;
      if (this._buffer.length < start + length) {
        return;
      }
      const answer = JSON.parse(this._buffer.toString('utf8', start, start + length)) as Answer;
      this._buffer = this._buffer.subarray(start + length);
      if (answer.type === 'response' && answer.request_seq !== undefined) {
        this._waiting.get(answer.request_seq)?.(answer);
        this._waiting.delete(answer.request_seq);
      }
    }
  }
}
