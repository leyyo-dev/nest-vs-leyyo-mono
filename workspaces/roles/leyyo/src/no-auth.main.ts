// The entry point of the mistake "a role without authentication": nothing app-wide, and a
// controller whose route has `@HasRole` but no `@Authenticate`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './no-auth/payroll.controller.ts';
import { lifecycle } from '@leyyo/core';
import { ShopSecurityProvider } from './shop/shop-security.provider.ts';

ShopSecurityProvider.create()
  .jwt({ issuers: ['https://id.velo.example'], audiences: ['velo-shop'] })
  .attach();

await lifecycle.start();
