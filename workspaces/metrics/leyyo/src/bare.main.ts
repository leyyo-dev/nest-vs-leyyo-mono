// The same shop without `@leyyo/app-infra`: nothing is measured and no route serves metrics.
import './shop.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
