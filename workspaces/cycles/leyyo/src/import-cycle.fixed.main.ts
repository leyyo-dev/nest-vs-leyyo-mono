// Case 3, fixed: the payments take the orders through a `lazyRef`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './import-cycle/fixed/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
