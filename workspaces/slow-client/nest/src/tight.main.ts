// The Express adapter with the time limits of a slow client tightened by hand on the `node:http`
// server NestJS made; neither NestJS nor Express has an option for them.
import type { Server } from 'node:http';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { AppModule } from './app.module.ts';

/** How long a connection may stand without a byte in either direction. */
const SOCKET_IDLE_MS = 3_000;
/** How often Node.js looks for requests past their time limits, instead of every 30 seconds. */
const CHECK_INTERVAL_MS = 1_000;

await bootstrap(AppModule, (app) => {
  const server = app.getHttpServer() as Server & { connectionsCheckingInterval: number };
  server.headersTimeout = 2_000;
  server.requestTimeout = 4_000;
  server.keepAliveTimeout = 1_000;
  if (process.env['SHOP_SOCKET_IDLE'] === 'on') {
    server.setTimeout(SOCKET_IDLE_MS);
  }
  if (process.env['SHOP_FAST_CHECK'] === 'on') {
    // A property Node.js documents only as an option of `createServer`, which NestJS calls itself.
    server.connectionsCheckingInterval = CHECK_INTERVAL_MS;
  }
});
