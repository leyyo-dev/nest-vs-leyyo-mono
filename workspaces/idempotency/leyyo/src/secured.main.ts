// The entry point of the signed-in callers: every route asks for a token (`@leyyo/security` with
// the `jwt` scheme), `POST /charges` is `@Idempotent()` as in `main`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/stores.ts';
import './secured/shop-security.ts';
import './shop/ledger.controller.ts';
import './secured/charges.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
