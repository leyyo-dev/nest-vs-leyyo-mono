// Case 2, fixed: the service whose file loads first (the inventory) takes the orders through a
// `lazyRef`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './ring/fixed/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
