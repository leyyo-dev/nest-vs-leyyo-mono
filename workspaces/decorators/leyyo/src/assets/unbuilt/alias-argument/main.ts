// Mistake 4, the argument: `@AdminOnly('clerk')`, a role the alias fixed to `admin`.
import '../../../shop/guard.ts';
import '../../../shop/app-setup.service.ts';
import '../../../shop/orders.service.ts';
import '../../../shop/refunds.service.ts';
import '../../../shop/stock.service.ts';
import './couriers.service.ts';
import '../../../lookup/decorators.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
