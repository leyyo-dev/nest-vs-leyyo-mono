// A config value read at import time, before the config is loaded.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './early/price-list.ts';
import './shop/probe.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
