import { createConnection, createServer, type Server, type Socket } from 'node:net';

/**
 * A TCP proxy in front of PostgreSQL, so a scenario can take the database away and bring it back
 * without touching the container: the applications connect to the proxy's port. Closed, it refuses
 * new connections and cuts the open ones, as a database that went down does; with a delay, every
 * byte to the database waits, as on a slow network.
 */
export class DatabaseProxy {
  private _server: Server | undefined;
  private _port = 0;
  private _delayMs = 0;
  private readonly _sockets = new Set<Socket>();

  /**
   * @param _targetHost - Where PostgreSQL really is.
   * @param _targetPort - The port PostgreSQL really listens on.
   */
  constructor(
    private readonly _targetHost: string,
    private readonly _targetPort: number,
  ) {}

  /** The port the applications connect to; the same one after every `open()`. */
  get port(): number {
    return this._port;
  }

  /** How many connections of the applications are open through the proxy now. */
  get connections(): number {
    return this._sockets.size / 2;
  }

  /** Takes a free port without listening on it yet: the database is down. */
  async reserve(): Promise<void> {
    await this.open();
    await this.close();
  }

  /** Starts to accept connections: the database is up. */
  open(): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = createServer((client) => {
        this._pipe(client);
      });
      server.once('error', reject);
      server.listen(this._port, '127.0.0.1', () => {
        const address = server.address();
        this._port = typeof address === 'object' && address !== null ? address.port : 0;
        this._server = server;
        resolve();
      });
    });
  }

  /** Refuses new connections and cuts the open ones: the database is down. */
  close(): Promise<void> {
    const server = this._server;
    this._server = undefined;
    for (const socket of this._sockets) {
      socket.destroy();
    }
    this._sockets.clear();
    return new Promise((resolve) => {
      if (server === undefined) {
        resolve();
        return;
      }
      server.close(() => {
        resolve();
      });
    });
  }

  /** Makes every byte to the database wait: a slow database. `0` turns it off. */
  delay(ms: number): void {
    this._delayMs = ms;
  }

  private _pipe(client: Socket): void {
    const upstream = createConnection({ host: this._targetHost, port: this._targetPort });
    for (const socket of [client, upstream]) {
      this._sockets.add(socket);
      socket.on('error', () => {
        // The other side went away; `close` below ends the pair.
      });
    }
    client.on('data', (chunk) => {
      if (this._delayMs === 0) {
        upstream.write(chunk);
        return;
      }
      setTimeout(() => {
        if (!upstream.destroyed) {
          upstream.write(chunk);
        }
      }, this._delayMs);
    });
    upstream.on('data', (chunk) => {
      client.write(chunk);
    });
    client.on('close', () => {
      this._sockets.delete(client);
      upstream.destroy();
    });
    upstream.on('close', () => {
      this._sockets.delete(upstream);
      client.destroy();
    });
  }
}
