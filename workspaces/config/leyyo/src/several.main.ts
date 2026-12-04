// The config of the shop with two mistakes of another kind in the same application: a DTO field
// whose union holds a type twice, and a class with a start hook and no `@Injectable()`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/probe.controller.ts';
import './several/prices.controller.ts';
import './several/price-list.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
