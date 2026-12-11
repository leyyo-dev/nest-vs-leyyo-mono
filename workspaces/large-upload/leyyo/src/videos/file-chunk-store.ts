import { createReadStream } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { config } from '@leyyo/core';
import {
  canRemoveUpload,
  type ChunkCompletion,
  type ChunkedUploadAnswer,
  type ChunkedUploadRecord,
  type ChunkPart,
  type ChunkStore,
  type ChunkWrite,
} from '@leyyo/file-chunked';
import { ShopConfig } from '../shop/shop.config.ts';

/** An upload as its file `upload.json` keeps it: the record and the parts written to the bucket. */
interface Entry {
  readonly record: ChunkedUploadRecord;
  readonly parts: readonly ChunkPart[];
}

/** A chunk on its way into a part: the file `<start>.chunk` of the folder of its upload. */
interface ChunkFile {
  readonly path: string;
  readonly start: number;
  readonly end: number;
}

/** The ids the uploader makes (base64url); anything else in an address names no folder. */
const ID = /^[\w-]+$/;
const RECORD = 'upload.json';
const CHUNK = /^(\d+)\.chunk$/;

/**
 * The chunked uploads of the shop in a folder (`SHOP_CHUNK_DIR`), so they are still there after a
 * restart: a folder per upload with its record (`upload.json`) and the chunks that wait for a
 * whole part. For ONE process on the folder: the changes of an upload run one after the other in
 * this process, and a record is replaced by a rename, so a crash leaves the old or the new one.
 */
class FileChunkStore implements ChunkStore {
  readonly name = 'file';
  readonly maxChunkBytes = 64 * 1024 * 1024;
  private _dir = '';
  private readonly _queues = new Map<string, Promise<unknown>>();

  async open(): Promise<void> {
    this._dir = config.get(ShopConfig).chunkDir;
    await mkdir(this._dir, { recursive: true });
  }

  async create(record: ChunkedUploadRecord): Promise<void> {
    await mkdir(join(this._dir, record.id), { recursive: true });
    await this._save({ record, parts: [] });
  }

  async find(id: string): Promise<ChunkedUploadRecord | undefined> {
    return (await this._read(id))?.record;
  }

  async countActive(callerKey: string, nowMs: number): Promise<number> {
    const records = await this._records();
    return records.filter(
      (r) => r.callerKey === callerKey && r.state === 'uploading' && r.expiresAtMs > nowMs,
    ).length;
  }

  append(id: string, write: ChunkWrite): Promise<boolean> {
    return this._alone(id, async () => {
      const entry = await this._read(id);
      if (entry?.record.state !== 'uploading' || entry.record.offsetBytes !== write.startBytes) {
        return false;
      }
      // The chunk first: a crash before the record moves leaves a file past the offset, which is
      // never read and is replaced by the chunk that comes at that offset.
      await this._replace(join(this._dir, id, `${String(write.startBytes)}.chunk`), write.bytes);
      await this._save({
        ...entry,
        record: {
          ...entry.record,
          offsetBytes: write.startBytes + write.bytes.length,
          expiresAtMs: write.expiresAtMs,
          lastStartBytes: write.startBytes,
          lastDigest: write.digest,
        },
      });
      return true;
    });
  }

  claim(id: string, nowMs: number, untilMs: number, claim?: string): Promise<boolean> {
    return this._change(id, (r) =>
      r.offsetBytes === r.lengthBytes &&
      (r.state === 'uploading' || (r.state === 'completing' && (r.claimedUntilMs ?? 0) <= nowMs))
        ? { ...r, state: 'completing', claimedUntilMs: untilMs, completionClaim: claim }
        : undefined,
    );
  }

  renewClaim(id: string, claim: string, untilMs: number): Promise<boolean> {
    return this._change(id, (r) =>
      r.state === 'completing' && r.completionClaim === claim
        ? { ...r, claimedUntilMs: untilMs }
        : undefined,
    );
  }

  settleCompletion(id: string, claim: string, outcome: ChunkCompletion): Promise<boolean> {
    return this._alone(id, async () => {
      const entry = await this._read(id);
      if (entry?.record.state !== 'completing' || entry.record.completionClaim !== claim) {
        return false;
      }
      if (outcome.kind === 'discard') {
        await rm(join(this._dir, id), { recursive: true, force: true });
      } else if (outcome.kind === 'release') {
        await this._save({ ...entry, record: this._released(entry.record) });
      } else {
        await this._finish(entry.record, outcome.expiresAtMs, outcome.answer);
      }
      return true;
    });
  }

  async release(id: string): Promise<void> {
    await this._change(id, (r) => this._released(r));
  }

  async finish(id: string, expiresAtMs: number, answer?: ChunkedUploadAnswer): Promise<void> {
    await this._alone(id, async () => {
      const entry = await this._read(id);
      if (entry !== undefined) {
        await this._finish(entry.record, expiresAtMs, answer);
      }
    });
  }

  async *chunks(id: string, fromBytes = 0): AsyncIterable<Uint8Array> {
    const offset = (await this._read(id))?.record.offsetBytes ?? 0;
    for (const chunk of await this._chunkFiles(id)) {
      if (chunk.end > fromBytes && chunk.start < offset) {
        // Read a mebibyte at a time: the part cutter stops reading where its part is full.
        const start = Math.max(0, fromBytes - chunk.start);
        yield* createReadStream(chunk.path, { start, highWaterMark: 1024 * 1024 });
      }
    }
  }

