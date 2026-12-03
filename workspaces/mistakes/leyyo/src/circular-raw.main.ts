// Mistake 9 with `@RawOutput()` instead of an `@Output` type.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './circular-raw/bikes.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
