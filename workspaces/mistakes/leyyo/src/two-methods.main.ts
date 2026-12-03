// Mistake 3, the other form: `@Get` and `@Post` on one handler; no mistake on Leyyo.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './two-methods/bikes.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
