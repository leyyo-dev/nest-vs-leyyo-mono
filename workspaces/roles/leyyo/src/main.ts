// The entry point of the row "app-wide": every route asks for a token unless it says `@Public()`,
// and the roles of the caller are loaded for every call.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/order-placed.listener.ts';
import './shop/stock.scheduler.ts';
import './global/bikes.controller.ts';
import './global/later.controller.ts';
import './global/reports.controller.ts';
import './global/staff.controller.ts';
import './global/who.controller.ts';
import { lifecycle, pipeline, registry } from '@leyyo/core';
import { CronerProvider } from '@leyyo/scheduler-croner';
import { Authenticate, LoadPermissions } from '@leyyo/security';
import { ShopSecurityProvider } from './shop/shop-security.provider.ts';

// The key of the tokens is `SECURITY_JWT_SECRET` of the environment, never in the code.
ShopSecurityProvider.create()
  .jwt({ issuers: ['https://id.velo.example'], audiences: ['velo-shop'] })
  .attach();
CronerProvider.create().attach();

pipeline.use(registry.get(Authenticate));
pipeline.use(registry.get(LoadPermissions));

await lifecycle.start();
