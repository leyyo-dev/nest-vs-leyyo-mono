// Case 5, the naive cycle with the orders marked `eager`: created at the start, not on first use.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './eager/at-start/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
