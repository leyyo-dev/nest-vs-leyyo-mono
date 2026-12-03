// Mistake 8: the handler returns a field (`costCents`) its output type does not declare.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './extra-field/bikes.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
