// Case 1, fixed: the service whose file loads first (the payments) takes the other through a `lazyRef`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './two-services/fixed/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
