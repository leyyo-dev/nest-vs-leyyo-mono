// The same shop with the time limits of a slow client tightened in the options of `.http(...)`.
import './shop/guard.ts';
import './tight/app-setup.service.ts';
import './catalog/parts.controller.ts';
import './orders/orders.controller.ts';
import './probe/probe.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
