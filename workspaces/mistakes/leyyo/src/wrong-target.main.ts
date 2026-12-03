// Mistake 2: a method decorator (`@Get`) on the class.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './wrong-target/bikes.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
