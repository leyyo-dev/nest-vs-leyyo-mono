// Case 1, the fix on both sides after the same move: the payments are imported first.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './two-services/both/payments.service.ts';
import './two-services/both/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
