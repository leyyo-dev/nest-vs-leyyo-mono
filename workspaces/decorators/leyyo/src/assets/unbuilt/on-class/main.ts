// Mistake 1: the method decorator `@Report` on a class. Kept out of the build: the definition is
// typed by its targets, as `leyyo generate decorator` writes it since `@leyyo/cli` 2.0.183, so tsc
// refuses it; the build emits it with the tsconfig.json beside it (`--noCheck`) and the suite runs
// what tsc emits.
import '../../../shop/guard.ts';
import '../../../shop/app-setup.service.ts';
import '../../../shop/orders.service.ts';
import '../../../shop/refunds.service.ts';
import '../../../shop/stock.service.ts';
import './shipping.service.ts';
import '../../../lookup/decorators.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
