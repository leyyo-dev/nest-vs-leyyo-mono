import { HttpApi } from '@leyyo/common-http';
import { EntityApi } from '@leyyo/entity-http';
import { ListedCustomer } from './listed-customer.ts';

/** `GET /customers` and `POST /customers/filter`, the two routes of the list. */
@HttpApi('/customers')
export class ListedCustomerApi extends EntityApi(ListedCustomer, { routes: ['filter', 'list'] }) {}
