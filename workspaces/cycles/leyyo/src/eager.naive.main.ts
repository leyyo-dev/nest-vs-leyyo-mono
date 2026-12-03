// Case 5, as first written: two services, each takes the other with `inject()` while it is
// constructed.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './eager/naive/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
