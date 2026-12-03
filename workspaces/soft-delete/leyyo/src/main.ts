// The entry point: the bikes and rentals of the shop in the entity store on PostgreSQL, their
// standard routes from `@leyyo/entity-http`, and the routes added later.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/user-security.ts';
import './shop/store.ts';
import './bikes/bike.repo.ts';
import './bikes/bike.controller.ts';
import './rentals/rental.repo.ts';
import './rentals/rental.controller.ts';
import './later/later.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
