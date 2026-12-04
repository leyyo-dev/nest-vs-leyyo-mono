// The catalog and the orders of the shop on the `node:http` server, with the time limits Leyyo
// sets when the developer names none.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './catalog/parts.controller.ts';
import './orders/orders.controller.ts';
import './probe/probe.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
