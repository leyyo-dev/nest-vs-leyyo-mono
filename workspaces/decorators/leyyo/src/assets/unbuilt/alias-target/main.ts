// Mistake 4, the target: `@AdminOnly`, an alias for methods only, on a class. Since @leyyo/core 2.0.290
// the alias is typed as a method decorator, so tsc refuses it (TS1238); the suite runs what tsc emits.
import '../../../shop/guard.ts';
import '../../../shop/app-setup.service.ts';
import '../../../shop/orders.service.ts';
import '../../../shop/refunds.service.ts';
import '../../../shop/stock.service.ts';
import './couriers.service.ts';
import '../../../lookup/decorators.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
