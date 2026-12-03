// Case 1, the fix after a move: something imports the payments first, as a new controller of the
// payments would; now the orders load first inside the cycle, and they have no `lazyRef`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './two-services/fixed/payments.service.ts';
import './two-services/fixed/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
