import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { webhookSignature } from '@leyyo/webhook-signature';

/** A text in its languages, by key: the values of one catalog. */
export type CatalogValues = Readonly<Record<string, Readonly<Record<string, unknown>>>>;

/** The bundle the Leyyo application reads. */
const BUNDLE = 'velo.shop.texts';

/**
 * The text server as the suite plays it: the read routes of `TextReadApi` of `@leyyo/i18n` that
 * the text client of the application calls, and the notice a text server sends through its
 * webhook when texts changed (`POST /leyyo/i18n/changes`, signed by the Standard Webhooks scheme
 * with the secret of the service's endpoint). It checks nothing of what it is given: what the
 * application does with a text is the application's.
 */
export class TextServer {
  private readonly _catalogs = new Map<string, CatalogValues>();
  /** The secret of the service's endpoint, made for the run (`TEXTS_WEBHOOK_SECRET`). */
  readonly secret = webhookSignature.createSecret();

  private constructor(private readonly _server: Server) {
    _server.on('request', (request, response) => {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1');
      const names = url.searchParams.getAll('names').flatMap((n) => n.split(','));
      const body = this._answer(url.pathname, names);
      response.writeHead(body === undefined ? 404 : 200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(body ?? {}));
    });
  }

  /** Starts the server on a free port. */
  static async start(): Promise<TextServer> {
    const server = createServer();
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    return new TextServer(server);
  }

  /** The address of the server: `TEXTS_SERVER_URL`. */
  get url(): string {
    const { port } = this._server.address() as AddressInfo;
    return `http://127.0.0.1:${String(port)}`;
  }

  /** Writes texts of a catalog; the other keys of the catalog stay. */
  set(catalog: string, values: CatalogValues): void {
    this._catalogs.set(catalog, { ...this._catalogs.get(catalog), ...values });
  }

  /**
   * Tells one process that catalogs changed, as the webhook of a text server does; `signedWith`
   * is the secret the notice is signed with and `id` its `webhook-id`, a new one unless a test
   * repeats a notice. Answers the status of the process.
   */
  async notify(
    appUrl: string,
    catalogs: readonly string[],
    signedWith: string = this.secret,
    id: string = randomUUID(),
  ): Promise<{ status: number; body: string }> {
    return this.post(
      appUrl,
      { type: 'i18n.catalogs-changed', timestamp: new Date().toISOString(), data: { catalogs } },
      signedWith,
      id,
    );
  }

  /** Posts any notice to the webhook of a process, signed. */
  async post(
    appUrl: string,
    notice: unknown,
    signedWith: string = this.secret,
    id: string = randomUUID(),
  ): Promise<{ status: number; body: string }> {
    const body = JSON.stringify(notice);
    const headers = webhookSignature.sign({ id, body, secrets: [signedWith] });
    const response = await fetch(`${appUrl}/leyyo/i18n/changes`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body,
    });
    return { status: response.status, body: await response.text() };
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

  private _answer(path: string, names: readonly string[]): unknown {
    switch (path) {
      case '/leyyo/i18n/texts/languages':
        return { publishable: ['en', 'tr'], default: 'en', aliases: {} };
      case '/leyyo/i18n/texts/bundles':
        return names.includes(BUNDLE) ? Object.fromEntries(this._catalogs) : {};
      case '/leyyo/i18n/texts/catalogs':
        return Object.fromEntries([...this._catalogs].filter(([name]) => names.includes(name)));
      default:
        return undefined;
    }
  }
}
