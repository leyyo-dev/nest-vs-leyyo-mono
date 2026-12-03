// Mistake 3: two decorators on one field that cannot hold together (`@Path` and `@Body`).
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './conflict/reviews.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
