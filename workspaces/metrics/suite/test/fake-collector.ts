import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gunzipSync } from 'node:zlib';

/** A batch the agent of `@nestjs/observe` posted: where to, how, and its JSON. */
export interface Batch {
  readonly path: string;
  readonly contentType: string | undefined;
  readonly encoding: string | undefined;
  readonly body: Record<string, unknown>;
}

/**
 * Stands in for the collector of `@nestjs/observe` on 127.0.0.1 (`OBSERVE_ENDPOINT`), so what the
 * agent would send to its hosted service is read here and never leaves the machine. It accepts
 * every batch with `200 {}`.
 */
export class FakeCollector {
  private readonly _server: Server;
  /** The batches received so far. */
  readonly batches: Batch[] = [];

  constructor() {
    this._server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        const raw = Buffer.concat(chunks);
        const encoding = request.headers['content-encoding'];
        const text = (encoding === 'gzip' ? gunzipSync(raw) : raw).toString('utf8');
        this.batches.push({
          path: request.url ?? '',
          contentType: request.headers['content-type'],
          encoding,
          body: JSON.parse(text) as Record<string, unknown>,
        });
        response.writeHead(200, { 'Content-Type': 'application/json' });
        response.end('{}');
      });
    });
  }

  /** Listens on a free port and answers its address. */
  start(): Promise<string> {
    return new Promise((resolve) => {
      this._server.listen(0, '127.0.0.1', () => {
        resolve(`http://127.0.0.1:${String((this._server.address() as AddressInfo).port)}`);
      });
    });
  }

  /** Closes the server and its open connections. */
  stop(): Promise<void> {
    return new Promise((resolve) => {
      this._server.close(() => {
        resolve();
      });
      this._server.closeAllConnections();
    });
  }
}
