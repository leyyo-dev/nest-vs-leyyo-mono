// The Fastify adapter with the time limits of a slow client tightened in the options of Fastify.
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.ts';

/** How long a connection may stand without a byte in either direction. */
const SOCKET_IDLE_MS = 3_000;
/** How often Node.js looks for requests past their time limits, instead of every 30 seconds. */
const CHECK_INTERVAL_MS = 1_000;

const adapter = new FastifyAdapter({
  requestTimeout: 4_000,
  keepAliveTimeout: 1_000,
  // The options of `http.createServer`, which Fastify passes on.
  http: {
    headersTimeout: 2_000,
    ...(process.env['SHOP_FAST_CHECK'] === 'on'
      ? { connectionsCheckingInterval: CHECK_INTERVAL_MS }
      : {}),
  },
  ...(process.env['SHOP_SOCKET_IDLE'] === 'on' ? { connectionTimeout: SOCKET_IDLE_MS } : {}),
});
const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter);
app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
app.enableShutdownHooks();
await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
