// The entry point of the mistake "public and a role": the app-wide rules of `main.ts`, and a route
// with both `@Public()` and `@HasRole`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './public-role/prices.controller.ts';
import { lifecycle, pipeline, registry } from '@leyyo/core';
import { Authenticate, LoadPermissions } from '@leyyo/security';
import { ShopSecurityProvider } from './shop/shop-security.provider.ts';

ShopSecurityProvider.create()
  .jwt({ issuers: ['https://id.velo.example'], audiences: ['velo-shop'] })
  .attach();

pipeline.use(registry.get(Authenticate));
pipeline.use(registry.get(LoadPermissions));

await lifecycle.start();
