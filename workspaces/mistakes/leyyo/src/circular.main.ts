// Mistake 9: the handler returns an object that points back at itself.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './circular/bikes.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
