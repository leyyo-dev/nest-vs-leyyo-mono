// The same shop with one different rule: rentals are never deleted.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './bikes/bikes.controller.ts';
import './customers-lowercase/customers.controller.ts';
import './rentals-kept/rentals.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
