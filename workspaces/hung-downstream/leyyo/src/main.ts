// The quote desk of the shop: every route asks the warehouse service at `WAREHOUSE_BASE_URL`,
// each through a client with one more protection than the one before it.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './warehouse/http-client-setup.service.ts';
import './quotes/quotes.controller.ts';
import './quotes/reservations.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