  async keepPart(id: string, part: ChunkPart): Promise<void> {
    await this._alone(id, async () => {
      const entry = await this._read(id);
      if (entry === undefined) {
        return;
      }
      const others = entry.parts.filter((p) => p.partNumber !== part.partNumber);
      await this._save({ ...entry, parts: [...others, part] });
      for (const chunk of await this._chunkFiles(id)) {
        if (chunk.end <= part.endBytes) {
          await rm(chunk.path, { force: true });
        }
      }
    });
  }

  async parts(id: string): Promise<readonly ChunkPart[]> {
    const parts = (await this._read(id))?.parts ?? [];
    return [...parts].sort((a, b) => a.partNumber - b.partNumber);
  }

  markAssembled(id: string, claim?: string): Promise<boolean> {
    return this._change(id, (r) =>
      r.multipart !== undefined &&
      (claim === undefined || (r.state === 'completing' && r.completionClaim === claim))
        ? { ...r, multipart: { ...r.multipart, isAssembled: true } }
        : undefined,
    );
  }

  async remove(id: string): Promise<void> {
    if (ID.test(id)) {
      await this._alone(id, () => rm(join(this._dir, id), { recursive: true, force: true }));
    }
  }

  removeInactive(
    id: string,
    nowMs: number,
    expiredOnly = false,
  ): Promise<ChunkedUploadRecord | undefined> {
    return this._alone(id, async () => {
      const record = (await this._read(id))?.record;
      if (record === undefined || !canRemoveUpload(record, nowMs, expiredOnly)) {
        return undefined;
      }
      await rm(join(this._dir, id), { recursive: true, force: true });
      return record;
    });
  }

  async expired(nowMs: number, limit: number): Promise<readonly string[]> {
    const records = await this._records();
    return records
      .filter((r) => canRemoveUpload(r, nowMs, true))
      .slice(0, limit)
      .map((r) => r.id);
  }

  /** Runs the changes of one upload one after the other, so two calls at once never both win. */
  private _alone<T>(id: string, work: () => Promise<T>): Promise<T> {
    const run = (this._queues.get(id) ?? Promise.resolve()).then(work);
    const tail: Promise<void> = run
      .then(
        () => undefined,
        () => undefined,
      )
      .then(() => {
        if (this._queues.get(id) === tail) {
          this._queues.delete(id);
        }
      });
    this._queues.set(id, tail);
    return run;
  }

  /** Replaces the record of an upload by what `change` makes of it; `false` when it makes nothing. */
  private _change(
    id: string,
    change: (record: ChunkedUploadRecord) => ChunkedUploadRecord | undefined,
  ): Promise<boolean> {
    return this._alone(id, async () => {
      const entry = await this._read(id);
      const record = entry === undefined ? undefined : change(entry.record);
      if (entry === undefined || record === undefined) {
        return false;
      }
      await this._save({ ...entry, record });
      return true;
    });
  }

  private _released(record: ChunkedUploadRecord): ChunkedUploadRecord {
    return { ...record, state: 'uploading', claimedUntilMs: undefined, completionClaim: undefined };
  }

  /** Marks an upload `done`: only its record stays, with the answer of its completion. */
  private async _finish(
    record: ChunkedUploadRecord,
    expiresAtMs: number,
    answer: ChunkedUploadAnswer | undefined,
  ): Promise<void> {
    await this._save({
      record: { ...this._released(record), state: 'done', expiresAtMs, answer },
      parts: [],
    });
    for (const chunk of await this._chunkFiles(record.id)) {
      await rm(chunk.path, { force: true });
    }
  }

  private async _read(id: string): Promise<Entry | undefined> {
    const text = ID.test(id)
      ? await readFile(join(this._dir, id, RECORD), 'utf8').catch(() => undefined)
      : undefined;
    return text === undefined ? undefined : (JSON.parse(text) as Entry);
  }

  private _save(entry: Entry): Promise<void> {
    return this._replace(join(this._dir, entry.record.id, RECORD), JSON.stringify(entry));
  }

  /** Writes a file under another name and renames it, so nobody reads half of it. */
  private async _replace(path: string, content: string | Uint8Array): Promise<void> {
    await writeFile(`${path}.tmp`, content);
    await rename(`${path}.tmp`, path);
  }

  private async _records(): Promise<ChunkedUploadRecord[]> {
    const ids = await readdir(this._dir);
    const entries = await Promise.all(ids.map((id) => this._read(id)));
    return entries.flatMap((e) => (e === undefined ? [] : [e.record]));
  }

  /** The chunks of an upload that wait for a part, in the order of their starts. */
  private async _chunkFiles(id: string): Promise<ChunkFile[]> {
    const names = await readdir(join(this._dir, id)).catch(() => []);
    const files: ChunkFile[] = [];
    for (const name of names) {
      const start = CHUNK.exec(name)?.[1];
      const path = join(this._dir, id, name);
      const info = start === undefined ? undefined : await stat(path).catch(() => undefined);
      if (start !== undefined && info !== undefined) {
        files.push({ path, start: Number(start), end: Number(start) + info.size });
      }
    }
    return files.sort((a, b) => a.start - b.start);
  }
}

/** A store of chunked uploads in the folder `SHOP_CHUNK_DIR`: `chunkStores.attach(name, fileChunkStore())`. */
export function fileChunkStore(): ChunkStore {
  return new FileChunkStore();
}
