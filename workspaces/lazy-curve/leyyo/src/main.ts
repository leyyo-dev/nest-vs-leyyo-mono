// The entry point, as `leyyo new` writes it, with twenty feature areas. The controllers are marked
// `@Lazy()`: `leyyo extract` writes their routes into `src/leyyo/gen/lazy.ts`, imported first, and the
// server mounts them from there; a controller's file, its service and its package are imported by
// the first request to one of its routes. `/isolated/reports` and `/isolated/admin` run their
// area in a worker of its own (`@Isolated()`, `isolated.entry`).
import { lifecycle } from '@leyyo/core';
import { NodeHttpProvider } from '@leyyo/server-node';
import './leyyo/gen/lazy.ts';
import './ping.controller.ts';

NodeHttpProvider.create().http({ host: '127.0.0.1' }).attach();

await lifecycle.start();
