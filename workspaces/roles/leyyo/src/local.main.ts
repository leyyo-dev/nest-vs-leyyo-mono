// The entry point of the row "per controller": nothing app-wide; each controller asks for the
// token itself, and one was added later without any security decorator.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './local/later.controller.ts';
import './local/reports.controller.ts';
import { lifecycle } from '@leyyo/core';
import { ShopSecurityProvider } from './shop/shop-security.provider.ts';

ShopSecurityProvider.create()
  .jwt({ issuers: ['https://id.velo.example'], audiences: ['velo-shop'] })
  .attach();

await lifecycle.start();
