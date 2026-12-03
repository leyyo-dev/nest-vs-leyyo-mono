// The entry point of the second documented form: the same four handlers, each with its own
// `@RateLimit({ points: 5, windowMs: 10_000 })`, so each route counts in a bucket of its own.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/ws-setup.service.ts';
import './shop/grpc-setup.service.ts';
import './per-route/caller.ts';
import '@leyyo/graphql-http';
import './per-route/stock.controller.ts';
import './per-route/stock.resolver.ts';
import './per-route/stock.socket.ts';
import './per-route/stock.grpc.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
