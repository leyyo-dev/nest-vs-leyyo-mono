// Case 1, fixed on both sides: each service takes the other through a `lazyRef`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './two-services/both/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
