// Mistake 10: a second copy of `@leyyo/core` in node_modules, loaded by the plugin of the discounts.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './second-copy/discounts.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
