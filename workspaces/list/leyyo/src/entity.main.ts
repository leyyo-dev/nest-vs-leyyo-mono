// The list as an entity of `@leyyo/entity` (nvl-t1134): the same 25 customers in the entity store
// on PostgreSQL, `GET /customers` and `POST /customers/filter` from `@leyyo/entity-http`; the
// filter, the sort and the count run in the database.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './entity/store.ts';
import './entity/listed-customer.repo.ts';
import './entity/listed-customer.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
