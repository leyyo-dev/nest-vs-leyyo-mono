// The entry point: the shop with `@leyyo/app-infra`. The import is all the metrics code: the
// server, the broker, the queue, the cache, the database and the scheduler measure themselves
// once it is there, and `/infra/metrics` serves them to the holder of `INFRA_METRICS_TOKEN`.
import './shop.ts';
import '@leyyo/app-infra';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
