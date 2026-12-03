// The bike service after `Bike` gained `color`, every place changed.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/api-doc-setup.service.ts';
import './color/server/bike.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
