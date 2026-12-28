// Case 5, as first written with `@Fqn(FQN)` on both services: `leyyo extract` records what a class
// with an FQN takes with `inject()` at construction (`src/assets/leyyo/types.json`, `injects`),
// and the start reads the cycle from the records.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './eager/named/orders.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
