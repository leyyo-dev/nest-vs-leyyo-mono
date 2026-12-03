// The same shop with its OpenAPI document served (`API_DOC_IS_SERVED=true`).
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/api-doc-setup.service.ts';
import './bikes/bikes.controller.ts';
import './customers/customers.controller.ts';
import './rentals/rentals.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
