// Case 6, as first written: two async factories, each with the other in its `deps`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './factories/naive/providers.ts';
import './factories/naive/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
