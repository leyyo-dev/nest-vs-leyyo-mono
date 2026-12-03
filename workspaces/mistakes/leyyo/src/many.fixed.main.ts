// The five mistakes with the conflict and the service fixed; the environment is the run's.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './many/fixed/shop.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
