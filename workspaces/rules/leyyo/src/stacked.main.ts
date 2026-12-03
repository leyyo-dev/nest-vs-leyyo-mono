// Two rules on one controller: `rules(Crud(...), Counted(...))`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './stacked/bikes.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
