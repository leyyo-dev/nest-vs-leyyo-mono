// Case 5, fixed as the error says: the orders take the payments with a lazy `@Inject` accessor.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './eager/fixed/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
