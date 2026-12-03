// The entry point of the forgotten setup: the same `@Idempotent()` routes with no
// `idempotency.use(store)` and no `locks.use(store)`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/ledger.controller.ts';
import './keyed/charges.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
