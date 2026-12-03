// The config of the shop as one `@Config` section, loaded and checked by `lifecycle.start()`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/probe.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
