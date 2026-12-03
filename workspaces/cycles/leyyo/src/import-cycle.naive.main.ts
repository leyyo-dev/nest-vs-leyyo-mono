// Case 3, as first written: only the payments take the orders, but `orders.service.ts` imports a
// constant of `payments.service.ts`: the two files import each other.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './import-cycle/naive/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
