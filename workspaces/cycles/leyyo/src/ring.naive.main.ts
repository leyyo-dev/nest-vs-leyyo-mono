// Case 2, as first written: orders, payments and inventory in a ring, each takes the next with
// `@Inject`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './ring/naive/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
