// The entry point: `POST /charges`, `/payments` and `/refunds`, each `@Idempotent()` of
// `@leyyo/caller-idempotency`. No store is attached: the package keeps the keys, and `@leyyo/lock`
// the running calls, in the memory of the process, which runs in `development` and `test` and
// elsewhere only with a stated reason (`CALLER_IDEMPOTENCY_MEMORY_REASON`, `LOCK_MEMORY_REASON`).
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/ledger.controller.ts';
import './keyed/charges.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
