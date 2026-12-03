// Mistake 4, the target: `@AdminOnly`, an alias for methods only, on a class.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/orders.service.ts';
import './shop/refunds.service.ts';
import './shop/stock.service.ts';
import './alias-target/couriers.service.ts';
import './lookup/decorators.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
