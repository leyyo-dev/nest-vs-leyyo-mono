// The checkout of the web shop: a handler, a service and a store whose server may be down.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './orders/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
