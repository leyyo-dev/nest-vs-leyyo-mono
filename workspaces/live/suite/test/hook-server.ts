import { generateKeyPairSync } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { hubSigning } from '@leyyo/core';

/** What a process of the service sent up: the channel, its data and the process that sent it. */
export interface HookReport {
  readonly pod: string;
  readonly channel: string;
  readonly data: Readonly<Record<string, unknown>>;
}

const readBody = async (request: IncomingMessage): Promise<unknown> => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(chunk as Buffer);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text === '' ? undefined : (JSON.parse(text) as unknown);
};

/**
 * The central application of the hub as the suite plays it: the routes of Leyyo's HTTP hook
 * transport (`docs/hooks.md` of leyyo/common-mono, section 3), nothing more. A process polls
 * `GET /pods/{pod}/leyyo/hooks/{channel}`, asks the state with `POST .../{channel}/request` and
 * sends its declarations and results with `POST .../{channel}`. The two processes of a test run
 * on one machine and name the same host, so each has a base path of its own to be told apart.
 * Every command is signed with an Ed25519 key made for the run (`hubSigning.sign` of
 * `@leyyo/core`, what a central application calls); the processes hold its public half.
 */
export class HookServer {
  private readonly _items = new Map<string, unknown[]>();
  private readonly _state = new Map<string, Record<string, unknown>>();
  private readonly _reports: HookReport[] = [];
  private readonly _polls = new Set<string>();
  private readonly _privateKey: string;
  /** The public key the processes check the commands with (`HUB_VERIFY_KEY`). */
  readonly verifyKey: string;

  private constructor(private readonly _server: Server) {
    const pair = generateKeyPairSync('ed25519');
    this._privateKey = pair.privateKey.export({ type: 'pkcs8', format: 'pem' });
    this.verifyKey = pair.publicKey.export({ type: 'spki', format: 'pem' });
    _server.on('request', (request, response) => {
      this._answer(request)
        .then((body) => {
          response.writeHead(body === undefined ? 204 : 200, {
            'Content-Type': 'application/json',
          });
          response.end(body === undefined ? undefined : JSON.stringify(body));
        })
        .catch((e: unknown) => {
          response.writeHead(500, { 'Content-Type': 'text/plain' });
          response.end(String(e));
        });
    });
  }

  /** Starts the server on a free port. */
  static async start(): Promise<HookServer> {
    const server = createServer();
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    return new HookServer(server);
  }

  /** The address a process gives its hub: `PRJ_HOOK_SERVER_URL`. */
  urlOf(pod: string): string {
    const { port } = this._server.address() as AddressInfo;
    return `http://127.0.0.1:${String(port)}/pods/${pod}`;
  }

  /** Writes a signed command to a downstream channel; every process polls it. */
  async push(channel: string, data: Readonly<Record<string, unknown>>): Promise<void> {
    this._itemsOf(channel).push(
      await hubSigning.sign(channel, data, { current: this._privateKey }),
    );
  }

  /** Writes a command without a signature, as someone without the key would. */
  pushUnsigned(channel: string, data: Readonly<Record<string, unknown>>): void {
    this._itemsOf(channel).push(data);
  }

  /** Sets what a request channel answers (`logger.levels`, `config.values`), signed. */
  setState(channel: string, data: Readonly<Record<string, unknown>>): void {
    this._state.set(channel, { ...data });
  }

  /** What the processes sent up on a channel so far. */
  reportsOf(channel: string): readonly HookReport[] {
    return this._reports.filter((r) => r.channel === channel);
  }

  /** Resolves once every one of the processes has polled the channel, so it hears the next push. */
  async polled(pods: readonly string[], channel: string): Promise<void> {
    const deadline = Date.now() + 10_000;
    while (!pods.every((p) => this._polls.has(`${p} ${channel}`))) {
      if (Date.now() > deadline) {
        throw new Error(`${channel} was not polled by ${pods.join(', ')}`);
      }
      await new Promise((resolve) => {
        setTimeout(resolve, 25);
      });
    }
  }

  /** Stops the server. */
  async stop(): Promise<void> {
    this._server.closeAllConnections();
    await new Promise<void>((resolve) => {
      this._server.close(() => {
        resolve();
      });
    });
  }

  private _itemsOf(channel: string): unknown[] {
    const items = this._items.get(channel) ?? [];
    this._items.set(channel, items);
    return items;
  }

  private async _answer(request: IncomingMessage): Promise<unknown> {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const match = /^\/pods\/([^/]+)\/leyyo\/hooks\/([^/]+)(\/request)?$/.exec(url.pathname);
    if (match === null) {
      throw new Error(`no such route: ${url.pathname}`);
    }
    const [, pod = '', channel = '', isRequest] = match;
    if (request.method === 'GET') {
      // A broadcast poll: the items after the cursor of the process; its first poll starts now.
      const items = this._itemsOf(channel);
      const after = url.searchParams.get('after');
      this._polls.add(`${pod} ${channel}`);
      return {
        items: after === null ? [] : items.slice(Number(after)),
        cursor: String(items.length),
      };
    }
    const data = await readBody(request);
    if (isRequest !== undefined) {
      const state = this._state.get(channel);
      return state === undefined
        ? {}
        : hubSigning.sign(channel, state, { current: this._privateKey });
    }
    this._reports.push({ pod, channel, data: (data ?? {}) as Record<string, unknown> });
    return undefined;
  }
}
