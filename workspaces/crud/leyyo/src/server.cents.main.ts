// The bike service after `price` was renamed to `priceCents`, every place changed.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/api-doc-setup.service.ts';
import './cents/server/bike.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
