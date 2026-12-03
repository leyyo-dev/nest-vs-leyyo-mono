// The entry point: the stock of the shop on four transports (HTTP `GET /stock/:bikeId`, GraphQL
// `stock(bikeId)` at `/graphql`, the WebSocket message `stock.read` at `/ws`, the gRPC method
// `velo.shop.v1.StockService/ReadStock` on its own port), with one limit for every call:
// `pipeline.use(registry.get(RateLimit))` of `@leyyo/caller-limit`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/ws-setup.service.ts';
import './shop/grpc-setup.service.ts';
import './every-call/limit.ts';
import '@leyyo/graphql-http';
import './every-call/stock.controller.ts';
import './every-call/stock.resolver.ts';
import './every-call/stock.socket.ts';
import './every-call/stock.grpc.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
