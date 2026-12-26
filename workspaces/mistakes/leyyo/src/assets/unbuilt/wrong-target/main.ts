// Mistake 2: a method decorator (`@Get`) on the class. Kept out of the build, as on NestJS: since
// `@leyyo/cli` 2.0.178 `leyyo gen` refuses it (build-cost nvl-t978); the suite compiles it with
// the tsconfig.json beside it and runs what tsc emits.
import '../../../shop/guard.ts';
import '../../../shop/app-setup.service.ts';
import './bikes.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
