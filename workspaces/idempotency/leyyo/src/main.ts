// The entry point: `POST /charges`, `/payments` and `/refunds`, each `@Idempotent()` of
// `@leyyo/caller-idempotency`, the keys and the running calls in the memory of the process.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/stores.ts';
import './shop/ledger.controller.ts';
import './keyed/charges.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
