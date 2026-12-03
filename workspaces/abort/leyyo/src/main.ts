// The quote desk of the shop: every route waits long, on the warehouse service at
// `WAREHOUSE_BASE_URL` or on work in steps, so a client can leave while it runs.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './warehouse/http-client-setup.service.ts';
import './quotes/quotes.controller.ts';
import './quotes/deadline.controller.ts';
import './quotes/runs.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
