// The shop as a team runs it in production: with the rate limit of every call
// (`@leyyo/caller-limit`, a counter per caller) and with `@leyyo/app-infra` (Prometheus metrics
// with a label set per route, the health probes). Both keep something per caller or per route.
import './shop/guard.ts';
import './equipped/limit.ts';
import './shop.ts';
import '@leyyo/app-infra';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
