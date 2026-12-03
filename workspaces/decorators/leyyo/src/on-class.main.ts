// Mistake 1: the method decorator `@Report` on a class.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/orders.service.ts';
import './shop/refunds.service.ts';
import './shop/stock.service.ts';
import './on-class/shipping.service.ts';
import './lookup/decorators.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
