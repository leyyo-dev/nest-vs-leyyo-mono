// Bodies made to exhaust a server: `POST /orders` with a DTO, open to anyone, and the two
// test-only routes `GET /test/ping` and `GET /test/usage`. `SHOP_BODY_LIMIT_BYTES` raises the body
// limit; the input limits are the `INPUT_MAX_*` keys of `@leyyo/core`.
import './shop/guard.ts';
import './dos/app-setup.service.ts';
import './dos/orders.controller.ts';
import './dos/usage.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
